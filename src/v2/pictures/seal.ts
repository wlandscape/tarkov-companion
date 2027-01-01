/**
 * Pictures that only a few friends may see, although anybody can download the
 * files of this site. They are encrypted with a key made from a password, which
 * is neither in the files nor in the code.
 */
export const saltSize = 16;
/** Makes trying out passwords slow. */
const rounds = 600_000;

type Bytes = Uint8Array<ArrayBuffer>;
const encode = (text: string) => new TextEncoder().encode(text);
const decode = (bytes: Bytes) =>
  JSON.parse(new TextDecoder().decode(bytes)) as unknown;

export async function keyOf(pass: string, salt: Bytes) {
  const root = await crypto.subtle.importKey(
    'raw',
    encode(pass.normalize('NFKC').trim()),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds },
    root,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function seal(key: CryptoKey, plain: Bytes): Promise<Bytes> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  return joined([iv, new Uint8Array(body)]);
}
/** Fails unless the key is the one that the bytes were sealed with. */
const unseal = async (key: CryptoKey, all: Bytes): Promise<Bytes> =>
  new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: all.slice(0, 12) },
      key,
      all.slice(12),
    ),
  );

function joined(parts: Bytes[]): Bytes {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/** Which file has the pictures of which task, by the ID of the task, and of
 *  which page of the wiki. The names say nothing. */
export type Index = Record<string, string>;
/** What the pages of single pictures in the wiki, and their keys, begin with. */
export const filePage = 'File:';
/** The index starts with the salt, as the key is needed to read the rest. */
export const sealIndex = async (key: CryptoKey, salt: Bytes, index: Index) =>
  joined([salt, await seal(key, encode(JSON.stringify(index)))]);
export const openIndex = async (key: CryptoKey, all: Bytes) =>
  decode(await unseal(key, all.slice(saltSize))) as Index;

export interface WikiPicture {
  /** What the wiki says below the picture. */
  note: string;
  /** The page of the picture in the wiki. */
  page: string;
  /** Who has uploaded it. */
  by: string;
}
/** The pictures of one task: how long the list is, the list, the pictures. */
export async function sealPictures(
  key: CryptoKey,
  pictures: (WikiPicture & { data: Bytes })[],
) {
  const list = encode(
    JSON.stringify(
      pictures.map(({ data, ...about }) => ({ ...about, size: data.length })),
    ),
  );
  const size = new Uint8Array(new Uint32Array([list.length]).buffer);
  return seal(key, joined([size, list, ...pictures.map((p) => p.data)]));
}
export async function openPictures(key: CryptoKey, all: Bytes) {
  const plain = await unseal(key, all);
  let at = 4 + new Uint32Array(plain.slice(0, 4).buffer)[0]!;
  const list = decode(plain.slice(4, at)) as (WikiPicture & {
    size: number;
  })[];
  return list.map(({ size, ...about }) => {
    const data = plain.slice(at, at + size);
    at += size;
    return { ...about, data };
  });
}
