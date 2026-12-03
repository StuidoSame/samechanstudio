# Desktop widget positioning

2026-12-03 KST. The clock and calendar can be positioned independently on the existing desktop. Their date, time, typography, card styling and default adaptive grid are retained.

Hold a widget for 500 ms and drag it. Right-click a widget or focus it and press Enter or Space to open its actions. On touch, hold and release in place to open those actions. Choose Move widget, then use the arrow keys to move 16 px per step or Shift and an arrow key to move 40 px. Enter saves and Escape cancels. Reset applies to the selected widget or both widgets across saved screen layouts.

The existing desktop workspace supplies the menu bar, Dock and safe-area boundaries. The controller measures each widget's grid anchor and card size, and translates only the selected card while dragging. Release chooses a nearby clear placement when cards overlap. If a single reset's default is occupied by the other card, the default takes priority and the other card is temporarily fitted around it without rewriting that card's saved coordinates. An exceptionally short workspace can retain the existing scrollable grid when two whole cards cannot fit.

The card lifts to 1.04× over 150 ms around the grab point. Drag translation follows pointer events with no CSS transition. Release and reset settle over 210 ms. Reduced Motion removes lift and animated settling. Touch retains panning before the hold and keeps pinch zoom available. Escape, pointer cancellation, window blur, application activation and geometry changes end input without storing a drag in progress.

The separate `same-studio-widget-positions-v1` preference stores normalized coordinates for wide, regular, compact and short layouts. It is updated on a completed move or a reset. Reflow, date changes, resizing and reading the store do not write to it. The moving widget retains its original grab offset. Pointer updates are handled in the home component's controller without re-rendering the desktop per frame.

Run the focused geometry and browser checks with the existing Node and browser tooling.

```text
node --experimental-strip-types --test tests/desktop-widget-positions.test.mjs
node scripts/verify-desktop-widgets-browser.mjs --engine msedge
node scripts/verify-desktop-widgets-browser.mjs --engine webkit
```

The loopback preview is http://127.0.0.1:3002/. Evidence is written under `outputs/desktop-widgets/`. Fetch completed with the pre-existing Rhythm Pop work tree modifications intact. Fast-forward pull was skipped under the repository's dirty-tree rule. This work added no remote commits or deployments.

## Implementation and verification notes

- The initial HEAD was `d3290211fbd8b1b51f5f9ea821ff95d983b72dd9`. Commits `00eb5e4`, `bc0261c` and `1d26a6a` contain localized controls, coordinate persistence and interactive UI respectively.
- On Windows with Node 24.14.1 and npm 11.11.0, typecheck passed, 39 focused and affected unit tests passed, the five-language suite passed 10/10 with zero catalog findings, and rendered HTML passed 28/28. Affected ESLint passed with the existing logo `<img>` warning. Production build passed with existing Vinext notices.
- Windows Edge 158.0.4370.45 passed 55/55 checks. Windows Playwright WebKit 27.2 passed 45/45. Each run checked five viewport samples and recorded zero runtime or local HTTP errors. The configured 500 ms hold activated in 501.8 ms on Edge and 514 ms on WebKit in those runs. Both engines verified independent mouse movement, no writes during drag, bounds, collision, reload, five locales, theme and text size, viewport recovery, keyboard save and reset, window drag and Dock restoration. CDP touch on Edge covered a short tap, native compact scrolling before the hold, drag, cancellation, secondary-finger cancellation and reset through the touch actions. Clock and calendar rolled into the next month in a simulated local midnight test. The action panel takes focus after the native touch release's focus update. The WebKit check waits for the settled transform and the existing app close animation before comparing positions or opening the menu. See `edge-verified/report.json` and `webkit-verified/report.json` under `outputs/desktop-widgets/`.
- The manager model is GPT-6.2 Sol. The configured `sol-high` role implemented the gesture and geometry and `luna-high` localized the controls. Runtime effort details and the current Fast service tier were not available. No preference was changed. RTK 1.3.0 confirmed the pre-existing work tree changes. Graft structural verification passed with 2,009 nodes and 4,743 edges at the checkpoint. Estimated Graft reading savings were 559,088 tokens, inclusive of the gesture agent's estimate. Billing usage is not measured here.
- Physical macOS, iOS, iPadOS, Android, actual foldable hardware, platform assistive technology and native browser zoom remain unverified. Touch via Edge CDP and viewport changes are emulator results. The existing small-screen home scroller remains available. The status is `WEBSITE_DRAGGABLE_WIDGETS_PARTIAL` until the missing platform checks have evidence.
