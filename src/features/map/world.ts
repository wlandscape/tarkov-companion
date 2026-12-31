import type { Point } from '../../types/domain';
import type { Place } from '../../types/raid';
export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}
export const size = 4096;
export function project({ x, y, z }: WorldPoint) {
  if (
    ![x, y, z].every(Number.isFinite) ||
    Math.abs(x) > size / 2 ||
    Math.abs(z) > size / 2
  )
    throw Error('座標が地図の範囲外です');
  return { x: x + size / 2, y: size / 2 - z, altitude: y };
}
export function world(p: Point) {
  return { x: p.x - size / 2, z: size / 2 - p.y };
}
export function nearestOrder<T extends Place>(start: Point, points: T[]) {
  const pending = [...points],
    sorted: T[] = [];
  let last = start;
  while (pending.length) {
    const distance = (p: T) => Math.hypot(p.x - last.x, p.y - last.y);
    const next = pending.reduce((best, p) =>
      distance(p) < distance(best) ? p : best,
    );
    sorted.push(next);
    pending.splice(pending.indexOf(next), 1);
    last = next;
  }
  return sorted;
}
export function gridImage() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#242e2b';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.textAlign = 'center';
  ctx.font = '10px monospace';
  for (let n = 12; n < 1024; n += 25) {
    ctx.strokeStyle = n % 125 === 12 ? '#52615b' : '#33423d';
    ctx.beginPath();
    ctx.moveTo(n, 0);
    ctx.lineTo(n, 1024);
    ctx.moveTo(0, n);
    ctx.lineTo(1024, n);
    ctx.stroke();
    if (n % 125 === 12)
      for (let m = 12; m < 1024; m += 125) {
        ctx.fillStyle = '#9caca1';
        ctx.fillText((n - 512) * 4 + ' / ' + (512 - m) * 4, n, m - 5);
      }
  }
  return canvas.toDataURL();
}
export interface Calibration {
  x: number;
  z: number;
  scale: number;
  degrees: number;
}
export async function paintMap(file: File, cal: Calibration) {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 25e6
  )
    throw Error('25 MB 以下の PNG / JPEG / WebP を指定してください');
  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > 64000000)
      throw Error('画像が大きすぎます');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#202922';
    ctx.fillRect(0, 0, size, size);
    ctx.translate(size / 2 + cal.x, size / 2 - cal.z);
    ctx.rotate((cal.degrees * Math.PI) / 180);
    ctx.scale(cal.scale, cal.scale);
    ctx.drawImage(image, -image.width / 2, -image.height / 2);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error('画像変換失敗'))),
        'image/webp',
        0.94,
      ),
    );
  } finally {
    image.close();
  }
}
