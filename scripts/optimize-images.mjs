// Optimizes oversized images in public/ for web delivery.
// Run with: npm run optimize:images
import sharp from 'sharp';
import { readdir, stat, rename, rm } from 'node:fs/promises';
import path from 'node:path';

const PUBLIC_DIR = path.resolve('public');

// name (in public/) -> target rendered height in CSS px (we export 2x for retina)
const TARGETS = [
  { file: 'scda.png', height: 90 }, // partner logo, rendered at 45px
];

async function run() {
  for (const target of TARGETS) {
    const src = path.join(PUBLIC_DIR, target.file);
    try {
      await stat(src);
    } catch {
      console.log(`skip: ${target.file} not found`);
      continue;
    }
    const base = target.file.replace(/\.(png|jpe?g)$/i, '');
    const outPath = path.join(PUBLIC_DIR, `${base}.webp`);

    const out = await sharp(src)
      .resize({ height: target.height, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(outPath);

    const before = (await stat(src)).size;
    console.log(`${target.file}: ${(before / 1024).toFixed(0)} KB -> ${base}.webp: ${(out.size / 1024).toFixed(1)} KB (${target.height}px tall)`);

    // Keep the original as a backup outside public/
    await rename(src, path.resolve('assets-src', target.file));
    console.log(`original moved to assets-src/${target.file}`);
  }
  console.log('done. Remember to update image references in code (scda.png -> scda.webp).');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
