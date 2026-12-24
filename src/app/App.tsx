import { useCallback, useEffect, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { MenuGamepad } from "@/game/menu-gamepad";
import { enterFullscreen } from "@/ui/enter-fullscreen";
import { Hud } from "@/ui/Hud";
import { MainMenu } from "@/ui/MainMenu";
import { MatchSetup } from "@/ui/MatchSetup";
import { MuteButton } from "@/ui/MuteButton";
import { PauseMenu } from "@/ui/PauseMenu";
import { Results } from "@/ui/Results";
import { RotateMessage } from "@/ui/RotateMessage";
import { SoundSettings } from "@/ui/SoundSettings";
import { useGarageStore } from "@/ui/stores/garage-store";
import { usePauseStore } from "@/ui/stores/pause-store";
import { useScreenStore } from "@/ui/stores/screen-store";
import { useSoundStore } from "@/ui/stores/sound-store";
import { TitleScreen } from "@/ui/TitleScreen";
import { TouchControls } from "@/ui/TouchControls";
import { TOUCH_QUERY, useMediaQuery } from "@/ui/use-media-query";

import { GameCanvas } from "./GameCanvas";
import { GarageCanvas } from "./GarageCanvas";

export const App = () => {
  const screen = useScreenStore((state) => state.screen);
  const goTo = useScreenStore((state) => state.goTo);
  const muted = useSoundStore((state) => state.muted);
  const toggleMuted = useSoundStore((state) => state.toggleMuted);

  const paused = usePauseStore((state) => state.paused);
  const setPaused = usePauseStore((state) => state.setPaused);
  const touch = useMediaQuery(TOUCH_QUERY);
  const pause = useCallback(() => setPaused(true), [setPaused]);
  const testing = useGarageStore((state) => state.testing);
  const setTesting = useGarageStore((state) => state.setTesting);
  const endTest = useCallback(() => setTesting(false), [setTesting]);
  /** The first input of the page. The title screen shows only before it. */
  const [entered, setEntered] = useState(false);
  /** A new number makes a new `GameCanvas`, and thus a new match. */
  const [match, setMatch] = useState(0);

  useEffect(function runMenuGamepad() {
    const menuGamepad = new MenuGamepad();
    return () => menuGamepad.dispose();
  }, []);

  const fillScreen = () => {
    if (touch) enterFullscreen().catch(console.error);
  };

  return (
    <ErrorBoundary
      fallback={<p role="alert">{"The game stopped. Reload it."}</p>}
    >
      {screen === "match" && (
        <>
          <GameCanvas key={match}>
            <Hud />
          </GameCanvas>
          {touch && !paused && <TouchControls onExit={pause} />}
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
          {!entered && (
            <TitleScreen
              onEnter={() => {
                fillScreen();
                setEntered(true);
              }}
            />
          )}
          {/* On a phone, the menu uses the place of the controls. */}
          {entered && touch && testing && (
            <TouchControls testing onExit={endTest} />
          )}
          {entered && !(touch && testing) && (
            <MainMenu
              onStart={() => {
                fillScreen();
                goTo("match");
              }}
            >
              <MatchSetup />
              <div className="garage-sound">
                <SoundSettings />
              </div>
            </MainMenu>
          )}
        </GarageCanvas>
      )}
      <RotateMessage />
      <MuteButton muted={muted} onToggle={toggleMuted} />
    </ErrorBoundary>
  );
};
