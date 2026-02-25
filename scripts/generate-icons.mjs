#!/usr/bin/env node
/**
 * Generate PWA icons + favicon for Swapify.
 * Uses the music-box icon from public/icons/spinbox-logo.svg (potrace-traced).
 * Run `npm run icons` to regenerate. Requires @resvg/resvg-js.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const BG = '#0a0a0a';
const BRAND = '#38BDF8';

// The music-box icon's viewBox (potrace output: 512x512 coordinate space)
const ICON_VIEWBOX = '0 0 512.000000 512.000000';
// The potrace transform (Y-axis flip from bottom-left origin to top-left)
const ICON_TRANSFORM = 'translate(0.000000,512.000000) scale(0.100000,-0.100000)';

function readIconSvg() {
  return readFileSync(resolve(ROOT, 'public/icons/spinbox-logo.svg'), 'utf8');
}

function extractInnerPaths(svgString) {
  // Extract just the path elements from inside the <g> wrapper
  const gMatch = svgString.match(/<g[^>]*>([\s\S]*?)<\/g>/);
  return gMatch ? gMatch[1].trim() : '';
}

function buildIconSvg(size, { padding = 0.15, cornerRadius = 0.22 } = {}) {
  const r = Math.round(size * cornerRadius);
  const iconSize = Math.round(size * (1 - padding * 2));
  const offset = Math.round(size * padding);
  const innerPaths = extractInnerPaths(readIconSvg());

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="${BG}"/>
  <svg x="${offset}" y="${offset}" width="${iconSize}" height="${iconSize}" viewBox="${ICON_VIEWBOX}">
    <g transform="${ICON_TRANSFORM}" fill="${BRAND}" stroke="none">
      ${innerPaths}
    </g>
  </svg>
</svg>`;
}

function buildFaviconSvg(size) {
  const innerPaths = extractInnerPaths(readIconSvg());
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${ICON_VIEWBOX}">
  <g transform="${ICON_TRANSFORM}" fill="${BRAND}" stroke="none">
    ${innerPaths}
  </g>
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

  for (const size of [192, 512]) {
    const svg = buildIconSvg(size);
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: size } });
    const pngData = resvg.render();
    const pngBuf = pngData.asPng();
    writeFileSync(resolve(ROOT, `public/icons/icon-${size}.png`), pngBuf);
    console.log(`Created public/icons/icon-${size}.png (${size}x${size}, ${pngBuf.length} bytes)`);
  }

  const sizes = [16, 32, 48];
  const pngBuffers = [];
  for (const size of sizes) {
    const svg = buildFaviconSvg(size);
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: size } });
    const pngData = resvg.render();
    pngBuffers.push(pngData.asPng());
  }

  const ico = createIco(pngBuffers, sizes);
  writeFileSync(resolve(ROOT, 'src/app/favicon.ico'), ico);
  console.log(`Created src/app/favicon.ico (${sizes.join('+')}px, ${ico.length} bytes)`);

  console.log('\nDone! Icons generated from spinbox-logo.svg.');
}

main().catch(err => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
