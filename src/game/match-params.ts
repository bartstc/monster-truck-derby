const DEFAULT_SEED = 1;

export interface MatchParams {
  seed: number;
  /** A test match: 3 bots stand still near the middle of the arena. */
  dummies: boolean;
}

/** Reads the start state of a match from the query of the URL, for example `?seed=123` or `?dummies`. */
export const readMatchParams = (search: string): MatchParams => {
  const query = new URLSearchParams(search);
  const text = query.get("seed") ?? "";
  const seed = Number(text);
  const valid = /^-?\d+$/.test(text) && Number.isSafeInteger(seed);
  return {
    seed: valid ? seed : DEFAULT_SEED,
    dummies: query.has("dummies"),
  };
};
