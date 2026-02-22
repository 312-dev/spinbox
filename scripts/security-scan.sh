#!/usr/bin/env bash
# Local security scanning — mirrors the GitHub Security workflow.
# Run before pushing to catch CodeQL, npm audit, and Gitleaks issues locally.
#
# Usage:
#   npm run security          # Run all scans
#   npm run security:codeql   # CodeQL only
#   npm run security:audit    # npm audit only
#   npm run security:secrets  # Gitleaks only
#
# Prerequisites:
#   brew install codeql       # CodeQL CLI + JS queries
#   brew install gitleaks     # Secret scanning
#
# The script exits with code 1 if any ERROR-severity CodeQL alerts or
# HIGH+ npm audit findings are detected. WARNING-level CodeQL results
# are printed but do not block.
#
# Dismissed alerts in .codeql-dismissals.json are skipped (matches GitHub dismissals).

set -euo pipefail

RED='\033[0;31m'
YELLOW='\033[0;33m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
DIM='\033[2m'
BOLD='\033[1m'
NC='\033[0m'

DB_DIR=".codeql-db"
SARIF_FILE=".codeql-results.sarif"
DISMISSALS_FILE=".codeql-dismissals.json"
SCAN_MODE="${1:-all}"  # all | codeql | audit | secrets

passed=true

# ─── CodeQL ─────────────────────────────────────────────────────────────────────

run_codeql() {
  echo -e "${CYAN}${BOLD}[CodeQL]${NC} Creating database..."
  if ! command -v codeql &>/dev/null; then
    echo -e "${RED}CodeQL CLI not found. Install with: brew install codeql${NC}"
    echo -e "${RED}Then run: codeql pack download codeql/javascript-queries${NC}"
    return 1
  fi

  codeql database create "$DB_DIR" \
    --language=javascript \
    --overwrite \
    --source-root=. \
    --quiet 2>&1 | grep -E "^(Successfully|Error)" || true

  echo -e "${CYAN}${BOLD}[CodeQL]${NC} Running security-extended analysis..."
  codeql database analyze "$DB_DIR" \
    codeql/javascript-queries:codeql-suites/javascript-security-extended.qls \
    --format=sarif-latest \
    --output="$SARIF_FILE" \
    --quiet 2>&1 | grep -E "^(Interpreting|Shutting|CodeQL)" || true

  # Parse SARIF results and categorize by severity.
  # IMPORTANT: GitHub Code Scanning uses the rule's @severity metadata (from
  # the SARIF driver/rules section) to set alertSeverity, NOT the result-level
  # 'level' field. So we look up each rule's 'defaultConfiguration.level' to
  # match GitHub's behavior.
  local error_count=0
  local warning_count=0
  local dismissed_count=0

  if [ -f "$SARIF_FILE" ]; then
    local results
    results=$(python3 -c "
import json, os

# Load dismissals file if it exists
dismissals = set()
dismissals_file = '$DISMISSALS_FILE'
if os.path.exists(dismissals_file):
    with open(dismissals_file) as df:
        data = json.load(df)
    for d in data.get('dismissed', []):
        dismissals.add((d['rule'], d['file']))

with open('$SARIF_FILE') as f:
    sarif = json.load(f)

# Build rule severity map from SARIF driver metadata (matches GitHub behavior)
rule_severity = {}
for run in sarif.get('runs', []):
    tool = run.get('tool', {}).get('driver', {})
    for rule in tool.get('rules', []):
        rid = rule.get('id', '')
        # GitHub uses defaultConfiguration.level as the alertSeverity
        level = rule.get('defaultConfiguration', {}).get('level', 'warning')
        rule_severity[rid] = level

errors = []
warnings = []
dismissed_list = []
for run in sarif.get('runs', []):
    for result in run.get('results', []):
        rule_id = result.get('ruleId', '')
        # Use rule metadata severity (GitHub's alertSeverity), fallback to result level
        level = rule_severity.get(rule_id, result.get('level', 'warning'))
        locs = result.get('locations', [])
        if not locs:
            continue
        phys = locs[0].get('physicalLocation', {})
        uri = phys.get('artifactLocation', {}).get('uri', '')
        # Skip build artifacts
        if uri.startswith('worker.js') or '/.next/' in uri or uri.startswith('.next/'):
            continue
        line = phys.get('region', {}).get('startLine', '')
        msg = result.get('message', {}).get('text', '')[:100]
        entry = f'{uri}:{line}  {rule_id}  {msg}'
        # Check if dismissed
        if (rule_id, uri) in dismissals:
            dismissed_list.append(entry)
            continue
        if level == 'error':
            errors.append(entry)
        else:
            warnings.append(entry)
print(f'ERRORS:{len(errors)}')
for e in errors:
    print(f'  ERROR: {e}')
print(f'WARNINGS:{len(warnings)}')
for w in warnings:
    print(f'  WARN:  {w}')
print(f'DISMISSED:{len(dismissed_list)}')
for d in dismissed_list:
    print(f'  SKIP:  {d}')
" 2>&1)

    error_count=$(echo "$results" | grep "^ERRORS:" | cut -d: -f2)
    warning_count=$(echo "$results" | grep "^WARNINGS:" | cut -d: -f2)
    dismissed_count=$(echo "$results" | grep "^DISMISSED:" | cut -d: -f2)

    if [ "$error_count" -gt 0 ]; then
      echo -e "${RED}${BOLD}[CodeQL] $error_count ERROR-level finding(s) — these WILL block merge:${NC}"
      echo "$results" | grep "^  ERROR:" | sed "s/^/  /"
      passed=false
    fi

    if [ "$warning_count" -gt 0 ]; then
      echo -e "${YELLOW}[CodeQL] $warning_count warning-level finding(s) — will NOT block merge:${NC}"
      echo "$results" | grep "^  WARN:" | sed "s/^/  /"
    fi

    if [ "$dismissed_count" -gt 0 ]; then
      echo -e "${DIM}[CodeQL] $dismissed_count dismissed finding(s) skipped (see .codeql-dismissals.json)${NC}"
    fi

    if [ "$error_count" -eq 0 ] && [ "$warning_count" -eq 0 ]; then
      echo -e "${GREEN}${BOLD}[CodeQL] No findings in source files${NC}"
    elif [ "$error_count" -eq 0 ]; then
      echo -e "${GREEN}${BOLD}[CodeQL] No blocking findings${NC}"
    fi
  fi
}

# ─── npm audit ──────────────────────────────────────────────────────────────────

run_audit() {
  echo -e "${CYAN}${BOLD}[Audit]${NC} Checking production dependencies..."
  if npm audit --audit-level=moderate --omit=dev 2>&1; then
    echo -e "${GREEN}${BOLD}[Audit] No vulnerabilities found${NC}"
  else
    echo -e "${RED}${BOLD}[Audit] Vulnerabilities found — fix with overrides in package.json or update packages${NC}"
    passed=false
  fi
}

# ─── Gitleaks ───────────────────────────────────────────────────────────────────

run_secrets() {
  echo -e "${CYAN}${BOLD}[Secrets]${NC} Scanning for hardcoded secrets..."
  if ! command -v gitleaks &>/dev/null; then
    echo -e "${YELLOW}Gitleaks not found — skipping. Install with: brew install gitleaks${NC}"
    return 0
  fi

  if gitleaks detect --source . --redact --quiet 2>&1; then
    echo -e "${GREEN}${BOLD}[Secrets] No secrets detected${NC}"
  else
    echo -e "${RED}${BOLD}[Secrets] Potential secrets found — check .gitleaks.toml allowlist${NC}"
    passed=false
  fi
}

# ─── Main ───────────────────────────────────────────────────────────────────────

echo -e "${BOLD}Running local security scans...${NC}"
echo ""

case "$SCAN_MODE" in
  codeql)  run_codeql ;;
  audit)   run_audit ;;
  secrets) run_secrets ;;
  all)
    run_codeql
    echo ""
    run_audit
    echo ""
    run_secrets
    ;;
  *)
    echo "Usage: $0 [all|codeql|audit|secrets]"
    exit 1
    ;;
esac

echo ""
if [ "$passed" = true ]; then
  echo -e "${GREEN}${BOLD}All security scans passed!${NC}"
  exit 0
else
  echo -e "${RED}${BOLD}Security scan failures detected — fix before pushing.${NC}"
  exit 1
fi
