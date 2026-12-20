import { type ReactNode, useEffect, useRef } from "react";
import { useErrorBoundary } from "react-error-boundary";

import { Garage } from "@/game/garage";

interface GarageCanvasProps {
  /** The menu. It has the same position and size as the canvas. */
  children?: ReactNode;
}

/** The selected truck behind the menu. */
export const GarageCanvas = ({ children }: GarageCanvasProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { showBoundary } = useErrorBoundary();

  useEffect(
    function runGarage() {
      if (!containerRef.current) return;
      try {
        const garage = new Garage(containerRef.current);
        return () => garage.dispose();
      } catch (error) {
        showBoundary(error);
      }
    },
    [showBoundary]
  );

  return (
    <div ref={containerRef} className="game-canvas">
      {children}
    </div>
  );
};
