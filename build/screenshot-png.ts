import { randomUUID } from "node:crypto";
import { readFile, readdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { crc32, deflate, inflate } from "node:zlib";
import type { Plugin } from "vite";

const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const ANCILLARY_CHUNKS = new Set(["iCCP", "sRGB", "gAMA", "pHYs", "tEXt"]);
const MAX_SCANLINE_BYTES = 64 * 1024 * 1024;
const deflateAsync = promisify(deflate);
const inflateAsync = promisify(inflate);

function pngChunk(type: string, data: Buffer) {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, 4, "ascii");
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return chunk;
}

function readImageData(png: Buffer) {
  const parts: Buffer[] = [];
  let start = 0;
  let end = 0;
  for (let offset = 33; offset + 12 <= png.length;) {
    const size = png.readUInt32BE(offset);
    const next = offset + size + 12;
    if (next > png.length) return null;
    const type = png.toString("ascii", offset + 4, offset + 8);
    if (type === "IDAT") {
      if (end !== 0 && end !== offset) return null;
      if (start === 0) start = offset;
      end = next;
      parts.push(png.subarray(offset + 8, next - 4));
    } else if (type === "IEND") {
      return size === 0 && next === png.length && parts.length > 0 ? { start, end, parts } : null;
    } else if (!ANCILLARY_CHUNKS.has(type)) {
      return null;
    }
    offset = next;
  }
  return null;
}

function filterOpaqueRgb(scanlines: Buffer, width: number, height: number) {
  const rgbaStride = 4 * width + 1;
  const rgbStride = 3 * width + 1;
  const rgb = Buffer.allocUnsafe(rgbStride * height);
  for (let row = 0; row < height; row++) {
    const start = row * rgbaStride;
    const target = row * rgbStride;
    const filter = scanlines[start];
    if (filter > 4) return null;
    rgb[target] = filter;
    for (let x = 0; x < width; x++) {
      // PNG predictors operate per channel. The expected filtered byte for
      // opaque alpha depends only on the filter and the two image edges.
      let expected = 0;
      if (filter === 0 || (x === 0 && row === 0)) expected = 255;
      else if ((filter === 1 && x === 0) || (filter === 2 && row === 0)) expected = 255;
      else if (filter === 3 && (x === 0 || row === 0)) expected = 128;
      const source = start + 1 + 4 * x;
      if (scanlines[source + 3] !== expected) return null;
      const dest = target + 1 + 3 * x;
      rgb[dest] = scanlines[source];
      rgb[dest + 1] = scanlines[source + 1];
      rgb[dest + 2] = scanlines[source + 2];
    }
  }
  return rgb;
}

export async function optimizeOpaqueScreenshot(png: Buffer): Promise<Buffer> {
  if (png.length < 33 || !png.subarray(0, 8).equals(PNG_SIGNATURE)
    || png.readUInt32BE(8) !== 13 || png.toString("ascii", 12, 16) !== "IHDR") return png;
  const header = png.subarray(16, 29);
  // Only non-interlaced 8-bit RGBA PNGs can use the per-channel proof above.
  if (header[8] !== 8 || header[9] !== 6 || header[10] || header[11] || header[12]) return png;
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const expectedBytes = (4 * width + 1) * height;
  if (!width || !height || expectedBytes > MAX_SCANLINE_BYTES) return png;
  const data = readImageData(png);
  if (!data) return png;

  let scanlines: Buffer;
  try {
    scanlines = await inflateAsync(Buffer.concat(data.parts), { maxOutputLength: expectedBytes });
  } catch {
    return png;
  }
  if (scanlines.length !== expectedBytes) return png;
  const rgb = filterOpaqueRgb(scanlines, width, height);
  if (!rgb) return png;
  const smaller = await deflateAsync(rgb, { level: 5 });
  if (smaller.length + 12 >= data.end - data.start) return png;

  const rgbHeader = Buffer.from(header);
  rgbHeader[9] = 2;
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk("IHDR", rgbHeader),
    png.subarray(33, data.start),
    pngChunk("IDAT", smaller),
    png.subarray(data.end),
  ]);
}

export function optimizeScreenshotAssets(): Plugin {
  return {
    name: "same-studio:screenshot-png",
    apply: "build",
    applyToEnvironment: environment => environment.name === "client",
    async writeBundle(options) {
      const { root, publicDir, build } = this.environment.config;
      if (!build.copyPublicDir || !publicDir) return;
      const outDir = resolve(root, options.dir ?? build.outDir);
      if (outDir !== resolve(root, "dist/client")) return;
      const directory = await realpath(join(outDir, "assets", "screenshot"));
      const source = await realpath(publicDir);
      const fromOutput = relative(await realpath(outDir), directory);
      const fromSource = relative(source, directory);
      const inside = (path: string) => !!path && path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
      if (!inside(fromOutput) || !fromSource || inside(fromSource)) throw new Error("Invalid screenshot build output location");
      const files = (await readdir(directory, { recursive: true, withFileTypes: true }))
        .filter(entry => entry.isFile() && entry.name.endsWith(".png"));
      const started = performance.now();
      let count = 0;
      let savedBytes = 0;
      let next = 0;
      // Bound concurrent decoded images and use the existing zlib thread pool.
      await Promise.all(Array.from({ length: 3 }, async () => {
        for (let entry = files[next++]; entry; entry = files[next++]) {
          const path = join(entry.parentPath, entry.name);
          const before = await readFile(path);
          const after = await optimizeOpaqueScreenshot(before);
          if (after === before) continue;
          const temporary = `${path}.${randomUUID()}.tmp`;
          try {
            await writeFile(temporary, after, { flag: "wx" });
            await rename(temporary, path);
          } finally {
            await rm(temporary, { force: true });
          }
          count++;
          savedBytes += before.length - after.length;
        }
      }));
      this.environment.logger.info(`[screenshots] Lossless PNG optimization: ${count}/${files.length}; ${savedBytes} bytes saved in ${Math.round(performance.now() - started)}ms`);
    },
  };
}
