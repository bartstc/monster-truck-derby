/** Fetches and decodes one sound file. The URL starts with `/`, and the base path of the build replaces it (D106). */
export const loadSample = async (
  context: BaseAudioContext,
  url: string
): Promise<AudioBuffer> => {
  const response = await fetch(import.meta.env.BASE_URL + url.slice(1));
  if (!response.ok) throw new Error(`Sample ${url}: ${response.status}`);
  const data = await response.arrayBuffer();
  return context.decodeAudioData(data).catch((error: unknown) => {
    throw new Error(`Sample ${url}: ${String(error)}`);
  });
};
