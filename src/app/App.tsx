import { ErrorBoundary } from "react-error-boundary";

import { MainMenu } from "@/ui/MainMenu";
import { useScreenStore } from "@/ui/stores/screen-store";

import { GameCanvas } from "./GameCanvas";

export const App = () => {
  const screen = useScreenStore((state) => state.screen);
  const goTo = useScreenStore((state) => state.goTo);

  return (
    <ErrorBoundary
      fallback={<p role="alert">{"The game stopped. Reload it."}</p>}
    >
      {screen === "match" ? (
        <GameCanvas />
      ) : (
        <MainMenu onStart={() => goTo("match")} />
      )}
    </ErrorBoundary>
  );
};
