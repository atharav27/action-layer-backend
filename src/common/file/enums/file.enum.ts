export enum FileStoreType {
  PRODUCTS = 'products',
  FRAMES = 'frames',
  BANNERS = 'banners',
  CATEGORIES = 'categories',
  ORDERS = 'orders',
  USER_UPLOADS = 'user-uploads',
}

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
