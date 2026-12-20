import { HealthBar } from "./HealthBar";
import { useHudStore } from "./stores/hud-store";

export const Hud = () => {
  const hp = useHudStore((state) => state.hp);
  const maxHp = useHudStore((state) => state.maxHp);

  return <HealthBar hp={hp} maxHp={maxHp} />;
};
