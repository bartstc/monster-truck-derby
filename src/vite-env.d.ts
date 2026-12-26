/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The address of the relay, for example `https://relay.example.com`. */
  readonly VITE_RELAY_URL?: string;
  /** The players of a room must have the same build. */
  readonly VITE_BUILD_ID?: string;
}
