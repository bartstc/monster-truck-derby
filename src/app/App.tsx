import { ErrorBoundary } from "react-error-boundary";

import { Hud } from "@/ui/Hud";
import { MainMenu } from "@/ui/MainMenu";
import { MuteButton } from "@/ui/MuteButton";
import { useScreenStore } from "@/ui/stores/screen-store";
import { useSoundStore } from "@/ui/stores/sound-store";

import { GameCanvas } from "./GameCanvas";

export const App = () => {
  const screen = useScreenStore((state) => state.screen);
  const goTo = useScreenStore((state) => state.goTo);
  const muted = useSoundStore((state) => state.muted);
  const toggleMuted = useSoundStore((state) => state.toggleMuted);

  return (
    <ErrorBoundary
      fallback={<p role="alert">{"The game stopped. Reload it."}</p>}
    >
      {screen === "match" ? (
        <>
          <GameCanvas />
          <Hud />
          <MuteButton muted={muted} onToggle={toggleMuted} />
        </>
      ) : (
        <MainMenu onStart={() => goTo("match")} />
      )}
    </ErrorBoundary>
  );
};
