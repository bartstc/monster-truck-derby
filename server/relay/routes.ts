import { CODE_PATTERN } from "../../src/net/relay-room";

/** The pages that can use the relay. A browser always sends the correct origin. */
const ORIGINS = [
  /^https:\/\/bartstc\.github\.io$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

export const isAllowedOrigin = (origin: string | null | undefined): boolean =>
  typeof origin === "string" && ORIGINS.some((o) => o.test(origin));

export type Route = { t: "create" } | { t: "join"; code: string };

/**
 * The contract of each host:
 * `POST /rooms` makes a room and gives `{ "code": "ABC234" }`.
 * `GET /rooms/ABC234` opens the WebSocket of the room.
 */
export const readRoute = (method: string, path: string): Route | null => {
  if (method === "POST" && path === "/rooms") return { t: "create" };
  const code = /^\/rooms\/([^/]+)$/.exec(path)?.[1];
  return method === "GET" && code && CODE_PATTERN.test(code)
    ? { t: "join", code }
    : null;
};
