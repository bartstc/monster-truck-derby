import { useEffect, useRef } from "react";
import { useErrorBoundary } from "react-error-boundary";

import { Game } from "@/game/game";

export const GameCanvas = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { showBoundary } = useErrorBoundary();

  useEffect(
    function runGame() {
      if (!containerRef.current) return;

      const game = new Game(containerRef.current);
      game.start().catch(showBoundary);

      return () => game.dispose();
    },
    [showBoundary]
  );

  return <div ref={containerRef} className="game-canvas" />;
};
