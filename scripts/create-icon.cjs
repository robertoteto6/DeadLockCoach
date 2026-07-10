const { promises: fs } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");
const toIco = require("png-to-ico").default;

const projectDir = path.join(__dirname, "..");
const svgPath = path.join(projectDir, "public", "favicon.svg");
const buildDir = path.join(projectDir, "build");
const iconSizes = [16, 24, 32, 48, 64, 128, 256];

async function createIcons() {
  await fs.mkdir(buildDir, { recursive: true });

  const svgBuffer = await fs.readFile(svgPath);
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "deadlockcoach-icons-"));

  try {
    const tempFiles = await Promise.all(
      iconSizes.map(async (size) => {
        const tempFile = path.join(tempDir, `icon-${size}.png`);
        await sharp(svgBuffer).resize(size, size).png().toFile(tempFile);
        return tempFile;
      })
    );

    const icoBuffer = await toIco(tempFiles);

    await Promise.all([
      sharp(svgBuffer).resize(1024, 1024).png().toFile(path.join(buildDir, "icon.png")),
      fs.writeFile(path.join(buildDir, "icon.ico"), icoBuffer),
      fs.copyFile(svgPath, path.join(buildDir, "icon.svg")),
    ]);

    console.info("Iconos creados en build/ (SVG, PNG 1024×1024 e ICO multirresolución).");
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

createIcons().catch((error) => {
  console.error("No se pudieron crear los iconos:", error);
  process.exitCode = 1;
});
