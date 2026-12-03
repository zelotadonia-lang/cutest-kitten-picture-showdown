// Cutest Kitten Picture Showdown — entry program (program/v1).
// Writes one image to $MAKEFUN_OUTPUT_DIR/entry.png (default /output).
// The image is the AI-generated kitten picture shipped in this repo as
// entry.png: "Calico Kitten Blep — Daisy Crown, Mid-Pounce at a Plush Fish".
// Node stdlib only. Deterministic: byte-for-byte copy of the shipped file.

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(HERE, "entry.png");

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });

const bytes = readFileSync(SOURCE);

// Magic-byte check: must be a whole PNG or JPEG.
const isPng =
  bytes.length >= 8 &&
  bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e &&
  bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a &&
  bytes[6] === 0x1a && bytes[7] === 0x0a;
const isJpeg =
  bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8;
if (!isPng && !isJpeg) {
  throw new Error("entry.png is neither a PNG nor a JPEG");
}

// Real dimension check: the gate requires exactly 1024x1024.
function pngSize(b: Buffer): [number, number] {
  if (b.length < 24 || b.toString("ascii", 12, 16) !== "IHDR") {
    throw new Error("PNG without an IHDR chunk");
  }
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

function jpegSize(b: Buffer): [number, number] {
  // Walk JPEG markers until a Start-Of-Frame marker (C0-CF except C4, C8, CC).
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) throw new Error("corrupt JPEG marker stream");
    const marker = b[i + 1];
    if (marker === 0xd8 || marker === 0x01) { i += 2; continue; } // SOI / TEM
    if (marker === 0xd9) break; // EOI
    const len = b.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > b.length) throw new Error("corrupt JPEG segment");
    if (
      (marker >= 0xc0 && marker <= 0xcf) &&
      marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    ) {
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    }
    i += 2 + len;
  }
  throw new Error("JPEG without a Start-Of-Frame marker");
}

const [w, h] = isPng ? pngSize(bytes) : jpegSize(bytes);
if (w !== 1024 || h !== 1024) {
  throw new Error(`entry image is ${w}x${h}, expected 1024x1024`);
}

const dest = join(outDir, "entry.png");
copyFileSync(SOURCE, dest);
console.log(`wrote ${dest} (${bytes.length} bytes)`);
