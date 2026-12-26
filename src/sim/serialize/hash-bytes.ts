/** A 32-bit FNV-1a hash that reads 4 bytes at a time. It finds differences, but it is not a protection against attacks. */
export const hashBytes = (bytes: Uint8Array, start = 0x811c9dc5): number => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const wordsEnd = bytes.length - (bytes.length % 4);
  let hash = start;
  for (let i = 0; i < wordsEnd; i += 4) {
    hash = Math.imul(hash ^ view.getUint32(i), 0x01000193);
    // The multiplication moves bits only to the left, so this brings the high bits back.
    hash ^= hash >>> 15;
  }
  for (let i = wordsEnd; i < bytes.length; i++) {
    hash = Math.imul(hash ^ bytes[i], 0x01000193);
  }
  return hash >>> 0;
};
