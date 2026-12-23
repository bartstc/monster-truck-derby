import { useState } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { Hud } from "@/ui/Hud";
import { MainMenu } from "@/ui/MainMenu";
import { MatchSetup } from "@/ui/MatchSetup";
import { MuteButton } from "@/ui/MuteButton";
import { PauseMenu } from "@/ui/PauseMenu";
import { Results } from "@/ui/Results";
import { SoundSettings } from "@/ui/SoundSettings";
import { usePauseStore } from "@/ui/stores/pause-store";
import { useScreenStore } from "@/ui/stores/screen-store";
import { useSoundStore } from "@/ui/stores/sound-store";

import { GameCanvas } from "./GameCanvas";
import { GarageCanvas } from "./GarageCanvas";

export const App = () => {
  const screen = useScreenStore((state) => state.screen);
  const goTo = useScreenStore((state) => state.goTo);
  const muted = useSoundStore((state) => state.muted);
  const toggleMuted = useSoundStore((state) => state.toggleMuted);

  const paused = usePauseStore((state) => state.paused);
  const setPaused = usePauseStore((state) => state.setPaused);
  /** A new number makes a new `GameCanvas`, and thus a new match. */
  const [match, setMatch] = useState(0);

  return (
    <ErrorBoundary
      fallback={<p role="alert">{"The game stopped. Reload it."}</p>}
    >
      {screen === "match" && (
        <>
          <GameCanvas key={match}>
            <Hud />
          </GameCanvas>
          {paused && (
            <PauseMenu
              onResume={() => setPaused(false)}
              onRestart={() => setMatch(match + 1)}
              onQuit={() => goTo("menu")}
            >
              <SoundSettings />
            </PauseMenu>
          )}
        </>
      )}
      {screen === "results" && (
        <Results onRematch={() => goTo("match")} onMenu={() => goTo("menu")} />
      )}
      {screen === "menu" && (
        <GarageCanvas>
          <MainMenu onStart={() => goTo("match")}>
            <MatchSetup />
            <div className="garage-sound">
              <SoundSettings />
            </div>
          </MainMenu>
        </GarageCanvas>
      )}
      <MuteButton muted={muted} onToggle={toggleMuted} />
    </ErrorBoundary>
  );
};
