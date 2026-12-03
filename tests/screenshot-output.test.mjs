import assert from "node:assert/strict";
import test from "node:test";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { optimizeOpaqueScreenshot } from "../build/screenshot-png.ts";

const signature = Buffer.from("89504e470d0a1a0a", "hex");

function chunk(type, data) {
  const typeAndData = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  const crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

function chunks(png) {
  const entries = [];
  for (let offset = 8; offset < png.length;) {
    const size = png.readUInt32BE(offset);
    const end = offset + size + 12;
    const type = png.toString("ascii", offset + 4, offset + 8);
    assert.equal(png.readUInt32BE(end - 4), crc32(png.subarray(offset + 4, end - 4)));
    entries.push({ type, data: png.subarray(offset + 8, end - 4) });
    offset = end;
  }
  return entries;
}

function predictor(filter, left, up, upperLeft) {
  if (filter === 0) return 0;
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return Math.floor((left + up) / 2);
  const estimate = left + up - upperLeft;
  const errors = [left, up, upperLeft].map(value => Math.abs(estimate - value));
  return [left, up, upperLeft][errors.indexOf(Math.min(...errors))];
}

function filtered(image, width, height, channels, firstFilter) {
  const stride = width * channels;
  const filtered = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const filter = (firstFilter + y) % 5;
    filtered[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const left = x < channels ? 0 : image[index - channels];
      const up = y === 0 ? 0 : image[index - stride];
      const upperLeft = y === 0 || x < channels ? 0 : image[index - stride - channels];
      filtered[y * (stride + 1) + x + 1] = image[index] - predictor(filter, left, up, upperLeft);
    }
  }
  return filtered;
}

function screenshot({ firstFilter = 0, transparent = false, extraChunk } = {}) {
  const width = 16;
  const height = 12;
  const rgb = Buffer.from(Array.from({ length: width * height * 3 }, (_, i) => i % 111));
  const rgba = Buffer.alloc(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel++) {
    rgb.copy(rgba, pixel * 4, pixel * 3, pixel * 3 + 3);
    rgba[pixel * 4 + 3] = transparent && pixel === 39 ? 254 : 255;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const compressed = deflateSync(filtered(rgba, width, height, 4, firstFilter), { level: 0 });
  const png = Buffer.concat([
    signature,
    chunk("IHDR", header),
    chunk("sRGB", Buffer.from([0])),
    ...(extraChunk ? [extraChunk] : []),
    chunk("IDAT", compressed.subarray(0, 7)),
    chunk("IDAT", compressed.subarray(7)),
    chunk("tEXt", Buffer.from("Title\0Screenshot")),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { png, expected: filtered(rgb, width, height, 3, firstFilter) };
}

test("opaque screenshots keep all RGB filters, dimensions, metadata and valid chunk CRCs", async () => {
  for (let firstFilter = 0; firstFilter < 5; firstFilter++) {
    const { png, expected } = screenshot({ firstFilter });
    const output = await optimizeOpaqueScreenshot(png);
    assert.ok(output.length < png.length);
    const rgbHeader = Buffer.from(chunks(png)[0].data);
    rgbHeader[9] = 2;
    const result = chunks(output);
    assert.deepEqual(result.filter(({ type }) => type !== "IDAT"), [
      { type: "IHDR", data: rgbHeader },
      ...chunks(png).filter(({ type }) => type !== "IDAT" && type !== "IHDR"),
    ]);
    assert.deepEqual(inflateSync(result[2].data), expected);
    assert.equal(await optimizeOpaqueScreenshot(output), output);
  }
});

test("transparent pixels, color-dependent chunks and animated PNGs leave the original bytes alone", async () => {
  const sources = [
    screenshot({ transparent: true }).png,
    screenshot({ extraChunk: chunk("sBIT", Buffer.from([8, 8, 8, 8])) }).png,
    screenshot({ extraChunk: chunk("acTL", Buffer.alloc(8)) }).png,
  ];
  for (const source of sources) assert.equal(await optimizeOpaqueScreenshot(source), source);
});
