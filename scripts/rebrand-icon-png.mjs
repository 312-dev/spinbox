#!/usr/bin/env node
/**
 * Convert Noun Project music box PNG to SVG via system potrace,
 * then generate all Swapify icon assets.
 * Source: https://thenounproject.com/icon/music-box-5155739/ by icelloid
 *
 * Prerequisites: potrace (brew install potrace), @resvg/resvg-js, Python 3 + Pillow
 * Run: node scripts/rebrand-icon-png.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const SOURCE_PNG = '/tmp/music-box-512.png';
const BRAND = '#38BDF8';
const BG = '#0a0a0a';

// ── Step 1: Convert PNG → clean PBM using Python + PIL ────────────────────────
function pngToPbm(pngPath, pbmPath) {
  const script = [
    'from PIL import Image',
    `img = Image.open("${pngPath}").convert("RGBA")`,
    `bw = Image.new("1", img.size, 1)`,
    'pixels = img.load()',
    'bw_pixels = bw.load()',
    'for x in range(img.width):',
    '    for y in range(img.height):',
    '        r, g, b, a = pixels[x, y]',
    '        if a > 64:',
    '            bw_pixels[x, y] = 0',
    `bw.save("${pbmPath}")`,
    'print("PBM saved:", img.size)',
  ].join('\n');
  execSync(`python3 -c '${script}'`, { stdio: 'inherit' });
}

// ── Step 2: Trace PBM → SVG using system potrace ─────────────────────────────
function tracePbmToSvg(pbmPath, svgPath) {
  execSync(`potrace --svg -o "${svgPath}" "${pbmPath}"`, { stdio: 'inherit' });
}

// ── Step 3: Parse potrace SVG and extract key parts ───────────────────────────
function parsePotraceSvg(tracedSvgPath) {
  const raw = readFileSync(tracedSvgPath, 'utf8');

  const viewBoxMatch = raw.match(/viewBox="([^"]+)"/);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 512 512';
  console.log('   Potrace viewBox:', viewBox);

  // Extract the <g> element with its transform attribute and inner path content
  const gOpenMatch = raw.match(/<g([^>]*)>/);
  const gAttrs = gOpenMatch ? gOpenMatch[1] : '';
  const gTransformMatch = gAttrs.match(/transform="([^"]+)"/);
  const gTransform = gTransformMatch ? gTransformMatch[1] : '';

  const gContentMatch = raw.match(/<g[^>]*>([\s\S]*?)<\/g>/);
  const innerPaths = gContentMatch ? gContentMatch[1].trim() : '';

  return { viewBox, gTransform, innerPaths };
}

// ── Step 4: Build master SVG (brand color, transparent bg) ────────────────────
function buildMasterSvg({ viewBox, gTransform, innerPaths }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="512" height="512">
  <g transform="${gTransform}" fill="${BRAND}" stroke="none">
    ${innerPaths}
  </g>
</svg>`;
}

// ── Step 5: Build tile SVG (dark rounded bg + icon) ───────────────────────────
function buildTileSvg(size, { viewBox, gTransform, innerPaths }, { padding = 0.15, cornerRadius = 0.22 } = {}) {
  const r = Math.round(size * cornerRadius);
  const iconSize = Math.round(size * (1 - padding * 2));
  const offset = Math.round(size * padding);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="${BG}"/>
  <svg x="${offset}" y="${offset}" width="${iconSize}" height="${iconSize}" viewBox="${viewBox}">
    <g transform="${gTransform}" fill="${BRAND}" stroke="none">
      ${innerPaths}
    </g>
  </svg>
</svg>`;
}

// ── Step 6: Build favicon SVG (icon only) ─────────────────────────────────────
function buildFaviconSvg(size, { viewBox, gTransform, innerPaths }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">
  <g transform="${gTransform}" fill="${BRAND}" stroke="none">
    ${innerPaths}
  </g>
</svg>`;
}

// ── ICO builder ───────────────────────────────────────────────────────────────
function createIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const dataOffset = headerSize + dirEntrySize * count;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let currentOffset = dataOffset;
  for (let i = 0; i < pngBuffers.length; i++) {
    const png = pngBuffers[i];
    const s = sizes[i];
    const entry = Buffer.alloc(dirEntrySize);
    entry[0] = s < 256 ? s : 0;
    entry[1] = s < 256 ? s : 0;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(currentOffset, 12);
    dirEntries.push(entry);
    currentOffset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers]);
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
  mkdirSync(resolve(ROOT, 'public/icons'), { recursive: true });

  // 1. PNG → PBM
  console.log('\n1. Converting PNG to binary PBM...');
  pngToPbm(SOURCE_PNG, '/tmp/music-box-swapify.pbm');

  // 2. PBM → SVG
  console.log('\n2. Tracing with potrace...');
  tracePbmToSvg('/tmp/music-box-swapify.pbm', '/tmp/music-box-swapify-traced.svg');

  // 3. Parse traced SVG
  console.log('\n3. Parsing traced SVG...');
  const parsed = parsePotraceSvg('/tmp/music-box-swapify-traced.svg');

  // 4. Save master SVG
  const masterSvg = buildMasterSvg(parsed);
  const masterPath = resolve(ROOT, 'public/icons/spinbox-logo.svg');
  writeFileSync(masterPath, masterSvg);
  console.log(`   Saved: public/icons/spinbox-logo.svg`);

  // 5. PWA icons (192 + 512 with dark rounded bg)
  console.log('\n4. Generating PWA icons...');
  for (const size of [192, 512]) {
    const tileSvg = buildTileSvg(size, parsed);
    const resvg = new Resvg(tileSvg, { fitTo: { mode: 'width', value: size } });
    const pngData = resvg.render();
    const pngBuf = pngData.asPng();
    const outPath = resolve(ROOT, `public/icons/icon-${size}.png`);
    writeFileSync(outPath, pngBuf);
    console.log(`   Saved: public/icons/icon-${size}.png (${pngBuf.length} bytes)`);
  }

  // 6. Favicon ICO
  console.log('\n5. Generating favicon.ico...');
  const faviconSizes = [16, 32, 48];
  const pngBuffers = [];
  for (const size of faviconSizes) {
    const svg = buildFaviconSvg(size, parsed);
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: size } });
    const pngData = resvg.render();
    pngBuffers.push(pngData.asPng());
  }
  const ico = createIco(pngBuffers, faviconSizes);
  const icoPath = resolve(ROOT, 'src/app/favicon.ico');
  writeFileSync(icoPath, ico);
  console.log(`   Saved: src/app/favicon.ico (${ico.length} bytes)`);

  // 7. Summary
  console.log('\n=== Done! All assets generated. ===');
  console.log(`ViewBox:     "${parsed.viewBox}"`);
  console.log(`gTransform:  "${parsed.gTransform}"`);
  console.log(`\nUpdate generate-icons.mjs TIGHT_VIEWBOX to: "${parsed.viewBox}"`);
}

main().catch(err => {
  console.error('\nFailed:', err.message);
  process.exit(1);
});
