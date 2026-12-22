import { type ReactNode, useEffect, useRef } from "react";
import { useErrorBoundary } from "react-error-boundary";

import { Garage } from "@/game/garage";
import { useSetupStore } from "@/ui/stores/setup-store";

interface GarageCanvasProps {
  /** The menu. It has the same position and size as the canvas. */
  children?: ReactNode;
}

/** The selected truck behind the menu. */
export const GarageCanvas = ({ children }: GarageCanvasProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { showBoundary } = useErrorBoundary();
  const arenaId = useSetupStore((state) => state.arenaId);

  useEffect(
    function runGarage() {
      if (!containerRef.current) return;
      try {
        const garage = new Garage(containerRef.current, arenaId);
        return () => garage.dispose();
      } catch (error) {
        showBoundary(error);
      }
    },
    [showBoundary, arenaId]
  );

  return (
    <div ref={containerRef} className="game-canvas">
      {children}
    </div>
  );
};
