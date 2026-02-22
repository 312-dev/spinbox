#!/usr/bin/env node
/**
 * Generate email template assets for Swapify.
 * Produces PNG images in public/email-assets/ for use in transactional emails.
 *
 * Assets generated:
 *   - logo-lockup.png     — Brand icon + "Swapify" wordmark (retina, 2x)
 *   - logo-white.png      — Same lockup, white at 25% opacity (footer)
 *   - icon-music.png      — Lucide Music icon on brand-tinted rounded square
 *   - icon-swipe.png      — Lucide ArrowLeftRight icon on green-tinted rounded square
 *   - icon-discover.png   — Lucide Sparkles icon on light-blue-tinted rounded square
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const OUT_DIR = resolve(ROOT, "public/email-assets");

// Swapify brand colors
const BRAND = "#38BDF8";
const ACCENT_GREEN = "#4ADE80";
const BRAND_HOVER = "#7DD3FC";
const NAVY = "#081420";

// Noun Project "Share Song" icon path (5120-unit coordinate system, y-inverted)
// Same icon used in generate-icons.mjs
const ICON_PATH = `M1483 5105 c-170 -46 -304 -181 -348 -350 -12 -47 -15 -123 -15 -372 l0 -313 -47 23 c-100 50 -152 62 -273 62 -94 0 -128 -4 -185 -23 -109 -36 -193 -88 -271 -167 -244 -247 -244 -643 1 -891 254 -257 657 -258 907 -1 l48 48 872 -386 873 -387 2 -111 c1 -62 3 -123 5 -137 3 -23 -51 -54 -802 -471 l-805 -447 -3 304 c-3 341 -1 351 64 400 l37 29 217 5 217 5 37 29 c71 54 85 151 32 221 -46 59 -72 65 -293 65 -217 0 -285 -11 -375 -56 -71 -36 -159 -123 -197 -193 -56 -106 -61 -143 -61 -488 l0 -313 -47 23 c-100 50 -152 62 -273 62 -94 0 -128 -4 -185 -23 -109 -36 -193 -88 -271 -167 -247 -249 -244 -645 6 -896 315 -316 845 -219 1032 190 39 85 58 189 58 324 l1 112 886 491 886 491 61 -49 c221 -179 520 -194 759 -39 117 77 203 189 255 333 l26 73 4 383 3 382 193 0 c258 0 332 22 455 136 113 104 169 270 144 419 -33 195 -192 359 -382 395 -80 15 -286 12 -359 -5 -175 -41 -311 -175 -357 -350 -12 -47 -15 -123 -15 -372 l0 -313 -42 21 c-213 109 -468 84 -665 -65 -35 -26 -73 -61 -87 -78 l-23 -30 -644 285 c-354 156 -749 331 -877 388 l-234 104 6 35 c3 19 6 187 6 373 l0 337 183 0 c200 0 271 11 359 56 65 33 164 132 200 200 145 271 -6 610 -307 689 -77 20 -318 20 -392 0z`;

// Lucide icon SVG paths (24x24 viewBox, stroke-based)
const LUCIDE_ICONS = {
  // Feature row icons
  music: `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`,
  arrowLeftRight: `<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>`,
  sparkles: `<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>`,
  // Button action icons — on-brand for a music app
  play: `<polygon points="6 3 20 12 6 21 6 3"/>`,
  circleCheck: `<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>`,
  sliders: `<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>`,
  link2: `<path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/>`,
  headphones: `<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>`,
};

// Pre-computed background colors: rgba tint on #081420 navy base
// rgba(56,189,248,0.1) on #081420 -> ~#0e1d2e
// rgba(74,222,128,0.1) on #081420 -> ~#0d1726
// rgba(125,211,252,0.1) on #081420 -> ~#101e2c
const ICON_BG_COLORS = {
  music: "#0e1d2e",
  arrowLeftRight: "#0d1726",
  sparkles: "#101e2c",
};

/**
 * Load CalSans font and return base64-encoded data for SVG embedding.
 */
function loadCalSansBase64() {
  const fontPath = resolve(
    ROOT,
    "node_modules/cal-sans/fonts/webfonts/CalSans-SemiBold.ttf"
  );
  const fontData = readFileSync(fontPath);
  return fontData.toString("base64");
}

/**
 * Build the Swapify logo icon SVG (brand icon on transparent background).
 * @param {number} size - Icon size in pixels
 * @param {string} color - Fill color for the icon
 */
function buildLogoIconSvg(size, color = BRAND) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <g fill="${color}" transform="translate(0,512) scale(0.1,-0.1)">
    <path d="${ICON_PATH}"/>
  </g>
</svg>`;
}

/**
 * Build a full logo lockup SVG: icon + "Swapify" wordmark side by side.
 * Uses embedded CalSans font via base64 @font-face.
 * @param {object} opts
 * @param {number} opts.iconSize - Icon size in pixels
 * @param {string} opts.color - Color for both icon and text
 * @param {number} opts.opacity - Overall opacity (1.0 for brand, 0.25 for white footer)
 * @param {string} opts.fontBase64 - Base64-encoded CalSans TTF font data
 */
function buildLockupSvg({ iconSize, color, textColor, opacity, fontBase64 }) {
  const resolvedTextColor = textColor || color;
  const gap = Math.round(iconSize * 0.15);
  const fontSize = Math.round(iconSize * 0.5);
  // Estimate text width: CalSans at this size, "Swapify" is ~7 chars
  const textWidth = Math.round(fontSize * 3.8);
  const totalWidth = iconSize + gap + textWidth;
  const totalHeight = iconSize;
  const textY = Math.round(totalHeight * 0.62); // baseline alignment

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">
  <defs>
    <style>
      @font-face {
        font-family: 'CalSans';
        src: url('data:font/ttf;base64,${fontBase64}') format('truetype');
        font-weight: 600;
        font-style: normal;
      }
    </style>
  </defs>
  <g opacity="${opacity}">
    <svg x="0" y="0" width="${iconSize}" height="${iconSize}" viewBox="0 0 512 512">
      <g fill="${color}" transform="translate(0,512) scale(0.1,-0.1)">
        <path d="${ICON_PATH}"/>
      </g>
    </svg>
    <text x="${iconSize + gap}" y="${textY}"
          font-family="CalSans, sans-serif"
          font-size="${fontSize}"
          font-weight="600"
          fill="${resolvedTextColor}"
          letter-spacing="-0.02em">Swapify</text>
  </g>
</svg>`;
}

/**
 * Build a feature icon SVG: Lucide icon centered on a rounded-rect background.
 * @param {object} opts
 * @param {string} opts.iconKey - Key into LUCIDE_ICONS
 * @param {number} opts.size - Total image size in pixels (e.g. 88 for 2x retina of 44px)
 * @param {number} opts.borderRadius - Corner radius in pixels
 */
function buildFeatureIconSvg({ iconKey, size, borderRadius }) {
  const bgColor = ICON_BG_COLORS[iconKey];
  const iconPaths = LUCIDE_ICONS[iconKey];

  // Center the 24x24 Lucide icon within the square, scaled to ~50% of container
  const lucideViewbox = 24;
  const iconDisplaySize = Math.round(size * 0.5);
  const iconOffset = Math.round((size - iconDisplaySize) / 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${borderRadius}" ry="${borderRadius}" fill="${bgColor}"/>
  <svg x="${iconOffset}" y="${iconOffset}" width="${iconDisplaySize}" height="${iconDisplaySize}" viewBox="0 0 ${lucideViewbox} ${lucideViewbox}"
       fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    ${iconPaths}
  </svg>
</svg>`;
}

/**
 * Build a small inline button icon — Lucide stroke on transparent bg.
 * Some icons use fill instead of stroke (like play triangle).
 * @param {object} opts
 * @param {string} opts.iconKey - Key into LUCIDE_ICONS
 * @param {number} opts.size - Output size in pixels
 * @param {string} opts.color - Icon color
 * @param {boolean} opts.filled - Use fill instead of stroke (for solid icons like play)
 */
function buildButtonIconSvg({ iconKey, size, color, filled = false }) {
  const iconPaths = LUCIDE_ICONS[iconKey];
  const attrs = filled
    ? `fill="${color}" stroke="none"`
    : `fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" ${attrs}>
    ${iconPaths}
  </svg>`;
}

/**
 * Build a hand-drawn style underline SVG — slightly wavy/organic path.
 * @param {object} opts
 * @param {number} opts.width - Output width in pixels
 * @param {number} opts.height - Output height in pixels
 * @param {string} opts.color - Stroke color
 * @param {string} opts.colorEnd - End gradient color (optional)
 */
function buildDrawnUnderlineSvg({ width, height, color, colorEnd }) {
  const endColor = colorEnd || color;
  // Hand-drawn bezier curve that wobbles slightly
  const midY = height / 2;
  const path = `M 0 ${midY + 1} C ${width * 0.15} ${midY - 2}, ${width * 0.3} ${midY + 2.5}, ${width * 0.5} ${midY} S ${width * 0.75} ${midY - 1.5}, ${width} ${midY + 0.5}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="ug" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${color}"/>
      <stop offset="100%" stop-color="${endColor}"/>
    </linearGradient>
  </defs>
  <path d="${path}" fill="none" stroke="url(#ug)" stroke-width="3" stroke-linecap="round"/>
</svg>`;
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  console.log("Loading CalSans font...");
  const fontBase64 = loadCalSansBase64();
  console.log(
    `Loaded CalSans-SemiBold.ttf (${Math.round(fontBase64.length / 1024)}KB base64)`
  );

  // 1. logo-lockup.png — Brand icon + white wordmark, 4x retina (192px icon → display ~48px)
  {
    const svg = buildLockupSvg({
      iconSize: 192,
      color: BRAND,
      textColor: "#f8fafc",
      opacity: 1.0,
      fontBase64,
    });
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const trimmed = await sharp(png).trim().png().toBuffer();
    writeFileSync(resolve(OUT_DIR, "logo-lockup.png"), trimmed);
    console.log(`Created logo-lockup.png (${trimmed.length} bytes)`);
  }

  // 2. logo-white.png — White at 25% opacity, 4x retina (160px icon → display ~40px)
  {
    const svg = buildLockupSvg({
      iconSize: 160,
      color: "#ffffff",
      opacity: 0.25,
      fontBase64,
    });
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    const trimmed = await sharp(png).trim().png().toBuffer();
    writeFileSync(resolve(OUT_DIR, "logo-white.png"), trimmed);
    console.log(`Created logo-white.png (${trimmed.length} bytes)`);
  }

  // 3. icon-music.png — Lucide Music on brand-tinted bg
  {
    const svg = buildFeatureIconSvg({
      iconKey: "music",
      size: 88,
      borderRadius: 24,
    });
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    writeFileSync(resolve(OUT_DIR, "icon-music.png"), png);
    console.log(`Created icon-music.png (${png.length} bytes)`);
  }

  // 4. icon-swipe.png — Lucide ArrowLeftRight on green-tinted bg
  {
    const svg = buildFeatureIconSvg({
      iconKey: "arrowLeftRight",
      size: 88,
      borderRadius: 24,
    });
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    writeFileSync(resolve(OUT_DIR, "icon-swipe.png"), png);
    console.log(`Created icon-swipe.png (${png.length} bytes)`);
  }

  // 5. icon-discover.png — Lucide Sparkles on light-blue-tinted bg
  {
    const svg = buildFeatureIconSvg({
      iconKey: "sparkles",
      size: 88,
      borderRadius: 24,
    });
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    writeFileSync(resolve(OUT_DIR, "icon-discover.png"), png);
    console.log(`Created icon-discover.png (${png.length} bytes)`);
  }

  // 6+. Button action icons — 96px (6x retina for 16px display), both dark & light
  const LIGHT = "#f8fafc";
  const DARK = "#0c1929";
  const buttonIconDefs = [
    { key: "play", name: "play", filled: true },
    { key: "circleCheck", name: "check", filled: false },
    { key: "sliders", name: "sliders", filled: false },
    { key: "link2", name: "link", filled: false },
    { key: "headphones", name: "headphones", filled: false },
  ];
  for (const { key, name, filled } of buttonIconDefs) {
    // Light variant (white icon — for dark button backgrounds like blue)
    const svgLight = buildButtonIconSvg({ iconKey: key, size: 96, color: LIGHT, filled });
    const pngLight = await sharp(Buffer.from(svgLight)).png().toBuffer();
    writeFileSync(resolve(OUT_DIR, `btn-${name}.png`), pngLight);
    console.log(`Created btn-${name}.png (${pngLight.length} bytes)`);

    // Dark variant (dark icon — for light button backgrounds like green/orange/lime)
    const svgDark = buildButtonIconSvg({ iconKey: key, size: 96, color: DARK, filled });
    const pngDark = await sharp(Buffer.from(svgDark)).png().toBuffer();
    writeFileSync(resolve(OUT_DIR, `btn-${name}-dark.png`), pngDark);
    console.log(`Created btn-${name}-dark.png (${pngDark.length} bytes)`);
  }

  // 10-13. Hand-drawn underline accents (one per color family)
  const underlines = [
    { file: "underline-blue.png", color: BRAND, colorEnd: BRAND_HOVER },
    { file: "underline-green.png", color: ACCENT_GREEN, colorEnd: "#86EFAC" },
    { file: "underline-orange.png", color: "#FB923C", colorEnd: "#FDBA74" },
    { file: "underline-lime.png", color: "#c4f441", colorEnd: "#d9f99d" },
  ];
  for (const { file, color, colorEnd } of underlines) {
    const svg = buildDrawnUnderlineSvg({ width: 200, height: 12, color, colorEnd });
    // Render at 2x for retina
    const png = await sharp(Buffer.from(svg)).resize(400, 24).png().toBuffer();
    writeFileSync(resolve(OUT_DIR, file), png);
    console.log(`Created ${file} (${png.length} bytes)`);
  }

  console.log(`\nDone! All email assets generated in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error("Email asset generation failed:", err);
  process.exit(1);
});
