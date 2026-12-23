# E2E Testing

This document gives the reasons for how we test in a real browser. It extends [README.md](./README.md). The
`e2e-testing` skill tells you how to write a test.

Audience: developers and AI agents who write or review E2E tests.

## 1. What E2E owns

E2E proves only what needs a real browser:

- The page starts without errors, and the canvas draws.
- The path of the player: menu → match → results → rematch, and pause.
- The keys reach the truck.
- The determinism hash is the same in Chromium and Firefox.
- The frame rate in a scripted drive, with a loose limit.

Game rules, bots and balance belong to the sim tier. The appearance of a screen belongs to the visual tier.

## 2. Practices

**2.1 A match runs in real time.** The number of ticks is different in each run. Thus, an E2E test never asserts an exact
result of a match. It asserts a direction: the speed increases, the HP decreases.

**2.2 The start state comes from the URL.** `?seed=123&bots=1` gives a short match with a known start. A test does not
change the internals of the game. The `seed` parameter comes in Phase 1 and `bots` in Phase 4.

**2.3 The HUD is the readable state.** A test cannot read the canvas. If a test needs a value that the HUD does not show,
the test is probably in the wrong tier.

**2.4 Wait for what the player sees.** Use web-first assertions. Never use a fixed time. If a result needs time, increase
the timeout of that one assertion and write the reason.

**2.5 Fail on errors.** Each journey collects the page errors and console errors, and fails if there are any. A WebGL
error often has no other sign.

**2.6 No mocks.** The game has no network. There is nothing to replace.

**2.7 Use roles.** A button or a meter that a test cannot find by its role is an accessibility defect.

## 3. Browsers and GPU

CI has no GPU. The browsers use software rendering, which is slow. The sim continues, but the clock limits each frame to
0.25 s, so a match can be slower than real time. Give generous timeouts. A frame rate from CI is not a measure of the
real performance.

The tests run with one worker (`workers: 1`). Each browser draws on all CPU cores, so parallel browsers time out or crash.

On Linux, Firefox needs an X display for WebGL, also in headless mode. If there is none, `e2e/virtual-display.ts` starts
`Xvfb` for the run. `playwright install --with-deps` installs `Xvfb`.
CI runs the tests in the pinned Playwright container, which contains the browsers and `Xvfb`.

We run Chromium and Firefox, because their JavaScript engines are different. This is important for determinism. WebKit
is not in the set.

## 4. Flakiness

CI has 2 retries, but a test that passes on a retry fails the build (`failOnFlakyTests`). Find the cause. The usual causes
are a fixed time, an exact result of a match, and a key press before the game listens.

To quarantine a test, use `test.fixme()` with a comment that gives the cause.

## 5. Review Checklist

- [ ] The behavior needs a real browser.
- [ ] No fixed time, no `networkidle`, no `force`.
- [ ] No exact HP, position or time from a match.
- [ ] Keys are physical codes (`KeyW`).
- [ ] The journey checks the collected errors.
- [ ] No screenshot of a match.
