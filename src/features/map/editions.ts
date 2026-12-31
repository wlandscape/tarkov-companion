// Local file fingerprints only. The original images are never distributed.
export const editions: Record<string, [string, string]> = {
  customs: ['Customs.jpg', '71688065B050E06CA07F'],
  factory: ['Factory.webp', '4BB26BDB05DAA50E0E34'],
  ground: ['GroundZero.webp', 'DE92C56BCDC92062A9F8'],
  interchange: ['Interchange.webp', '258D8C38E939643D6B6E'],
  labs: ['Labs.webp', 'C58BD204D48940DE329A'],
  lighthouse: ['Lighthouse.webp', '83E46D23762EE8546329'],
  reserve: ['Reserve.webp', '3B02362CFCDCF83F2788'],
  shoreline: ['Shoreline.webp.webp', '04A2B2E0CDD9C877D010'],
  streets: ['StreetsOfTarkov.webp', 'D4A06BC212B67262EF20'],
  woods: ['Woods.webp', '6DE6A75C4169257388E4'],
};

export async function matchEdition(file: Blob) {
  if (file.size > 2_000_000 || !file.size) return;
  const hash = new Uint8Array(
    await crypto.subtle.digest('SHA-256', await file.arrayBuffer()),
  );
  const prefix = Array.from(hash.slice(0, 10), (n) =>
    n.toString(16).padStart(2, '0'),
  )
    .join('')
    .toUpperCase();
  return Object.keys(editions).find((key) => editions[key]![1] === prefix);
}
