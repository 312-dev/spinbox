#!/usr/bin/env node
/**
 * Swapify icon rebrand:
 * 1. Crop new SVG to tight square viewBox (content centered)
 * 2. Recolor: dark→#38BDF8, white→#FFFFFF
 * 3. Save to public/icons/spinbox-logo.svg
 * 4. Generate PWA PNG icons (192, 512)
 * 5. Generate favicon.ico (16+32+48px)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const SOURCE_SVG = '/Users/grayson/Downloads/svgmaker-1-8sna1QXfpVMHts80LH4I.svg';
const BRAND = '#38BDF8';
const WHITE = '#FFFFFF';
const BG = '#0a0a0a';

// Square viewBox: content (x:223-1801, y:313-1565) centered in a 1608×1608 square
// x: 208 to 1816 (15px margin each side horizontally)
// y: 135 to 1743 (179px margin each side vertically for centering)
const TIGHT_VIEWBOX = '208 135 1608 1608';

function processIconSvg() {
  let svg = readFileSync(SOURCE_SVG, 'utf8');

  // Update viewBox and dimensions — square, tight crop
  svg = svg.replace(
    /viewBox="0 0 2048 2048"\s+width="\d+"\s+height="\d+"\s+preserveAspectRatio="[^"]*"/,
    `viewBox="${TIGHT_VIEWBOX}" width="512" height="512"`
  );

  // Recolor: near-black container → brand blue
  svg = svg.replace(/fill="rgb\(18,18,18\)"/g, `fill="${BRAND}"`);
  // Recolor: near-white vinyl details → white
  svg = svg.replace(/fill="rgb\(253,253,253\)"/g, `fill="${WHITE}"`);
  // Recolor: pure black corner shadow → brand blue (seamless blend)
  svg = svg.replace(/fill="rgb\(0,0,0\)"/g, `fill="${BRAND}"`);

  // Remove SVGMaker generator comments
  svg = svg.replace(/<!--[\s\S]*?-->\n?/g, '');
  // Remove inline display:block style
  svg = svg.replace(/\s*style="display: block;"\s*/g, ' ');
  // Trim extra whitespace
  svg = svg.trim();

  return svg;
}

function extractInnerContent(svgString) {
  // Extract everything between <svg ...> and </svg>
  return svgString.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
}

function buildTileSvg(iconSvg, size, { padding = 0.15, cornerRadius = 0.22 } = {}) {
  const r = Math.round(size * cornerRadius);
  const iconSize = Math.round(size * (1 - padding * 2));
  const offset = Math.round(size * padding);
  const innerContent = extractInnerContent(iconSvg);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="${BG}"/>
  <svg x="${offset}" y="${offset}" width="${iconSize}" height="${iconSize}" viewBox="${TIGHT_VIEWBOX}">
    ${innerContent}
  </svg>
</svg>`;
}

function buildFaviconSvg(iconSvg, size) {
  const innerContent = extractInnerContent(iconSvg);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${TIGHT_VIEWBOX}">
  ${innerContent}
</svg>`;
}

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

async function main() {
  mkdirSync(resolve(ROOT, 'public/icons'), { recursive: true });

  // 1. Process and save the icon SVG
  const iconSvg = processIconSvg();
  writeFileSync(resolve(ROOT, 'public/icons/spinbox-logo.svg'), iconSvg);
  console.log('✓ Saved public/icons/spinbox-logo.svg');

  // 2. Generate PWA tile icons (dark background + rounded corners)
  for (const size of [192, 512]) {
    const tileSvg = buildTileSvg(iconSvg, size);
    const resvg = new Resvg(tileSvg, { fitTo: { mode: 'width', value: size } });
    const pngData = resvg.render();
    writeFileSync(resolve(ROOT, `public/icons/icon-${size}.png`), pngData.asPng());
    console.log(`✓ Saved public/icons/icon-${size}.png (${size}×${size})`);
  }

  // 3. Generate favicon sizes and bundle as .ico
  const faviconSizes = [16, 32, 48];
  const pngBuffers = [];
  for (const size of faviconSizes) {
    const favSvg = buildFaviconSvg(iconSvg, size);
    const resvg = new Resvg(favSvg, { fitTo: { mode: 'width', value: size } });
    const pngData = resvg.render();
    pngBuffers.push(pngData.asPng());
    console.log(`✓ Rendered favicon ${size}px`);
  }

  const ico = createIco(pngBuffers, faviconSizes);
  writeFileSync(resolve(ROOT, 'src/app/favicon.ico'), ico);
  console.log(`✓ Saved src/app/favicon.ico (${faviconSizes.join('+')}px)`);

  console.log('\nAll icon assets generated successfully!');
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
