import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listGalleryImages } from './gallery.mjs'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const imagesDir = join(rootDir, 'public', 'images')
const thumbsDir = join(imagesDir, 'thumbs')
const force = process.argv.includes('--force')

mkdirSync(thumbsDir, { recursive: true })

const images = listGalleryImages(imagesDir)
if (!images.length) {
  console.log('No images found in public/images.')
  process.exit(0)
}

const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' })
if (probe.error || probe.status !== 0) {
  console.error('ffmpeg is required to generate gallery thumbnails. Install ffmpeg and re-run.')
  process.exit(1)
}

let generated = 0
for (const image of images) {
  const source = join(imagesDir, image.fileName)
  const outputs = [
    { path: join(thumbsDir, `${image.baseName}.webp`), width: 960, quality: '80' },
    { path: join(thumbsDir, `${image.baseName}-lg.webp`), width: 1920, quality: '82' },
  ]
  for (const output of outputs) {
    if (!force && existsSync(output.path)) continue
    const result = spawnSync('ffmpeg', [
      '-y',
      '-v', 'error',
      '-i', source,
      '-vf', `scale='min(${output.width},iw)':-2`,
      '-c:v', 'libwebp',
      '-quality', output.quality,
      output.path,
    ], { stdio: 'inherit' })
    if (result.status !== 0) {
      console.error(`Failed to generate thumbnail for ${image.fileName}`)
      process.exit(result.status || 1)
    }
    generated += 1
  }
}

console.log(`Gallery thumbnails ready (${images.length} images, ${generated} files generated).`)
