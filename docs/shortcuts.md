# Shortcuts and Known Limits

This is the list of what is temporary, incomplete or not verified. Read it before you build on one of these areas. Add
a row when you take a shortcut. Delete the row when you remove it. Put an `AIDEV-TODO:` anchor at the location in the
code, if there is one.

| Area   | Shortcut or limit                                                                                          | Risk                                                              | Remove it when                         |
| ------ | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------- |
| Sim    | `src/sim/math/det.ts` does not exist                                                                       | Lint bans `Math.sin` and others, so steering code cannot use them | Phase 1, when steering needs it        |
| Sim    | It is not verified that vehicle controllers continue after `World.restoreSnapshot()`                       | Replay and rollback can fail                                      | Phase 5 tests it                       |
| Tuning | All start values come from design reasoning, not from playtests                                            | The game can feel wrong                                           | The playtests of each phase            |
| Assets | The candidate lists and licenses are not verified                                                          | A file with a wrong license                                       | Each asset is checked when it is added |
| Tests  | The visual baseline of the menu does not exist                                                             | `pnpm test:visual` fails                                          | `pnpm test:visual:update` runs         |
| CI     | SonarCloud is off (`SONARCLOUD_ENABLED` in `ci.yml`), and `SONAR_PROJECT_KEY` has the name of the template | No static analysis by Sonar                                       | The dev creates the Sonar project      |
