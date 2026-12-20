import styles from "./MuteButton.module.css";

interface MuteButtonProps {
  muted: boolean;
  onToggle: () => void;
}

export const MuteButton = ({ muted, onToggle }: MuteButtonProps) => (
  <button
    type="button"
    className={styles.button}
    aria-label={muted ? "Unmute" : "Mute"}
    onClick={onToggle}
  >
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M1 4h2v4H1zM3 3h1v6H3zM4 2h1v8H4zM5 1h1v10H5z" />
      {muted ? (
        <path d="M7 4h1v1H7zM10 4h1v1h-1zM8 5h2v2H8zM7 7h1v1H7zM10 7h1v1h-1z" />
      ) : (
        <path d="M7 4h1v4H7zM9 3h1v6H9z" />
      )}
    </svg>
  </button>
);
