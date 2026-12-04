/**
 * Generate the demo image assets of the mini program.
 *
 * The demo needs the four tab bar icons (home / resource, normal and selected). They are
 * generated here with a tiny PNG encoder so that the repository stays free of binary blobs
 * that nobody can regenerate.
 *
 * Usage: node scripts/make-assets.mjs
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(ROOT, 'miniprogram', 'assets');

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Encode an RGBA pixel buffer into a PNG.
 *
 * @param {number} width image width
 * @param {number} height image height
 * @param {Buffer} rgba pixel data, width * height * 4 bytes
 */
function encodePng(width, height, rgba) {
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const SIZE = 81;

/**
 * Describe whether a point is inside the glyph of the given tab bar icon.
 *
 * Coordinates are normalised to 0..1 so the same definition works for any icon size.
 *
 * @param {string} glyph icon name, "home" or "resource"
 * @param {number} x horizontal position in 0..1
 * @param {number} y vertical position in 0..1
 */
function inGlyph(glyph, x, y) {
  if (glyph === 'home') {
    const inRoof = y >= 0.14 && y <= 0.48 && Math.abs(x - 0.5) <= (y - 0.14) * 0.92;
    const inBody = y > 0.44 && y <= 0.86 && Math.abs(x - 0.5) <= 0.27;
    const inDoor = y > 0.62 && y <= 0.86 && Math.abs(x - 0.5) <= 0.1;
    return (inRoof || inBody) && !inDoor;
  }
  const inFirst = y >= 0.2 && y <= 0.4 && Math.abs(x - 0.5) <= 0.3;
  const inSecond = y >= 0.48 && y <= 0.68 && Math.abs(x - 0.5) <= 0.32;
  const inThird = y >= 0.74 && y <= 0.88 && Math.abs(x - 0.5) <= 0.3;
  return inFirst || inSecond || inThird;
}

function render(glyph, colour) {
  const rgba = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const nx = (x + 0.5) / SIZE;
      const ny = (y + 0.5) / SIZE;
      const on = inGlyph(glyph, nx, ny);
      const i = (y * SIZE + x) * 4;
      rgba[i] = on ? colour[0] : 0;
      rgba[i + 1] = on ? colour[1] : 0;
      rgba[i + 2] = on ? colour[2] : 0;
      rgba[i + 3] = on ? 255 : 0;
    }
  }
  return encodePng(SIZE, SIZE, rgba);
}

const GREY = [0x8a, 0x8f, 0x99];
const BLUE = [0x00, 0x52, 0xd9];

mkdirSync(ASSETS, { recursive: true });
const jobs = [
  ['tab-home.png', 'home', GREY],
  ['tab-home-active.png', 'home', BLUE],
  ['tab-resource.png', 'resource', GREY],
  ['tab-resource-active.png', 'resource', BLUE],
];
for (const [name, glyph, colour] of jobs) {
  writeFileSync(join(ASSETS, name), render(glyph, colour));
  console.log('[make-assets] ' + name + ' (' + glyph + ')');
}
console.log('[make-assets] ' + jobs.length + ' icons written to miniprogram/assets');
