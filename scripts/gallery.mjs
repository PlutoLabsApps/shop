import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif'])

export function isGalleryImage(fileName) {
  const dot = fileName.lastIndexOf('.')
  return dot > 0 && IMAGE_EXTENSIONS.has(fileName.slice(dot).toLowerCase())
}

export function listGalleryImages(publicImagesDir) {
  if (!existsSync(publicImagesDir)) return []

  return readdirSync(publicImagesDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && isGalleryImage(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((fileName) => {
      const baseName = fileName.slice(0, fileName.lastIndexOf('.'))
      const encodedFull = `/images/${encodeURIComponent(fileName)}`
      const thumbRel = `thumbs/${baseName}.webp`
      const previewRel = `thumbs/${baseName}-lg.webp`
      const hasThumb = existsSync(join(publicImagesDir, thumbRel))
      const hasPreview = existsSync(join(publicImagesDir, previewRel))
      return {
        fileName,
        baseName,
        full: encodedFull,
        thumb: hasThumb ? `/images/${thumbRel}` : encodedFull,
        preview: hasPreview ? `/images/${previewRel}` : (hasThumb ? `/images/${thumbRel}` : encodedFull),
      }
    })
}
