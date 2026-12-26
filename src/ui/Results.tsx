import { Button } from "./Button";
import styles from "./Results.module.css";
import { useResultsStore } from "./stores/results-store";

interface ResultsProps {
  onRematch: () => void;
  onMenu: () => void;
  /** Online, the next match starts from the room. */
  online?: boolean;
}

export const Results = ({ online, onRematch, onMenu }: ResultsProps) => {
  const { winner, playerWon, rows } = useResultsStore();
  const title = playerWon ? "You win!" : winner ? `${winner} wins` : "Draw";

  return (
    <main className={styles.results}>
      <h1 className={styles.title}>{title}</h1>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{"#"}</th>
            <th>{"Truck"}</th>
            <th>{"KOs"}</th>
            <th>{"Crushes"}</th>
            <th>{"Damage"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.place}</td>
              <td>{row.name}</td>
              <td>{row.kos}</td>
              <td>{row.crushes}</td>
              <td>{Math.round(row.damage)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.buttons}>
        <Button
          label={online ? "Back to room" : "Rematch"}
          onClick={onRematch}
        />
        <Button label="Menu" onClick={onMenu} />
      </div>
    </main>
  );
};
