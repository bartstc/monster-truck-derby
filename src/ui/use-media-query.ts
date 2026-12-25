import { useCallback, useSyncExternalStore } from "react";

/** The main input of the device is a finger. The CSS uses the same query. */
export const TOUCH_QUERY = "(pointer: coarse)";
/** A computer with sufficient height for the large menu. The CSS of the menu uses the same query. */
export const DESKTOP_QUERY =
  "(pointer: fine) and (min-width: 1000px) and (min-height: 600px)";
export const PORTRAIT_QUERY = "(orientation: portrait)";
/** The page has no browser bars, because it runs from the home screen or in full screen. */
export const STANDALONE_QUERY =
  "(display-mode: standalone), (display-mode: fullscreen)";

export const useMediaQuery = (query: string): boolean => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches
  );
};
