import { useEffect, useRef } from "react";

import { Game } from "@/game/game";

export const GameCanvas = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(function runGame() {
    if (!containerRef.current) return;

    const game = new Game(containerRef.current);
    game.start();

    return () => game.dispose();
  }, []);

  return <div ref={containerRef} className="game-canvas" />;
};
