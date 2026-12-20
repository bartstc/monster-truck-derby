const DEFAULT_SEED = 1;

export interface MatchParams {
  seed: number;
}

/** Reads the start state of a match from the query of the URL, for example `?seed=123`. */
export const readMatchParams = (search: string): MatchParams => {
  const text = new URLSearchParams(search).get("seed") ?? "";
  const seed = Number(text);
  const valid = /^-?\d+$/.test(text) && Number.isSafeInteger(seed);
  return { seed: valid ? seed : DEFAULT_SEED };
};
