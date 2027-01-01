/** Letters that are not mistaken for each other when a code is read aloud. */
const letters = 'abcdefghjkmnpqrstuvwxyz023456789';
const size = 24;

/** The secret of a room: 120 random bits. Whoever has it can read the room. */
export const newCode = () =>
  [...crypto.getRandomValues(new Uint8Array(size))]
    .map((n) => letters[n % 32])
    .join('');

/** Takes the code out of what was pasted: the code itself or the whole link. */
export function readCode(text: string) {
  const last = text.trim().split('/').pop()!.toLowerCase().replace(/-/g, '');
  return last.length === size && [...last].every((c) => letters.includes(c))
    ? last
    : null;
}

export interface Cipher {
  /** The name of the channel. It does not reveal the code. */
  topic: string;
  seal: (value: unknown) => Promise<string>;
  /** Null for anything that was not written with the same code. */
  open: (text: string) => Promise<unknown>;
}

const bytes = (text: string) => new TextEncoder().encode(text);

/**
 * Everything that leaves the browser is encrypted with a key that only the
 * invitation contains. The server in between sees neither names nor plans.
 */
export async function cipherOf(code: string): Promise<Cipher> {
  const root = await crypto.subtle.importKey(
    'raw',
    bytes(code),
    'HKDF',
    false,
    ['deriveBits', 'deriveKey'],
  );
  const derive = (info: string) => ({
    name: 'HKDF',
    hash: 'SHA-256',
    salt: bytes('tarkov-companion/v2/room'),
    info: bytes(info),
  });
  const topic = new Uint8Array(
    await crypto.subtle.deriveBits(derive('topic'), root, 128),
  );
  const key = await crypto.subtle.deriveKey(
    derive('messages'),
    root,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return {
    topic: [...topic].map((n) => n.toString(16).padStart(2, '0')).join(''),
    async seal(value) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = new Uint8Array(
        await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          key,
          bytes(JSON.stringify(value)),
        ),
      );
      let text = '';
      for (const n of [...iv, ...body]) text += String.fromCharCode(n);
      return btoa(text);
    },
    async open(text) {
      try {
        const all = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
        const body = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: all.slice(0, 12) },
          key,
          all.slice(12),
        );
        return JSON.parse(new TextDecoder().decode(body)) as unknown;
      } catch {
        return null;
      }
    },
  };
}
