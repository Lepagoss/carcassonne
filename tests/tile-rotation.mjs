import assert from "node:assert/strict";
import { BASE_TILES } from "../data/tiles-base.js";
import { renderTileSvgMarkup } from "../src/ui/tile-svg.js";

// Tile artwork stays in local coordinates. Only its parent rotates.
for (const tile of BASE_TILES) {
  if (!tile.monastery && !tile.cities.some(c => c.shield)) continue;
  const marker = tile.monastery ? '<polygon points="-15,-5' : 'aria-label="Щит"';
  let original;
  for (let rotation = 0; rotation < 4; rotation++) {
    const svg = renderTileSvgMarkup(tile, { rotation, showSegments: true });
    const start = svg.indexOf(`<g transform="rotate(${rotation * 90} 50 50)">`);
    const icon = svg.indexOf(marker);
    assert.ok(start >= 0 && icon > start, tile.id);
    const groups = svg.slice(start, svg.lastIndexOf("<g ", icon)).match(/<g\b|<\/g>/g);
    assert.equal(groups.reduce((depth, tag) => depth + (tag === "<g" ? 1 : -1), 0), tile.monastery ? 1 : 2, tile.id);
    const artwork = svg.slice(svg.lastIndexOf("<g ", icon), svg.indexOf("</g>", icon));
    original ??= artwork;
    assert.equal(artwork, original, tile.id);
  }
}
console.log("OK: shields and monasteries rotate with their tiles");
