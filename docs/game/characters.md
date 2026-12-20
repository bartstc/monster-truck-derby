# Characters

A character is a truck type with its own tuning, look and, possibly, a power. Characters come in Phase 5
([roadmap.md](./roadmap.md)). This document says which rules keep the code ready for them, and what is not decided.

## What Makes a Character

| Part   | Location                                                                          |
| ------ | --------------------------------------------------------------------------------- |
| Tuning | `src/data/trucks/<type>.json`. The file name is the id of the type                |
| Power  | A rule in `src/sim/`, with its numbers in the truck file                          |
| Look   | A model and effects in `src/render/`. They read the sim state and the `SimEvent`s |
| Sound  | `src/audio/`, from the same state and events                                      |

A power is always a game rule, because it changes the result of a match. The bolts and the bats are only presentation.

## Rules from Phase 1

These rules keep the cost of characters low. They add almost no work now.

1. **Each truck has its own tuning.** A system gets the tuning of the truck as a parameter. There is no global truck
   tuning.
2. **The state of a truck contains the id of its type.** The renderer and the audio select the look and the sound from
   it.
3. **The arena and the trucks have separate collision groups**, also for the rays of the wheels.
4. **Systems iterate over a list of trucks**, also when there is only one.
5. **Commands go through one place before they reach the vehicle.** A stun can then replace them with neutral commands.

**Do not build an ability system before Phase 5.** The correct shape is not known before damage and two real powers
exist.

## Example Ideas

The dev gave these ideas. They test the design. They are not the final list.

### Thor

- **Passive.** A strong hit stuns the other truck and the trucks near it for 1 s.
- **Sim:** a stun timer in ticks on each truck. A stunned truck gets neutral commands, but its physics continues.
- **Presentation:** a new `SimEvent` starts the bolts. The stun timer in the state shows which trucks are stunned.
- **Risk:** repeated stuns can lock a truck. A time of immunity after each stun prevents this.

### Dracula

- **Active.** The truck becomes a group of bats for 3 s. Other trucks cannot hit it.
- **Sim:** a timer in ticks. The collision mask of the truck excludes trucks but not the arena. It gets no damage.
- **Presentation:** bats replace the model while the timer runs.
- **Risk:** the truck can become solid inside another truck. The power must end only at a free position, with a limit.

## Truck Detail Ideas

These are ideas of the dev for later. They are details of the look, and nobody planned them yet.

1. **Two vertical exhaust pipes at the front.** They stand on the hood, one on each side, as in the
   [long pickup](./references/truck-long-pickup.png). The picture also shows flames and smoke from the pipes. The truck
   now has two short pipes at the rear.

## Open Questions

- The ability key needs a new field in `InputCommand`. The game has no jump for all (D024),
  but a jump can be the power of one character.
- Does a power have a cooldown, a meter, or the same meter as the boost?
- Can a stunned truck use its power?
- Do names such as Thor need a different name or look, so that they do not resemble a protected character? The myth is
  free,
  but the design of a film or comic is not.
