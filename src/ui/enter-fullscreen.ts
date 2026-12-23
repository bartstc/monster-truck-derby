interface LockableOrientation {
  lock: (orientation: "landscape") => Promise<void>;
}

const canLock = (value: object): value is LockableOrientation =>
  "lock" in value;

/** Fills the screen in landscape. Call it from a tap. An iPhone supports neither, and then nothing changes. */
export const enterFullscreen = async (): Promise<void> => {
  try {
    await document.documentElement.requestFullscreen();
    if (canLock(screen.orientation)) await screen.orientation.lock("landscape");
  } catch {
    // The game also works in the normal page.
  }
};
