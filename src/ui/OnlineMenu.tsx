import { type ReactNode, useState } from "react";

import matchData from "@/data/match.json";
import net from "@/data/net.json";
import { type RoomError, type RoomInfo, type RoomSetup } from "@/types/room";

import { Button } from "./Button";
import styles from "./OnlineMenu.module.css";
import { PixelText } from "./PixelText";
import { useOnlineStore } from "./stores/online-store";
import { TruckSwitch } from "./TruckSwitch";

const ERRORS: Record<RoomError | "unreachable", string> = {
  notFound: "There is no room with this code.",
  full: "The room is full.",
  playing: "A match runs in this room. Try again after it.",
  build: "The room has a different version of the game. Reload the page.",
  closed: "The connection to the room closed.",
  mismatch: "Your last match lost its sync, so a bot drove your truck.",
  limit: "The server is at its daily limit. Try again tomorrow.",
  unreachable:
    "The server does not answer. It can also be at its daily limit. Try again later.",
};

const DIFFICULTIES: RoomSetup["difficulty"][] = ["easy", "normal", "hard"];

/** The next value after `value`. After the last one, the first one comes again. */
const nextOf = <T,>(values: readonly T[], value: T): T =>
  values[(values.indexOf(value) + 1) % values.length];

const nameOfArena = (id: string): string =>
  matchData.arenas.find((arena) => arena.id === id)?.name ?? id;

const nameOfTruck = (type: string): string =>
  matchData.trucks.find((truck) => truck.type === type)?.name ?? "";

interface SetupRowProps {
  title: string;
  value: string;
  disabled: boolean;
  onClick: () => void;
}

const SetupRow = ({ title, value, disabled, onClick }: SetupRowProps) => (
  <button
    type="button"
    className={styles.row}
    disabled={disabled}
    onClick={onClick}
  >
    <span>{title}</span>
    <PixelText className={styles.value} text={value} scale={2} />
  </button>
);

interface LobbyProps {
  room: RoomInfo;
  you: number;
  onReady: (ready: boolean) => void;
  onSetup: (setup: RoomSetup) => void;
  onStart: () => void;
}

const Lobby = ({ room, you, onReady, onSetup, onStart }: LobbyProps) => {
  const [copied, setCopied] = useState(false);
  const { setup, players, hostId, playing } = room;
  const isHost = you === hostId;
  const ready = players.find((player) => player.id === you)?.ready ?? false;
  const canStart =
    players.length >= net.minPlayers &&
    players.every((player) => player.ready || player.id === hostId);
  const change = (part: Partial<RoomSetup>) => onSetup({ ...setup, ...part });

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
  };

  let hint = "";
  if (playing) hint = "The other players finish their match.";
  else if (players.length < net.minPlayers) {
    hint = "Send the link to a friend.";
  } else if (isHost && !canStart) hint = "Wait until all players are ready.";
  else if (!isHost && ready) hint = "The host starts the match.";

  return (
    <>
      <div className={styles.code}>
        <PixelText className={styles.value} text={room.code} scale={4} />
        <Button
          label={copied ? "Copied" : "Copy link"}
          onClick={() => {
            copyLink().catch(console.error);
          }}
        />
      </div>
      <ul className={styles.players} aria-label="Players">
        {players.map((player) => (
          <li key={player.id} data-you={player.id === you}>
            <span className={styles.name}>{player.name}</span>
            <span>{nameOfTruck(player.truck)}</span>
            <span>{player.pingMs > 0 ? `${player.pingMs} ms` : ""}</span>
            <span className={styles.state}>
              {player.id === hostId ? "Host" : player.ready ? "Ready" : "..."}
            </span>
          </li>
        ))}
      </ul>
      <TruckSwitch />
      <div className={styles.rows}>
        <SetupRow
          title="Arena"
          value={nameOfArena(setup.arena)}
          disabled={!isHost || playing}
          onClick={() => change({ arena: nextOf(net.arenas, setup.arena) })}
        />
        <SetupRow
          title="Bots"
          value={setup.bots ? `Fill to ${net.maxPlayers}` : "Off"}
          disabled={!isHost || playing}
          onClick={() => change({ bots: !setup.bots })}
        />
        {setup.bots && (
          <SetupRow
            title="Difficulty"
            value={setup.difficulty}
            disabled={!isHost || playing}
            onClick={() =>
              change({ difficulty: nextOf(DIFFICULTIES, setup.difficulty) })
            }
          />
        )}
        <SetupRow
          title="HP"
          value={String(setup.maxHp)}
          disabled={!isHost || playing}
          onClick={() =>
            change({ maxHp: nextOf(matchData.hpChoices, setup.maxHp) })
          }
        />
      </div>
      {hint && (
        <p className={styles.text} role="status">
          {hint}
        </p>
      )}
      <div className={styles.go}>
        {isHost ? (
          <Button
            label="Start"
            scale={3}
            disabled={!canStart || playing}
            onClick={onStart}
          />
        ) : (
          <Button
            label={ready ? "Not ready" : "Ready"}
            scale={3}
            disabled={playing}
            onClick={() => onReady(!ready)}
          />
        )}
      </div>
    </>
  );
};

interface JoinFormProps {
  onCreate: () => void;
  onJoin: (code: string) => void;
}

const JoinForm = ({ onCreate, onJoin }: JoinFormProps) => {
  const { name, code, joining, setName, setCode } = useOnlineStore();

  return (
    <>
      <label className={styles.field}>
        <span>{"Name"}</span>
        <input
          value={name}
          maxLength={net.nameLength}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <form
        className={styles.join}
        onSubmit={(event) => {
          event.preventDefault();
          onJoin(code);
        }}
      >
        <label className={styles.field}>
          <span>{"Code"}</span>
          <input
            value={code}
            maxLength={6}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
          />
        </label>
        <Button label="Join" disabled={joining} onClick={() => onJoin(code)} />
      </form>
      <Button label="Create room" disabled={joining} onClick={onCreate} />
      <p className={styles.text}>
        {`2 to ${net.maxPlayers} players. The other players see your name. The server keeps it only while the room is open.`}
      </p>
    </>
  );
};

interface OnlineMenuProps
  extends JoinFormProps, Omit<LobbyProps, "room" | "you"> {
  onLeave: () => void;
}

/** The online panel, in the place of the match setup: the form to join a room, and then the lobby of the room. */
export const OnlineMenu = ({
  onCreate,
  onJoin,
  onLeave,
  ...lobby
}: OnlineMenuProps) => {
  const { room, you, joining, connected, error, setOpen } = useOnlineStore();

  let content: ReactNode;
  if (room) content = <Lobby room={room} you={you} {...lobby} />;
  else content = <JoinForm onCreate={onCreate} onJoin={onJoin} />;

  return (
    <aside className={styles.page} aria-label="Online">
      <header className={styles.header}>
        <Button
          label={room ? "< Leave" : "< Back"}
          onClick={() => {
            onLeave();
            if (!room) setOpen(false);
          }}
        />
        <h2 className={styles.title}>
          <PixelText className={styles.value} text="Online" scale={2} />
        </h2>
      </header>
      <div className={styles.body}>
        {error && (
          <p className={styles.error} role="alert">
            {ERRORS[error]}
          </p>
        )}
        {joining && (
          <p className={styles.text} role="status">
            {"Connecting..."}
          </p>
        )}
        {room && !connected && (
          <p className={styles.error} role="status">
            {"No connection. The game tries again."}
          </p>
        )}
        {content}
      </div>
    </aside>
  );
};
