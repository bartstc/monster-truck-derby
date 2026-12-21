import styles from "./Results.module.css";
import { useResultsStore } from "./stores/results-store";

interface ResultsProps {
  onRematch: () => void;
  onMenu: () => void;
}

export const Results = ({ onRematch, onMenu }: ResultsProps) => {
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
            <th>{"Punch"}</th>
            <th className={styles.poison}>{"Poison"}</th>
            <th className={styles.poison}>{"Heal blocked"}</th>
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
              <td className={styles.poison}>{Math.round(row.poison)}</td>
              <td className={styles.poison}>{Math.round(row.healBlocked)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.buttons}>
        <button type="button" className={styles.button} onClick={onRematch}>
          {"Rematch"}
        </button>
        <button type="button" className={styles.button} onClick={onMenu}>
          {"Menu"}
        </button>
      </div>
    </main>
  );
};
