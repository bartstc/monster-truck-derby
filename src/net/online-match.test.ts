import { describe, expect, it } from "vitest";

import aiData from "@/data/ai.json";
import junkyard from "@/data/arenas/junkyard.json";
import stadium from "@/data/arenas/stadium.json";
import net from "@/data/net.json";
import { Bots } from "@/sim/ai/bots";
import { type ArenaData } from "@/sim/arena";
import { Sim } from "@/sim/sim";
import { type InputCommand } from "@/sim/types";
import { botMatchOptions } from "@/test-lib/determinism";
import { FakeNetwork, type LinkQuality } from "@/test-lib/fake-network";
import { type RoomError, type RoomInfo } from "@/types/room";

import { unpackCommand } from "./pack-command";
import { RollbackSession } from "./rollback-session";
import { type ClientMatch, RoomClient } from "./room-client";

/** The arena of the next match. */
let arena: ArenaData = junkyard;

const createSim = async (trucks: number) => {
  const options = botMatchOptions(1);
  const sim = await Sim.create({
    ...options,
    arena,
    trucks: options.trucks
      .slice(0, trucks)
      .map((truck, i) => ({ ...truck, point: arena.spawns[i] })),
  });
  const bots = new Bots(aiData, arena, {
    seed: 1,
    ids: sim.curr.trucks.map((t) => t.id),
    humans: [],
    difficulty: "normal",
    truckCount: trucks,
  });
  return { sim, bots };
};

/** A client without a picture. Its keys change with the time, and each client has other keys. */
class TestPlayer {
  readonly client: RoomClient;
  room: RoomInfo | null = null;
  match: ClientMatch | null = null;
  session: RollbackSession | null = null;
  sim: Sim | null = null;
  connection = "";
  rollbacks = 0;
  resyncs = 0;
  ended = false;
  events: string[] = [];
  readonly errors: RoomError[] = [];

  constructor(
    private readonly network: FakeNetwork,
    readonly index: number,
    quality: LinkQuality,
    build = "test"
  ) {
    this.client = new RoomClient(
      {
        url: "",
        build,
        token: `token-of-the-player-${index}`,
        profile: { name: `P${index}`, truck: "thunder" },
        tuning: net,
        connect: network.connect(quality, (id) => (this.connection = id)),
        nowMs: () => network.nowMs,
      },
      {
        onRoom: (room) => (this.room = room),
        onMatch: (match) => (this.match = match),
        onMatchEnd: () => (this.ended = true),
        onResync: () => {
          this.resyncs += 1;
          this.session?.restart();
        },
        onError: (error) => this.errors.push(error),
        onConnected: () => undefined,
      }
    );
  }

  async load(): Promise<void> {
    const { match } = this;
    if (!match) throw new Error("No match");
    const { sim, bots } = await createSim(match.start.slots.length);
    this.sim = sim;
    this.session = new RollbackSession(
      sim,
      bots,
      match.log,
      match.clock,
      match.slot,
      net,
      net.relay.matchSeconds * 60,
      {
        readInput: (out) => {
          this.readKeys(out);
        },
        onInput: (tick, command) => {
          this.client.setCommand(tick, command);
        },
        onEvent: () => undefined,
        onTick: () => undefined,
        onConfirmedEvent: (event, tick) =>
          this.events.push(`${tick} ${event.t}`),
        onEnd: () => undefined,
        onHash: (tick, hash) => {
          this.client.setHash(tick, hash);
        },
        beforeRollback: () => (this.rollbacks += 1),
        afterRollback: () => undefined,
        onReset: () => (this.events = []),
      }
    );
  }

  frame(nowMs: number): void {
    this.client.update();
    this.session?.update(nowMs, () => nowMs);
    if (this.session) this.client.setPresent(!this.session.behind);
  }

  private readKeys(out: InputCommand): void {
    const phase = Math.floor(this.network.nowMs / 400) + this.index * 3;
    out.throttle = phase % 7 === 0 ? -1 : 1;
    out.steer = (phase % 3) - 1;
    out.boost = phase % 4 === 0;
    out.power = phase % 11 === 0;
  }
}

const run = (
  network: FakeNetwork,
  players: readonly TestPlayer[],
  ms: number
): void => {
  const end = network.nowMs + ms;
  while (network.nowMs < end) {
    network.advance(network.nowMs + 1000 / 60);
    for (const player of players) player.frame(network.nowMs);
  }
};

const start = async (
  qualities: readonly LinkQuality[],
  bots = true
): Promise<{ network: FakeNetwork; players: TestPlayer[] }> => {
  const network = new FakeNetwork();
  const players: TestPlayer[] = [];
  // The first player in the room is the host.
  for (const quality of qualities) {
    players.push(new TestPlayer(network, players.length + 1, quality));
    run(network, players, 500);
  }
  for (const { client, index } of players) {
    client.setProfile({ name: `P${index}`, truck: "thunder" }, true);
  }
  const { room } = players[0];
  if (!room) throw new Error("No room");
  players[0].client.setSetup({ ...room.setup, bots });
  run(network, players, 1000);
  players[0].client.startMatch();
  run(network, players, 1000);
  for (const player of players) await player.load();
  return { network, players };
};

/** The state that a sim without rollback gets from the confirmed rows. */
const replay = async ({ log }: ClientMatch, ticks: number): Promise<number> => {
  const { trucks } = log.rows;
  const { sim, bots } = await createSim(trucks);
  const humans = bots.commands.map((c) => ({ ...c }));
  bots.think(sim.curr, sim.events);
  for (let tick = 1; tick <= ticks; tick++) {
    const mask = log.rows.at(tick, trucks);
    sim.step(
      bots.commands.map((command, i) => {
        const human = (mask & (1 << i)) !== 0;
        bots.setHuman(i + 1, human);
        unpackCommand(log.rows.at(tick, i), humans[i]);
        return human ? humans[i] : command;
      })
    );
    bots.think(sim.curr, sim.events);
  }
  const hash = sim.hashOf(sim.save());
  sim.dispose();
  return hash;
};

/** Stops all players at the same confirmed tick, and gives their hashes. */
const finalHashes = (
  network: FakeNetwork,
  players: readonly TestPlayer[],
  tick: number
): number[] => {
  for (const { session } of players) session?.stopAt(tick);
  run(network, players, 1500);
  return players.map(({ sim, session }) => {
    expect(session?.finished).toBe(true);
    return sim ? sim.hashOf(sim.save()) : 0;
  });
};

const GOOD = { delayMs: 20, jitterMs: 5 };
const NORMAL = { delayMs: 40, jitterMs: 15 };
const BAD = { delayMs: 90, jitterMs: 60 };

describe("online match", () => {
  it.each([
    ["Stadium", stadium],
    ["Junkyard", junkyard],
  ])(
    "gives all players the state of a match without predictions in %s",
    async (_, played) => {
      arena = played;
      const { network, players } = await start([GOOD, NORMAL, BAD]);
      run(network, players, 25_000);

      const hashes = finalHashes(network, players, 1400);

      const match = players[0].match;
      const expected = match ? await replay(match, 1400) : 0;
      expect(hashes).toEqual([expected, expected, expected]);
      expect(players.map((p) => p.resyncs)).toEqual([0, 0, 0]);
      expect(players[2].rollbacks).toBeGreaterThan(10);
      expect(players[1].events).toEqual(players[0].events);
      expect(match?.start.slots).toHaveLength(8);
    },
    60_000
  );

  it("runs with 8 players and without bots", async () => {
    const { network, players } = await start(
      [GOOD, GOOD, GOOD, NORMAL, NORMAL, NORMAL, BAD, BAD],
      false
    );
    run(network, players, 9000);

    const hashes = finalHashes(network, players, 450);

    expect(new Set(hashes).size).toBe(1);
    expect(players[0].match?.start.slots.every((s) => s.player > 0)).toBe(true);
  }, 60_000);

  it("gives a lost player to a bot, and gives the truck back", async () => {
    const { network, players } = await start([GOOD, NORMAL]);
    run(network, players, 4000);
    const [first, second] = players;
    const rows = first.match?.log;
    const isHuman = () => ((rows?.rows.at(rows.tick, 8) ?? 0) & 2) !== 0;
    expect(isHuman()).toBe(true);

    // The browser of the second player stands still, and its connection breaks.
    network.cut(second.connection);
    run(network, [first], 12_000);
    expect(isHuman()).toBe(false);

    run(network, players, 5000);
    expect(isHuman()).toBe(true);
    const tick = (rows?.tick ?? 0) + 30;
    const [a, b] = finalHashes(network, players, tick);
    expect(a).toBe(b);
  }, 60_000);

  it("opens a silent connection again", async () => {
    const { network, players } = await start([GOOD, NORMAL]);
    run(network, players, 4000);
    const [, second] = players;
    const before = second.connection;

    network.silence(before);
    run(network, players, 12_000);

    expect(second.connection).not.toBe(before);
    const tick = (players[0].match?.log.tick ?? 0) + 30;
    const [a, b] = finalHashes(network, players, tick);
    expect(a).toBe(b);
  }, 60_000);

  it("calculates the match again after a different state", async () => {
    const { network, players } = await start([GOOD, GOOD, NORMAL]);
    run(network, players, 4000);
    // Only a defect can do this.
    const { sim } = players[1];
    if (sim) sim.curr.rng.seed += 1;
    const truck = sim?.curr.trucks[0];
    if (truck) truck.boostMeter = 0.123;
    run(network, players, 9000);

    expect(players.map((p) => p.resyncs)).toEqual([0, 1, 0]);
    const tick = (players[0].match?.log.tick ?? 0) + 30;
    expect(new Set(finalHashes(network, players, tick)).size).toBe(1);
  }, 60_000);
});

describe("room", () => {
  it("refuses another build and a player during a match", async () => {
    const { network, players } = await start([GOOD, GOOD]);
    const late = new TestPlayer(network, 9, GOOD);
    const old = new TestPlayer(network, 8, GOOD, "old");
    run(network, [...players, late, old], 500);

    expect(late.errors).toEqual(["playing"]);
    expect(old.errors).toEqual(["build"]);
  });

  it("starts only when all players are ready", () => {
    const network = new FakeNetwork();
    const players = [new TestPlayer(network, 1, GOOD)];
    run(network, players, 500);
    players.push(new TestPlayer(network, 2, GOOD));
    run(network, players, 500);
    players[0].client.startMatch();
    players[1].client.startMatch();
    run(network, players, 500);

    expect(players[0].match).toBeNull();
    expect(players[0].room?.players).toHaveLength(2);
  });

  it("is a lobby again after the match, and the next player becomes the host", async () => {
    const { network, players } = await start([GOOD, GOOD, GOOD]);
    run(network, players, 1000);
    for (const { client } of players) client.matchDone();
    run(network, players, 500);

    expect(players.every((p) => p.ended)).toBe(true);
    expect(players[1].room?.playing).toBe(false);

    players[0].client.close();
    run(network, players.slice(1), 500);
    const { room } = players[1];
    expect(room?.hostId).toBe(room?.players[0].id);
    expect(room?.players).toHaveLength(2);
  });

  it("closes an old lobby", () => {
    const network = new FakeNetwork();
    const player = new TestPlayer(network, 1, GOOD);
    run(network, [player], 500);

    expect(network.room.wake(network.nowMs + 11 * 60_000)).toBe(false);
  });
});
