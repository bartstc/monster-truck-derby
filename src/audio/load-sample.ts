/** Fetches and decodes one sound file. */
export const loadSample = async (
  context: BaseAudioContext,
  url: string
): Promise<AudioBuffer> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Sample ${url}: ${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
};
