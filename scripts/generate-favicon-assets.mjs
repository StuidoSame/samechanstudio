import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const APPROVED_MASTER_SHA256 = "21acd935890aca18a193d99327ef262aa177932f1b66b970d1f54920e6978157";
export const FAVICON_SIZES = [16, 32, 48, 96, 192, 512];
export const APPLE_TOUCH_ICON_SIZE = 180;
export const CLEANUP_RULE = Object.freeze({
  connectedPixels: "8-neighbor alpha > 0",
  removableMaximumAlpha: 2,
  coreAlphaThreshold: 3,
  minimumChebyshevDistanceFromCore: 8,
  cropSafetyMargin: 8,
});

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DEFAULT_MASTER_PATH = resolve(root, "assets/branding/same-studio-orbit-master.png");
export const DEFAULT_OUTPUT_DIR = resolve(root, "public/assets/favicon/orbit-v1");
export const DEFAULT_FALLBACK_PATH = resolve(root, "public/favicon.ico");
export const DEFAULT_REPORT_PATH = resolve(root, "assets/branding/same-studio-orbit-v1-report.json");
export const DEFAULT_REVIEW_DIR = resolve(root, "outputs/favicon-review/orbit-v1");

const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function updateDistance(distance, index, neighbor) {
  const neighborDistance = distance[neighbor];
  if (neighborDistance < 254 && neighborDistance + 1 < distance[index]) {
    distance[index] = neighborDistance + 1;
  }
}

export function getAlphaCoreGeometry(rgba, width, height, threshold = CLEANUP_RULE.coreAlphaThreshold) {
  if (rgba.length !== width * height * 4) throw new RangeError("RGBA buffer dimensions do not match");
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  let pixels = 0;

  for (let index = 0; index < width * height; index++) {
    if (rgba[index * 4 + 3] < threshold) continue;
    const x = index % width;
    const y = Math.floor(index / width);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
    pixels++;
  }

  if (right < left || bottom < top) throw new Error(`No pixels found at alpha threshold ${threshold}`);
  return { left, top, right, bottom, width: right - left + 1, height: bottom - top + 1, pixels };
}

function getChebyshevDistanceToCore(rgba, width, height, threshold) {
  const count = width * height;
  const distance = new Uint8Array(count);
  distance.fill(255);
  for (let index = 0; index < count; index++) {
    if (rgba[index * 4 + 3] >= threshold) distance[index] = 0;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (x > 0) updateDistance(distance, index, index - 1);
      if (y > 0) {
        updateDistance(distance, index, index - width);
        if (x > 0) updateDistance(distance, index, index - width - 1);
        if (x + 1 < width) updateDistance(distance, index, index - width + 1);
      }
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const index = y * width + x;
      if (x + 1 < width) updateDistance(distance, index, index + 1);
      if (y + 1 < height) {
        updateDistance(distance, index, index + width);
        if (x > 0) updateDistance(distance, index, index + width - 1);
        if (x + 1 < width) updateDistance(distance, index, index + width + 1);
      }
    }
  }
  return distance;
}

export function cleanDetachedLowAlphaComponents(input, width, height) {
  if (input.length !== width * height * 4) throw new RangeError("RGBA buffer dimensions do not match");
  const source = Buffer.from(input);
  const output = Buffer.from(input);
  const core = getAlphaCoreGeometry(source, width, height, CLEANUP_RULE.coreAlphaThreshold);
  const distance = getChebyshevDistanceToCore(source, width, height, CLEANUP_RULE.coreAlphaThreshold);
  const count = width * height;
  const visited = new Uint8Array(count);
  const queue = new Int32Array(count);
  let removedComponents = 0;
  let removedPixels = 0;
  let maximumRemovedAlpha = 0;
  let nearestRemovedComponentDistance = Infinity;
  let retainedLowAlphaComponents = 0;

  for (let index = 0; index < count; index++) {
    const alpha = source[index * 4 + 3];
    if (alpha === 0 || visited[index]) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = index;
    visited[index] = 1;
    let maxAlpha = alpha;
    let nearestCoreDistance = distance[index];

    while (head < tail) {
      const current = queue[head++];
      const x = current % width;
      const y = Math.floor(current / width);
      maxAlpha = Math.max(maxAlpha, source[current * 4 + 3]);
      nearestCoreDistance = Math.min(nearestCoreDistance, distance[current]);

      for (let offsetY = -1; offsetY <= 1; offsetY++) {
        for (let offsetX = -1; offsetX <= 1; offsetX++) {
          if (offsetX === 0 && offsetY === 0) continue;
          const nextX = x + offsetX;
          const nextY = y + offsetY;
          if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
          const next = nextY * width + nextX;
          if (!visited[next] && source[next * 4 + 3] > 0) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }

    if (maxAlpha <= CLEANUP_RULE.removableMaximumAlpha
      && nearestCoreDistance > CLEANUP_RULE.minimumChebyshevDistanceFromCore) {
      removedComponents++;
      removedPixels += tail;
      maximumRemovedAlpha = Math.max(maximumRemovedAlpha, maxAlpha);
      nearestRemovedComponentDistance = Math.min(nearestRemovedComponentDistance, nearestCoreDistance);
      for (let item = 0; item < tail; item++) {
        const pixel = queue[item] * 4;
        output[pixel] = 0;
        output[pixel + 1] = 0;
        output[pixel + 2] = 0;
        output[pixel + 3] = 0;
      }
    } else if (maxAlpha <= CLEANUP_RULE.removableMaximumAlpha) {
      retainedLowAlphaComponents++;
    }
  }

  let changedAlphaThreeOrAbove = false;
  for (let index = 0; index < count; index++) {
    if (source[index * 4 + 3] >= CLEANUP_RULE.coreAlphaThreshold) {
      const offset = index * 4;
      if (!source.subarray(offset, offset + 4).equals(output.subarray(offset, offset + 4))) {
        changedAlphaThreeOrAbove = true;
        break;
      }
    }
  }
  if (changedAlphaThreeOrAbove) throw new Error("Cleanup changed an RGBA pixel with alpha >= 3");

  return {
    rgba: output,
    core,
    distance,
    report: {
      removedComponents,
      removedPixels,
      maximumRemovedAlpha,
      minimumRemovedChebyshevDistance: Number.isFinite(nearestRemovedComponentDistance)
        ? nearestRemovedComponentDistance
        : null,
      retainedLowAlphaComponents,
      preservedAlphaAtOrAboveCoreThreshold: true,
    },
  };
}

function getConnectedComponentStats(rgba, width, height, threshold) {
  const count = width * height;
  const visited = new Uint8Array(count);
  const queue = new Int32Array(count);
  const components = [];

  for (let index = 0; index < count; index++) {
    if (visited[index] || rgba[index * 4 + 3] < threshold) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = index;
    visited[index] = 1;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    let pixels = 0;

    while (head < tail) {
      const current = queue[head++];
      const x = current % width;
      const y = Math.floor(current / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      pixels++;

      for (let offsetY = -1; offsetY <= 1; offsetY++) {
        for (let offsetX = -1; offsetX <= 1; offsetX++) {
          if (offsetX === 0 && offsetY === 0) continue;
          const nextX = x + offsetX;
          const nextY = y + offsetY;
          if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
          const next = nextY * width + nextX;
          if (!visited[next] && rgba[next * 4 + 3] >= threshold) {
            visited[next] = 1;
            queue[tail++] = next;
          }
        }
      }
    }

    components.push({ pixels, left: minX, top: minY, right: maxX, bottom: maxY, width: maxX - minX + 1, height: maxY - minY + 1 });
  }

  return components.sort((a, b) => b.pixels - a.pixels);
}

function makeIco(frames) {
  const headerLength = 6 + frames.length * 16;
  const header = Buffer.alloc(headerLength);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let imageOffset = headerLength;

  frames.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size === 256 ? 0 : size, entry);
    header.writeUInt8(size === 256 ? 0 : size, entry + 1);
    header.writeUInt8(0, entry + 2);
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(imageOffset, entry + 12);
    imageOffset += png.length;
  });

  return Buffer.concat([header, ...frames.map(frame => frame.png)]);
}

export async function validatePngCompressedIco(buffer, expectedSizes = [16, 32, 48]) {
  if (buffer.length < 6) throw new Error("ICO is shorter than its directory header");
  if (buffer.readUInt16LE(0) !== 0 || buffer.readUInt16LE(2) !== 1) throw new Error("ICO header has an invalid reserved/type field");
  const count = buffer.readUInt16LE(4);
  if (count !== expectedSizes.length) throw new Error(`ICO contains ${count} frames; expected ${expectedSizes.length}`);

  const frames = [];
  const directoryEnd = 6 + count * 16;
  if (buffer.length < directoryEnd) throw new Error("ICO directory is truncated");
  for (let index = 0; index < count; index++) {
    const entry = 6 + index * 16;
    const width = buffer.readUInt8(entry) || 256;
    const height = buffer.readUInt8(entry + 1) || 256;
    const colorCount = buffer.readUInt8(entry + 2);
    const reserved = buffer.readUInt8(entry + 3);
    const planes = buffer.readUInt16LE(entry + 4);
    const bitCount = buffer.readUInt16LE(entry + 6);
    const bytes = buffer.readUInt32LE(entry + 8);
    const offset = buffer.readUInt32LE(entry + 12);
    if (width !== expectedSizes[index] || height !== expectedSizes[index]) throw new Error(`ICO frame ${index} is ${width}×${height}`);
    if (colorCount !== 0 || reserved !== 0 || planes !== 1 || bitCount !== 32) throw new Error(`ICO frame ${width}×${height} has invalid color metadata`);
    if (offset < directoryEnd || offset + bytes > buffer.length) throw new Error(`ICO frame ${width}×${height} has an invalid byte range`);
    const png = buffer.subarray(offset, offset + bytes);
    if (!png.subarray(0, pngSignature.length).equals(pngSignature)) throw new Error(`ICO frame ${width}×${height} is not PNG-compressed`);
    const metadata = await sharp(png).metadata();
    if (metadata.width !== width || metadata.height !== height || !metadata.hasAlpha) {
      throw new Error(`ICO frame ${width}×${height} failed image decode or alpha validation`);
    }
    frames.push({ width, height, bytes, offset });
  }
  return frames;
}

async function makeIconPng(cleaned, crop, size) {
  const padding = Math.max(1, Math.round(size * 16 / 512));
  const innerSize = size - padding * 2;
  const png = await sharp(cleaned, { raw: { width: crop.sourceWidth, height: crop.sourceHeight, channels: 4 } })
    .extract({ left: crop.left, top: crop.top, width: crop.width, height: crop.height })
    .resize({
      width: innerSize,
      height: innerSize,
      fit: "contain",
      position: "centre",
      background: transparent,
      kernel: "lanczos3",
    })
    .extend({ top: padding, bottom: padding, left: padding, right: padding, background: transparent })
    .ensureAlpha()
    .png({ compressionLevel: 9, adaptiveFiltering: false })
    .toBuffer();
  const metadata = await sharp(png).metadata();
  if (metadata.width !== size || metadata.height !== size || !metadata.hasAlpha) {
    throw new Error(`Generated ${size}×${size} PNG does not preserve its square RGBA canvas`);
  }
  return { png, padding, metadata };
}

function relativePath(path) {
  const fromRoot = relative(root, path).replaceAll("\\", "/");
  return fromRoot.startsWith("../") ? fromRoot.split("/").at(-1) : fromRoot;
}

async function buildReviewSheet(outputDir, frames) {
  const sizes = [16, 32, 48];
  const cellWidth = 100;
  const cellHeight = 110;
  const width = cellWidth * sizes.length;
  const height = cellHeight * 2;
  const backdrop = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${cellHeight}" fill="#ffffff"/><rect y="${cellHeight}" width="${width}" height="${cellHeight}" fill="#202030"/></svg>`);
  const composites = [{ input: backdrop, left: 0, top: 0 }];
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < sizes.length; column++) {
      const size = sizes[column];
      const png = frames.get(size).png;
      composites.push({
        input: png,
        left: column * cellWidth + Math.floor((cellWidth - size) / 2),
        top: row * cellHeight + Math.floor((cellHeight - size) / 2),
      });
    }
  }
  const sheet = await sharp({ create: { width, height, channels: 4, background: transparent } })
    .composite(composites)
    .png({ compressionLevel: 9, adaptiveFiltering: false })
    .toBuffer();
  await mkdir(outputDir, { recursive: true });
  await writeFile(resolve(outputDir, "orbit-v1-light-dark-16-32-48.png"), sheet);
  await writeFile(resolve(outputDir, "orbit-v1-512-clean-review.png"), frames.get(512).png);
}

export async function generateFaviconAssets({
  sourcePath = DEFAULT_MASTER_PATH,
  masterPath = DEFAULT_MASTER_PATH,
  outputDir = DEFAULT_OUTPUT_DIR,
  fallbackPath = DEFAULT_FALLBACK_PATH,
  reportPath = DEFAULT_REPORT_PATH,
  reviewDir = DEFAULT_REVIEW_DIR,
} = {}) {
  const sourceFile = resolve(sourcePath);
  const masterFile = resolve(masterPath);
  const source = await readFile(sourceFile);
  const masterHash = sha256(source);
  if (masterHash !== APPROVED_MASTER_SHA256) {
    throw new Error(`Input does not match the approved master SHA-256 (${masterHash})`);
  }

  if (sourceFile !== masterFile) {
    await mkdir(dirname(masterFile), { recursive: true });
    await writeFile(masterFile, source);
  }
  const masterBytes = await readFile(masterFile);
  if (!masterBytes.equals(source)) throw new Error("Master copy differs from the supplied source bytes");
  const metadata = await sharp(masterBytes).metadata();
  if (metadata.format !== "png" || !metadata.hasAlpha || metadata.channels !== 4) {
    throw new Error("Approved favicon master must be a 4-channel PNG with real alpha");
  }

  const { data, info } = await sharp(masterBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cleaned = cleanDetachedLowAlphaComponents(data, info.width, info.height);
  const core = cleaned.core;
  const cropLeft = Math.max(0, core.left - CLEANUP_RULE.cropSafetyMargin);
  const cropTop = Math.max(0, core.top - CLEANUP_RULE.cropSafetyMargin);
  const cropRight = Math.min(info.width - 1, core.right + CLEANUP_RULE.cropSafetyMargin);
  const cropBottom = Math.min(info.height - 1, core.bottom + CLEANUP_RULE.cropSafetyMargin);
  const crop = {
    left: cropLeft,
    top: cropTop,
    right: cropRight,
    bottom: cropBottom,
    width: cropRight - cropLeft + 1,
    height: cropBottom - cropTop + 1,
    sourceWidth: info.width,
    sourceHeight: info.height,
  };

  let discardedOutsideCropPixels = 0;
  let maximumDiscardedOutsideCropAlpha = 0;
  let minimumDiscardedOutsideCropDistance = Infinity;
  for (let index = 0; index < info.width * info.height; index++) {
    const x = index % info.width;
    const y = Math.floor(index / info.width);
    if (x >= crop.left && x <= crop.right && y >= crop.top && y <= crop.bottom) continue;
    const alpha = data[index * 4 + 3];
    if (alpha === 0) continue;
    const distance = cleaned.distance[index];
    if (alpha > CLEANUP_RULE.removableMaximumAlpha || distance <= CLEANUP_RULE.minimumChebyshevDistanceFromCore) {
      throw new Error(`Crop would discard a protected pixel at (${x}, ${y}) with alpha ${alpha} and core distance ${distance}`);
    }
    discardedOutsideCropPixels++;
    maximumDiscardedOutsideCropAlpha = Math.max(maximumDiscardedOutsideCropAlpha, alpha);
    minimumDiscardedOutsideCropDistance = Math.min(minimumDiscardedOutsideCropDistance, distance);
  }

  const majorCores = getConnectedComponentStats(cleaned.rgba, info.width, info.height, 16);
  if (majorCores.length !== 2) throw new Error(`Expected two retained alpha≥16 artwork cores; found ${majorCores.length}`);

  const outDir = resolve(outputDir);
  await mkdir(outDir, { recursive: true });
  const frames = new Map();
  const outputs = [];
  for (const size of [...FAVICON_SIZES, APPLE_TOUCH_ICON_SIZE]) {
    const { png, padding } = await makeIconPng(cleaned.rgba, crop, size);
    const name = size === APPLE_TOUCH_ICON_SIZE ? "apple-touch-icon.png" : `favicon-${size}x${size}.png`;
    await writeFile(resolve(outDir, name), png);
    const output = { file: relativePath(resolve(outDir, name)), width: size, height: size, bytes: png.length, sha256: sha256(png), transparentPadding: padding };
    outputs.push(output);
    if (size === 16 || size === 32 || size === 48 || size === 512) frames.set(size, { png, padding });
  }

  const ico = makeIco([16, 32, 48].map(size => ({ size, png: frames.get(size).png })));
  const icoFrames = await validatePngCompressedIco(ico);
  const versionedIcoPath = resolve(outDir, "favicon.ico");
  await writeFile(versionedIcoPath, ico);
  if (fallbackPath) {
    const fallback = resolve(fallbackPath);
    await mkdir(dirname(fallback), { recursive: true });
    await writeFile(fallback, ico);
  }

  if (reviewDir) await buildReviewSheet(resolve(reviewDir), frames);

  const report = {
    schemaVersion: 1,
    master: {
      path: relativePath(masterFile),
      sha256: sha256(masterBytes),
      width: metadata.width,
      height: metadata.height,
      bytes: masterBytes.length,
      format: metadata.format,
      channels: metadata.channels,
      hasAlpha: metadata.hasAlpha,
    },
    cleanup: {
      rule: "remove detached 8-neighbor alpha>0 components only when maximum alpha<=2 and minimum Chebyshev distance to any alpha>=3 pixel is >8",
      ...cleaned.report,
      retainedMainCoresAtAlpha16: majorCores.length,
      retainedMainCoreComponents: majorCores,
      discardedOutsideCropPixels,
      maximumDiscardedOutsideCropAlpha,
      minimumDiscardedOutsideCropDistance: Number.isFinite(minimumDiscardedOutsideCropDistance)
        ? minimumDiscardedOutsideCropDistance
        : null,
    },
    crop: {
      sourceSafeMargin: CLEANUP_RULE.cropSafetyMargin,
      sourceBounds: { left: crop.left, top: crop.top, width: crop.width, height: crop.height },
      alphaAtOrAboveThreeBounds: { left: core.left, top: core.top, width: core.width, height: core.height },
    },
    generation: {
      sharp: sharp.versions.sharp,
      libvips: sharp.versions.vips,
      fit: "centered contain; source aspect ratio retained",
      resampling: "Lanczos3",
      transparentCanvas: true,
      paddingRule: "max(1px, round(size × 16 / 512)) per edge",
    },
    outputs: [
      ...outputs,
      { file: relativePath(versionedIcoPath), width: "16,32,48 frames", format: "PNG-compressed ICO", bytes: ico.length, sha256: sha256(ico), frames: icoFrames },
      ...(fallbackPath ? [{ file: relativePath(resolve(fallbackPath)), identicalTo: relativePath(versionedIcoPath), bytes: ico.length, sha256: sha256(ico) }] : []),
    ],
  };

  const reportFile = resolve(reportPath);
  await mkdir(dirname(reportFile), { recursive: true });
  await writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

function parseArguments(argv) {
  let sourcePath = DEFAULT_MASTER_PATH;
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (argument === "--source") {
      const source = argv[index + 1];
      if (!source || source.startsWith("--")) throw new Error("--source requires a file path");
      sourcePath = resolve(source);
      index++;
    } else if (argument === "--help" || argument === "-h") {
      return { help: true, sourcePath };
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }
  return { sourcePath };
}

async function main(argv) {
  const options = parseArguments(argv);
  if (options.help) {
    process.stdout.write("Usage: node scripts/generate-favicon-assets.mjs [--source approved-master.png]\n");
    return;
  }
  const report = await generateFaviconAssets({ sourcePath: options.sourcePath });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write(`${error.stack ?? error}\n`);
    process.exitCode = 1;
  });
}
