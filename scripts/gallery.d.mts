export interface GalleryImageFile {
  fileName: string
  baseName: string
  full: string
  thumb: string
  preview: string
}

export function isGalleryImage(fileName: string): boolean
export function listGalleryImages(publicImagesDir: string): GalleryImageFile[]
