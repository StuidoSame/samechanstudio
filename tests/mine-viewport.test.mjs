import assert from "node:assert/strict";
import test from "node:test";
import { GAME_LEVELS, MINE_CONFIG } from "../app/components/play/games/minesEngine.ts";
import {
  fitMineBoard, MINE_FIT_VIEW, panMineView, projectMineView, revealMineCellInView, validateMineViews, zoomMineView,
} from "../app/components/play/games/mineViewport.ts";

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < .01, `${actual} is not within .01 of ${expected}`);

test("fit fits every row and column including gaps and frame at desktop, touch and narrow heights", () => {
  for (const [width, height, dpr] of [[273, 113, 1], [350, 330, 3], [770, 71, 2], [448, 404, 1.25], [1050, 880, 1]]) {
    for (const level of GAME_LEVELS) {
      const fit = fitMineBoard(level, width, height, dpr);
      const { columns, rows } = MINE_CONFIG[level];
      assert.ok(fit.cell > 0 && fit.cell <= 44);
      assert.ok(fit.board.x <= width && fit.board.y <= height);
      near((fit.board.x - 2 * fit.frame - fit.gap * (columns - 1)) / columns, fit.cell);
      near((fit.board.y - 2 * fit.frame - fit.gap * (rows - 1)) / rows, fit.cell);
      const origin = projectMineView(fit, MINE_FIT_VIEW);
      near(origin.x, (width - fit.board.x) / 2);
      near(origin.y, (height - fit.board.y) / 2);
    }
  }
  assert.equal(fitMineBoard("easy", 300, 0), null);
});

test("pinching keeps the same board point under the moving touch midpoint", () => {
  const fit = fitMineBoard("expert", 320, 240);
  const from = { x: 155, y: 118 };
  const to = { x: 193, y: 139 };
  const orig = projectMineView(fit, MINE_FIT_VIEW);
  const resized = projectMineView(fit, zoomMineView(fit, MINE_FIT_VIEW, 3, from, to));
  near((from.x - orig.x) / orig.scale, (to.x - resized.x) / resized.scale);
  near((from.y - orig.y) / orig.scale, (to.y - resized.y) / resized.scale);
});

test("pan clamps both axes and keyboard focus can reach the opposite corner without changing zoom", () => {
  const fit = fitMineBoard("expert", 320, 175);
  const zoom = zoomMineView(fit, MINE_FIT_VIEW, 4);
  const topLeft = panMineView(fit, zoom, 50_000, 50_000);
  const topLeftOrigin = projectMineView(fit, topLeft);
  near(topLeftOrigin.x, 0);
  near(topLeftOrigin.y, 0);

  const last = MINE_CONFIG.expert.columns * MINE_CONFIG.expert.rows - 1;
  const corner = revealMineCellInView(fit, topLeft, last);
  const cornerOrigin = projectMineView(fit, corner);
  near(cornerOrigin.x + (fit.board.x - fit.frame) * cornerOrigin.scale, fit.viewport.x);
  near(cornerOrigin.y + (fit.board.y - fit.frame) * cornerOrigin.scale, fit.viewport.y);
  near(cornerOrigin.scale, topLeftOrigin.scale);
  assert.equal(revealMineCellInView(fit, corner, last).scale, corner.scale);

  const bottomRight = projectMineView(fit, panMineView(fit, zoom, -50_000, -50_000));
  near(bottomRight.x + fit.board.x * bottomRight.scale, fit.viewport.x);
  near(bottomRight.y + fit.board.y * bottomRight.scale, fit.viewport.y);
  assert.deepEqual(zoomMineView(fit, zoom, -1), MINE_FIT_VIEW);
});

test("rotation reprojects the saved normalized location and validates each level independently", () => {
  const portrait = fitMineBoard("expert", 310, 430, 2);
  const landscape = fitMineBoard("expert", 740, 230, 2);
  const view = zoomMineView(portrait, { x: .48, y: .56, scale: 4 }, 5);
  for (const fit of [portrait, landscape]) {
    const origin = projectMineView(fit, view);
    near((fit.viewport.x / 2 - origin.x) / (fit.board.x * origin.scale), view.x);
    near((fit.viewport.y / 2 - origin.y) / (fit.board.y * origin.scale), view.y);
  }
  const valid = validateMineViews({ version: 1, levels: { expert: view, hard: { x: .6, y: .7, scale: 999 }, easy: { x: NaN, y: 2, scale: 3 } } });
  assert.deepEqual(valid, { version: 1, levels: { expert: view } });
  assert.equal(validateMineViews({ version: 2, levels: { expert: view } }), null);
});
