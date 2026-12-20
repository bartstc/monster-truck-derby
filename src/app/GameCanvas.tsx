import { type ReactNode, useEffect, useRef } from "react";
import { useErrorBoundary } from "react-error-boundary";

import { Game } from "@/game/game";

interface GameCanvasProps {
  /** The HUD. It has the same position and size as the canvas. */
  children?: ReactNode;
}

export const GameCanvas = ({ children }: GameCanvasProps) => {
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

  // AIDEV-NOTE: The renderer appends the canvas after the children. Both use the one grid cell, so the HUD has the size
  // of the canvas.
  return (
    <div ref={containerRef} className="game-canvas">
      {children}
    </div>
  );
};
