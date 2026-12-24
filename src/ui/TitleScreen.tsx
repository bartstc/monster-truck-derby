import { Button } from "./Button";
import styles from "./TitleScreen.module.css";
import { useInstallPrompt } from "./use-install-prompt";
import {
  STANDALONE_QUERY,
  TOUCH_QUERY,
  useMediaQuery,
} from "./use-media-query";

interface TitleScreenProps {
  onEnter: () => void;
}

/** The first screen of the page. A browser permits sound only after an input, so the menu waits for one. */
export const TitleScreen = ({ onEnter }: TitleScreenProps) => {
  const touch = useMediaQuery(TOUCH_QUERY);
  const standalone = useMediaQuery(STANDALONE_QUERY);
  const install = useInstallPrompt();
  const canInstall = touch && !standalone;

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>{"Monster Truck Derby"}</h1>
      <div className={styles.enter}>
        <Button
          autoFocus
          label={touch ? "Tap to start" : "Click to start"}
          scale={3}
          onClick={onEnter}
        />
      </div>
      {canInstall && install && (
        <div className={styles.hint}>
          <Button label="Install" onClick={install} />
        </div>
      )}
      {canInstall && !install && !document.fullscreenEnabled && (
        <p className={styles.hint}>
          {"For the full screen: Share → Add to Home Screen"}
        </p>
      )}
    </main>
  );
};
