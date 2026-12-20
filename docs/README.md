# Product Brain

This directory is the memory of the project. It says what we build, why we decided it, and what we know is not finished.
A new agent or developer starts here. The agents keep it up to date as part of each task.

## Where to Find It

| Question                                           | Document                                                                                             |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| What is the state of the project? What comes next? | [game/roadmap.md](./game/roadmap.md)                                                                 |
| Why did we decide this? What did we reject?        | [decisions.md](./decisions.md)                                                                       |
| What is temporary, incomplete or not verified?     | [shortcuts.md](./shortcuts.md)                                                                       |
| How do the parts of the code fit together?         | [architecture.md](./architecture.md)                                                                 |
| What is the game? What are the rules and controls? | [game/game-design.md](./game/game-design.md)                                                         |
| How does the picture get its look?                 | [game/rendering.md](./game/rendering.md)                                                             |
| What must the trucks look like?                    | [game/truck-look.md](./game/truck-look.md)                                                           |
| How do the truck, the damage and the crush work?   | [game/physics.md](./game/physics.md)                                                                 |
| How do truck types and their powers fit in?        | [game/characters.md](./game/characters.md)                                                           |
| How do the bots think?                             | [game/bot-ai.md](./game/bot-ai.md)                                                                   |
| What makes the sim deterministic?                  | [game/multiplayer.md](./game/multiplayer.md)                                                         |
| How does the sound work?                           | [game/audio.md](./game/audio.md)                                                                     |
| What do we test, and where?                        | [tests/README.md](./tests/README.md)                                                                 |
| How do we work with specs and agents?              | [spec-driven-development.md](./spec-driven-development.md), [coding-harness.md](./coding-harness.md) |

`specs/derby-prompt.md` is the original research. Do not update it. If it and a document here are different, the
document here is correct.

## When to Update It

Update the documents in the same task as the code.

| What occurred                                                     | Update                                                   |
| ----------------------------------------------------------------- | -------------------------------------------------------- |
| You or the dev selected one option and rejected another           | Add an entry to `decisions.md`                           |
| A decision is no longer correct                                   | Add a new entry, and mark the old one as replaced        |
| You took a shortcut, or found a limit or an unverified assumption | Add a row to `shortcuts.md`                              |
| You removed a shortcut                                            | Delete its row                                           |
| A system now works differently from its document                  | Correct the document                                     |
| A check of a phase passed, and you saw the result                 | Mark the check in `roadmap.md`                           |
| The dev approved the end of a phase                               | Change the current phase in `roadmap.md` and `CLAUDE.md` |

Do not write documentation for a change that has none of these effects, such as a small bug fix or a rename.

## How to Write It

- **Describe the present.** A document says how the game is now. Plans are in the roadmap. History is in git and in the
  decisions.
- **Write what the code cannot say:** the reason, the rejected option, the limit, the surprise. Do not repeat the code.
- **One fact, one place.** Link to it from other documents. After a tuning value is in `src/data/`, that file is the
  source, and the document explains only the intent.
- **Prefer an existing document.** Create a new one only for a new system, and add it to the table above.
- **Do not invent a reason.** If you do not know why, write "Reason not recorded" or ask the dev.
- Use Simplified Technical English ([writing-style.md](./writing-style.md)).

Corrections of how an agent works are not product knowledge. They go to the learning loop
([coding-harness.md](./coding-harness.md)).
