/** Puts text on the clipboard. Browsers may refuse, for example without HTTPS. */
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
