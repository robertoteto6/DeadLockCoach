const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const toIco = require('png-to-ico').default;

const svgPath = path.join(__dirname, '..', 'public', 'favicon.svg');
const buildDir = path.join(__dirname, '..', 'build');

async function createIcons() {
  const svgBuffer = fs.readFileSync(svgPath);

  // Create PNG at multiple sizes
  const sizes = [16, 24, 32, 48, 64, 128, 256];

  // Save the 256x256 PNG for macOS/Linux use
  await sharp(svgBuffer)
    .resize(256, 256)
    .png()
    .toFile(path.join(buildDir, 'icon.png'));

  console.log('Created icon.png (256x256)');

  // For Windows .ico, we need to save temp files first
  const tempDir = path.join(__dirname, '..', 'temp-icons');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

  const tempFiles = [];
  for (const size of sizes) {
    const tempFile = path.join(tempDir, `icon-${size}.png`);
    await sharp(svgBuffer)
      .resize(size, size)
      .png()
      .toFile(tempFile);
    tempFiles.push(tempFile);
  }

  const icoBuffer = await toIco(tempFiles);
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuffer);
  console.info('Created icon.ico');

  // Clean up temp files
  tempFiles.forEach(f => fs.unlinkSync(f));
  fs.rmdirSync(tempDir);
}

createIcons().catch(err => {
  console.error('Error creating icons:', err);
  process.exit(1);
});
