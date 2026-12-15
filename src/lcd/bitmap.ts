/** Einfarbige Bitmap der LCD-Punktmatrix: 1 = Pixel an, 0 = Pixel aus. */
export interface Bitmap {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

export function createBitmap(width: number, height: number): Bitmap {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError(`Ungültige Bitmap-Größe: ${width} × ${height}`);
  }
  return { width, height, data: new Uint8Array(width * height) };
}

function inside(bitmap: Bitmap, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < bitmap.width && y < bitmap.height;
}

export function getPixel(bitmap: Bitmap, x: number, y: number): boolean {
  return inside(bitmap, x, y) && bitmap.data[y * bitmap.width + x] === 1;
}

/** Setzt ein Pixel. Koordinaten außerhalb werden abgeschnitten (kein Fehler). */
export function setPixel(bitmap: Bitmap, x: number, y: number, on: boolean): void {
  if (inside(bitmap, x, y)) {
    bitmap.data[y * bitmap.width + x] = on ? 1 : 0;
  }
}

export function clearBitmap(bitmap: Bitmap): void {
  bitmap.data.fill(0);
}
