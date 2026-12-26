import { useCallback, useEffect, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { MenuGamepad } from "@/game/menu-gamepad";
import {
  createRoom,
  joinRoom,
  leaveRoom,
  onlineEnabled,
  openRoomFromAddress,
  setReady,
  setRoomSetup,
  startRoomMatch,
} from "@/game/online-room";
import { enterFullscreen } from "@/ui/enter-fullscreen";
import { Hud } from "@/ui/Hud";
import { MainMenu } from "@/ui/MainMenu";
import { MatchSetup } from "@/ui/MatchSetup";
import { MuteButton } from "@/ui/MuteButton";
import { OnlineMenu } from "@/ui/OnlineMenu";
import { PauseMenu } from "@/ui/PauseMenu";
import { Results } from "@/ui/Results";
import { RotateMessage } from "@/ui/RotateMessage";
import { SoundSettings } from "@/ui/SoundSettings";
import { useGarageStore } from "@/ui/stores/garage-store";
import { useOnlineStore } from "@/ui/stores/online-store";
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
  const entered = useGarageStore((state) => state.entered);
  const enter = useGarageStore((state) => state.enter);
  const inRoom = useOnlineStore((state) => state.room !== null);
  const onlineOpen = useOnlineStore((state) => state.open);
  const setOnlineOpen = useOnlineStore((state) => state.setOpen);
  /** A new number makes a new `GameCanvas`, and thus a new match. */
  const [match, setMatch] = useState(0);

  useEffect(function runMenuGamepad() {
    const menuGamepad = new MenuGamepad();
    return () => menuGamepad.dispose();
  }, []);

  useEffect(function openSharedRoom() {
    openRoomFromAddress();
  }, []);

  const leaveToMenu = () => {
    leaveRoom();
    goTo("menu");
  };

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
              onRestart={inRoom ? undefined : () => setMatch(match + 1)}
              onQuit={leaveToMenu}
            >
              <SoundSettings />
            </PauseMenu>
          )}
        </>
      )}
      {screen === "results" && (
        <Results
          online={inRoom}
          onRematch={() => goTo(inRoom ? "menu" : "match")}
          onMenu={leaveToMenu}
        />
      )}
      {screen === "menu" && (
        <GarageCanvas>
          {!entered && (
            <TitleScreen
              onEnter={() => {
                fillScreen();
                enter();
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
              onOnline={
                onlineEnabled
                  ? () => {
                      setTesting(false);
                      setOnlineOpen(true);
                    }
                  : undefined
              }
            >
              {onlineOpen ? (
                <OnlineMenu
                  onCreate={() => {
                    createRoom().catch(console.error);
                  }}
                  onJoin={joinRoom}
                  onLeave={leaveRoom}
                  onReady={(ready) => {
                    fillScreen();
                    setReady(ready);
                  }}
                  onSetup={setRoomSetup}
                  onStart={() => {
                    fillScreen();
                    startRoomMatch();
                  }}
                />
              ) : (
                <MatchSetup>
                  <SoundSettings />
                </MatchSetup>
              )}
            </MainMenu>
          )}
        </GarageCanvas>
      )}
      <RotateMessage />
      <MuteButton muted={muted} onToggle={toggleMuted} />
    </ErrorBoundary>
  );
};
