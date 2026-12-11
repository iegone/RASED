const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const projectRoot = path.resolve(__dirname, '..');
const sourcePath = path.join(projectRoot, 'assets/images/rased-splash-transparent.png');
const nativePath = path.join(projectRoot, 'assets/images/rased-splash-native.png');

function resizeBilinear(source, width, height) {
  const result = new PNG({ width, height });
  const xRatio = source.width / width;
  const yRatio = source.height / height;

  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.max(0, (y + 0.5) * yRatio - 0.5);
    const y0 = Math.floor(sourceY);
    const y1 = Math.min(source.height - 1, y0 + 1);
    const yWeight = sourceY - y0;

    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.max(0, (x + 0.5) * xRatio - 0.5);
      const x0 = Math.floor(sourceX);
      const x1 = Math.min(source.width - 1, x0 + 1);
      const xWeight = sourceX - x0;
      const targetOffset = (y * width + x) * 4;

      for (let channel = 0; channel < 4; channel += 1) {
        const topLeft = source.data[(y0 * source.width + x0) * 4 + channel];
        const topRight = source.data[(y0 * source.width + x1) * 4 + channel];
        const bottomLeft = source.data[(y1 * source.width + x0) * 4 + channel];
        const bottomRight = source.data[(y1 * source.width + x1) * 4 + channel];
        const top = topLeft + (topRight - topLeft) * xWeight;
        const bottom = bottomLeft + (bottomRight - bottomLeft) * xWeight;
        result.data[targetOffset + channel] = Math.round(top + (bottom - top) * yWeight);
      }
    }
  }

  return result;
}

function compositeOver(foreground, background, x, y) {
  for (let foregroundY = 0; foregroundY < foreground.height; foregroundY += 1) {
    for (let foregroundX = 0; foregroundX < foreground.width; foregroundX += 1) {
      const sourceOffset = (foregroundY * foreground.width + foregroundX) * 4;
      const targetOffset = ((foregroundY + y) * background.width + foregroundX + x) * 4;
      const alpha = foreground.data[sourceOffset + 3] / 255;
      const inverseAlpha = 1 - alpha;
      for (let channel = 0; channel < 3; channel += 1) {
        background.data[targetOffset + channel] = Math.round(
          foreground.data[sourceOffset + channel] * alpha + background.data[targetOffset + channel] * inverseAlpha,
        );
      }
      background.data[targetOffset + 3] = 255;
    }
  }
}

const source = PNG.sync.read(fs.readFileSync(sourcePath));
const canvasSize = 1024;
const logoWidth = 620;
const logoHeight = Math.round((source.height / source.width) * logoWidth);
const resized = resizeBilinear(source, logoWidth, logoHeight);
const canvas = new PNG({ width: canvasSize, height: canvasSize });
const x = Math.round((canvasSize - logoWidth) / 2);
const y = Math.round((canvasSize - logoHeight) / 2);
PNG.bitblt(resized, canvas, 0, 0, logoWidth, logoHeight, x, y);
fs.writeFileSync(nativePath, PNG.sync.write(canvas));

console.log(`Generated ${path.relative(projectRoot, nativePath)} (${canvasSize}x${canvasSize})`);

const previewFlagIndex = process.argv.indexOf('--preview');
if (previewFlagIndex !== -1) {
  const previewPath = process.argv[previewFlagIndex + 1];
  if (!previewPath) throw new Error('--preview requires an output path');

  const previewWidth = 540;
  const previewHeight = 1200;
  const previewLogoWidth = Math.round(previewWidth * 0.58);
  const previewLogoHeight = Math.round((source.height / source.width) * previewLogoWidth);
  const previewLogo = resizeBilinear(source, previewLogoWidth, previewLogoHeight);
  const preview = new PNG({ width: previewWidth, height: previewHeight });
  for (let offset = 0; offset < preview.data.length; offset += 4) {
    preview.data[offset] = 10;
    preview.data[offset + 1] = 85;
    preview.data[offset + 2] = 75;
    preview.data[offset + 3] = 255;
  }
  compositeOver(
    previewLogo,
    preview,
    Math.round((previewWidth - previewLogoWidth) / 2),
    Math.round((previewHeight - previewLogoHeight) / 2),
  );
  fs.writeFileSync(path.resolve(previewPath), PNG.sync.write(preview));
  console.log(`Generated preview ${path.resolve(previewPath)} (${previewWidth}x${previewHeight})`);
}
