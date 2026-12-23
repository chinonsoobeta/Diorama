// The cities' files. A build gives them other names and packs the big ones (tools/release.js).
/* global DATA_FILES */
const NAMES = typeof DATA_FILES === 'undefined' ? {} : DATA_FILES;
export const fileOf = (name) => `data/${NAMES[name] ?? name}`;

/** The bytes of an answer, unpacked if they are packed: they start with gzip's own mark. */
export async function unpacked(answer) {
  const bytes = await answer.arrayBuffer(), [a, b] = new Uint8Array(bytes);
  return a === 0x1f && b === 0x8b ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : bytes;
}
