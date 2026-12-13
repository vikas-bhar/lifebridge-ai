// Generates LIFEBridge PWA icons (PNG) with zero dependencies.
// Uses Node built-ins (zlib for deflate, CRC32) to write valid RGBA PNGs.
// Usage: node scripts/gen-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
mkdirSync(OUT, { recursive: true });

// --- CRC32 (PNG chunk checksums) ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

// --- PNG encoder (8-bit RGBA, non-interlaced) ---
function encodePng(width, height, pixel) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const raw = Buffer.alloc(height * (1 + width * 4));
  let o = 0;
  for (let y = 0; y < height; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixel(x, y);
      raw[o++] = r; raw[o++] = g; raw[o++] = b; raw[o++] = a;
    }
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- artwork ---
const BG_TOP = [30, 58, 138]; // #1e3a8a
const BG_BOT = [11, 99, 229]; // #0b63e5
const WHITE = [255, 255, 255, 255];

function iconPixel(size, crossHalfFrac, barFrac) {
  const half = size * crossHalfFrac;
  const bar = size * barFrac;
  const cx = size / 2;
  const cy = size / 2;
  return (x, y) => {
    const px = x + 0.5;
    const py = y + 0.5;
    const t = size > 1 ? (x + y) / (size * 2 - 2) : 0;
    const r = Math.round(BG_TOP[0] + (BG_BOT[0] - BG_TOP[0]) * t);
    const g = Math.round(BG_TOP[1] + (BG_BOT[1] - BG_TOP[1]) * t);
    const b = Math.round(BG_TOP[2] + (BG_BOT[2] - BG_TOP[2]) * t);
    const inV = Math.abs(px - cx) <= bar / 2 && Math.abs(py - cy) <= half;
    const inH = Math.abs(py - cy) <= bar / 2 && Math.abs(px - cx) <= half;
    return inV || inH ? WHITE : [r, g, b, 255];
  };
}

const targets = [
  { name: "icon-192.png", size: 192, crossHalf: 0.42, bar: 0.14 },
  { name: "icon-512.png", size: 512, crossHalf: 0.42, bar: 0.14 },
  { name: "maskable-512.png", size: 512, crossHalf: 0.3, bar: 0.14 }, // inside the 80% safe zone
  { name: "apple-touch-icon.png", size: 180, crossHalf: 0.42, bar: 0.14 },
];

for (const t of targets) {
  const buf = encodePng(t.size, t.size, iconPixel(t.size, t.crossHalf, t.bar));
  const path = join(OUT, t.name);
  writeFileSync(path, buf);
  console.log(`wrote ${t.name} (${t.size}x${t.size}, ${buf.length} bytes)`);
}
