/**
 * Процедурный SVG-рендерер тайлов «Каркассона» по данным из data/tiles-base.js.
 * Не содержит хардкода конкретных tile.id — рисует всё из edges, cities, roads, fields, monastery, shield.
 *
 * Контракт портов (rotation = 0):
 *       N0     N1
 *    ┌───[  N  ]───┐
 * W1 │             │ E0
 *    │W           E│
 * W0 │             │ E1
 *    └───[  S  ]───┘
 *       S1     S0
 */

export const DIRS = ["N", "E", "S", "W"];
const DIR_INDEX = { N: 0, E: 1, S: 2, W: 3 };

// Контрастные цвета для разделения полей f1..f4 поверх зелёного луга
export const FIELD_COLORS = ["#0284c7", "#ea580c", "#9333ea", "#e11d48"];

const EDGE_MID = {
  N: [50, 0],
  E: [100, 50],
  S: [50, 100],
  W: [0, 50],
};

const PORT_POS = {
  N0: [24, 9],
  N1: [76, 9],
  E0: [91, 24],
  E1: [91, 76],
  S0: [76, 91],
  S1: [24, 91],
  W0: [9, 76],
  W1: [9, 24],
};

// Полоски по краю тайла для наглядной подсветки, какой порт к какому полю относится
const PORT_STRIP = {
  N0: [6, 0, 35, 3.6],
  N1: [59, 0, 35, 3.6],
  E0: [96.4, 6, 3.6, 35],
  E1: [96.4, 59, 3.6, 35],
  S0: [59, 96.4, 35, 3.6],
  S1: [6, 96.4, 35, 3.6],
  W0: [0, 59, 3.6, 35],
  W1: [0, 6, 3.6, 35],
};

let uidCounter = 0;

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function normalizeRotation(rotation = 0) {
  return ((rotation % 4) + 4) % 4;
}

export function rotateDir(dir, rotation = 0) {
  return DIRS[(DIR_INDEX[dir] + normalizeRotation(rotation)) % 4];
}

export function rotatePort(port, rotation = 0) {
  return `${rotateDir(port[0], rotation)}${port[1]}`;
}

function rotatePoint([x, y], rotation = 0) {
  const r = normalizeRotation(rotation);
  if (r === 0) return [x, y];
  if (r === 1) return [100 - y, x];
  if (r === 2) return [100 - x, 100 - y];
  return [y, 100 - x];
}

function getCityShape(edges) {
  const sorted = [...edges].sort((a, b) => DIR_INDEX[a] - DIR_INDEX[b]);
  const n = sorted.length;

  if (n === 4) {
    return {
      rot: 0,
      path: "M 0 0 L 100 0 L 100 100 L 0 100 Z",
      wallPath: "",
      shieldPos: [50, 18],
      labelPos: [50, 50],
      labelPosWithShield: [50, 67],
    };
  }

  if (n === 3) {
    const missing = DIRS.find((d) => !sorted.includes(d));
    // Базовая форма смотрит открытым краем вниз (отсутствует S = index 2)
    const rot = normalizeRotation(DIR_INDEX[missing] - 2);
    return {
      rot,
      path: "M 0 0 L 100 0 L 100 90 Q 90 62 50 62 Q 10 62 0 90 Z",
      wallPath: "M 100 90 Q 90 62 50 62 Q 10 62 0 90",
      shieldPos: [18, 18],
      labelPos: [50, 32],
      labelPosWithShield: [50, 49],
    };
  }

  if (n === 2) {
    const i0 = DIR_INDEX[sorted[0]];
    const i1 = DIR_INDEX[sorted[1]];
    const isOpposite = (i0 + 2) % 4 === i1;

    if (isOpposite) {
      // Базовый коридор E-W (rot = 0); для N-S поворот на 90°
      const rot = sorted.includes("E") ? 0 : 1;
      return {
        rot,
        path: "M 0 10 C 12 34, 88 34, 100 10 L 100 90 C 88 66, 12 66, 0 90 Z",
        wallPath: "M 0 10 C 12 34, 88 34, 100 10 M 100 90 C 88 66, 12 66, 0 90",
        shieldPos: [82, 50],
        labelPos: [50, 50],
        labelPosWithShield: [27, 50],
      };
    }

    // Базовый угол N+W ([0, 3], rot = 0)
    const rot = i0 === 0 && i1 === 3 ? 0 : i0 + 1;
    return {
      rot,
      path: "M 0 0 L 95 0 C 60 18, 18 60, 0 95 Z",
      wallPath: "M 95 0 C 60 18, 18 60, 0 95",
      shieldPos: [51, 13],
      labelPos: [23, 23],
      labelPosWithShield: [23, 23],
    };
  }

  // n === 1: базовый край N (rot = 0)
  return {
    rot: DIR_INDEX[sorted[0]],
    path: "M 5 0 L 95 0 C 90 34, 10 34, 5 0 Z",
    wallPath: "M 95 0 C 90 34, 10 34, 5 0",
    shieldPos: [50, 13],
    labelPos: [50, 13],
    labelPosWithShield: [31, 12],
  };
}

function renderShield([cx, cy]) {
  return `
    <g transform="translate(${cx} ${cy})" aria-label="Щит">
      <path d="M -8 -9 L 8 -9 L 8 0 C 8 5.5 3.8 8.8 0 10.5 C -3.8 8.8 -8 5.5 -8 0 Z"
            fill="#1d4ed8" stroke="#f8fafc" stroke-width="1.6"/>
      <path d="M 0 -9 L 8 -9 L 8 0 C 8 2.4 6.5 4.8 4.4 6.8 L 0 0 Z"
            fill="#e2e8f0" opacity="0.9"/>
      <path d="M -8 -9 L 8 -9 L 8 0 C 8 5.5 3.8 8.8 0 10.5 C -3.8 8.8 -8 5.5 -8 0 Z"
            fill="none" stroke="#1e293b" stroke-width="0.7"/>
    </g>
  `;
}

function renderLabelPill(text, [x, y], bg, fg = "#ffffff") {
  const w = Math.max(14, text.length * 4.9 + 5);
  return `
    <g transform="translate(${x} ${y})">
      <rect x="${-w / 2}" y="-5.5" width="${w}" height="11" rx="3.2"
            fill="${bg}" stroke="#ffffff" stroke-width="0.9"/>
      <text x="0" y="2.8" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace"
            font-size="7.2" font-weight="700" fill="${fg}">${escapeXml(text)}</text>
    </g>
  `;
}

function renderMonastery(tile, totalRot, showSegments) {
  // Если есть дорога, чуть смещаем монастырь от неё, чтобы дорожка упиралась в ворота
  let cx = 50;
  let cy = 50;
  if (tile.roads.length === 1 && tile.roads[0].edges.length === 1) {
    const [mx, my] = EDGE_MID[tile.roads[0].edges[0]];
    cx = 50 - (mx - 50) * 0.14;
    cy = 50 - (my - 50) * 0.14;
  }

  const labelPos = rotatePoint([cx, cy - 17], totalRot);
  const artwork = `
      <g aria-label="Монастырь" transform="translate(${cx} ${cy})">
        <rect x="-18" y="-17" width="36" height="34" rx="5"
              fill="#d8ccb1" stroke="#8d7e60" stroke-width="1.4"/>
        <rect x="-13" y="-6" width="26" height="17" rx="1.5"
              fill="#efe6d5" stroke="#5b4632" stroke-width="1.2"/>
        <polygon points="-15,-5 0,-15 15,-5" fill="#b84a32" stroke="#5b281c" stroke-width="1.2"/>
        <rect x="-4" y="-14" width="8" height="12" fill="#e5d8c2" stroke="#5b4632" stroke-width="1"/>
        <polygon points="-5,-13 0,-21 5,-13" fill="#9c3824" stroke="#5b281c" stroke-width="1"/>
        <path d="M 0 -24.5 L 0 -20.5 M -2 -22.5 L 2 -22.5" stroke="#3f2d1e" stroke-width="1.1"/>
        <rect x="-3" y="4" width="6" height="7" rx="2.5" fill="#6b4e35"/>
      </g>
  `;
  return { artwork, label: showSegments ? renderLabelPill("M", labelPos, "#9c3824") : "" };
}

function renderGate(dir) {
  const [mx, my] = EDGE_MID[dir];
  const gx = 50 + (mx - 50) * 0.24;
  const gy = 50 + (my - 50) * 0.24;
  const rot = normalizeRotation(DIR_INDEX[dir] - 2) * 90;
  return `
    <g transform="translate(${gx} ${gy}) rotate(${rot})">
      <rect x="-10" y="-4" width="20" height="8" rx="1.5"
            fill="#8b6f4e" stroke="#473320" stroke-width="1.3"/>
      <path d="M -4.5 4 L -4.5 -0.5 A 4.5 4.5 0 0 1 4.5 -0.5 L 4.5 4 Z"
            fill="#36281c"/>
    </g>
  `;
}

function renderJunctionHub() {
  return `
    <g>
      <rect x="40.5" y="40.5" width="19" height="19" rx="4.5"
            fill="#cfc3a8" stroke="#4e4030" stroke-width="1.8"/>
      <path d="M 44 44 L 56 56 M 56 44 L 44 56" stroke="#85755d" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="4.6" fill="#6b5d47" stroke="#3d3226" stroke-width="1.1"/>
    </g>
  `;
}

/**
 * Генерирует самодостаточную SVG-разметку тайла (viewBox 0 0 100 100).
 * @param {object} tile - объект тайла из BASE_TILES
 * @param {object} [options]
 * @param {number} [options.rotation=0] - поворот по часовой стрелке (0..3)
 * @param {boolean} [options.showPorts=false] - показать порты полей N0..W1
 * @param {boolean} [options.showFieldStrips=false] - показать цветные полоски полусторон полей
 * @param {boolean} [options.showSegments=false] - показать подписи c1/c2/r1../M
 * @param {string|null} [options.activeFieldId=null] - подсветить только выбранное поле
 * @param {string} [options.className=""] - CSS-класс элемента <svg>
 */
export function renderTileSvgMarkup(tile, options = {}) {
  const {
    rotation = 0,
    showPorts = false,
    showFieldStrips = false,
    showSegments = false,
    activeFieldId = null,
    className = "",
  } = options;

  const totalRot = normalizeRotation(rotation);
  const uid = `tc-${++uidCounter}`;
  const singleEdgeRoads = tile.roads.filter((r) => r.edges.length === 1);
  const isJunction = singleEdgeRoads.length >= 2;

  // --- Слой 1: дороги (под городами, чтобы аккуратно входили в стены) ---
  const roadPaths = [];
  const roadLabels = [];
  const gates = [];

  for (const road of tile.roads) {
    if (road.edges.length === 2) {
      const [e1, e2] = road.edges;
      const p1 = EDGE_MID[e1];
      const p2 = EDGE_MID[e2];
      const opposite = (DIR_INDEX[e1] + 2) % 4 === DIR_INDEX[e2];
      const d = opposite
        ? `M ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]}`
        : `M ${p1[0]} ${p1[1]} Q 50 50 ${p2[0]} ${p2[1]}`;
      roadPaths.push(d);

      const mid = opposite
        ? [50, 50]
        : [0.25 * p1[0] + 25 + 0.25 * p2[0], 0.25 * p1[1] + 25 + 0.25 * p2[1]];
      roadLabels.push({ id: road.id, pos: rotatePoint(mid, totalRot) });
    } else if (road.edges.length === 1) {
      const edge = road.edges[0];
      const [mx, my] = EDGE_MID[edge];
      const cityGate =
        !tile.monastery &&
        !isJunction &&
        tile.cities.some((c) => c.edges.length === 3 && !c.edges.includes(edge));

      let end = [50, 50];
      if (tile.monastery || cityGate) {
        end = [50 + (mx - 50) * 0.24, 50 + (my - 50) * 0.24];
      }
      if (cityGate) gates.push(edge);

      roadPaths.push(`M ${mx} ${my} L ${end[0]} ${end[1]}`);
      roadLabels.push({
        id: road.id,
        pos: rotatePoint([50 + (mx - 50) * 0.62, 50 + (my - 50) * 0.62], totalRot),
      });
    } else if (road.edges.length > 2) {
      for (const edge of road.edges) {
        const [mx, my] = EDGE_MID[edge];
        roadPaths.push(`M ${mx} ${my} L 50 50`);
      }
      roadLabels.push({ id: road.id, pos: rotatePoint([50, 50], totalRot) });
    }
  }

  const roadsSvg = roadPaths
    .map(
      (d) => `
        <path d="${d}" fill="none" stroke="#5b4d3b" stroke-width="15" stroke-linecap="butt"/>
        <path d="${d}" fill="none" stroke="#ebe1c9" stroke-width="10.2" stroke-linecap="butt"/>
        <path d="${d}" fill="none" stroke="#c8ba98" stroke-width="1.2" stroke-dasharray="3.5 3.5" stroke-linecap="round"/>
      `
    )
    .join("");

  // --- Слой 2: города ---
  const cityShapesSvg = [];
  const cityOverlaysSvg = [];

  for (const city of tile.cities) {
    const shape = getCityShape(city.edges);
    const shapeRotDeg = shape.rot * 90;
    const finalCityRot = normalizeRotation(shape.rot + totalRot);

    cityShapesSvg.push(`
      <g transform="rotate(${shapeRotDeg} 50 50)">
        <path d="${shape.path}" fill="url(#${uid}-city)"/>
        ${
          shape.wallPath
            ? `<path d="${shape.wallPath}" fill="none" stroke="#4d3722" stroke-width="5.2" stroke-linecap="round"/>
               <path d="${shape.wallPath}" fill="none" stroke="#9e7f56" stroke-width="1.8" stroke-linecap="round"/>`
            : ""
        }
      </g>
    `);

    if (city.shield) {
      cityShapesSvg.push(renderShield(rotatePoint(shape.shieldPos, shape.rot)));
    }
    if (showSegments) {
      const lp = city.shield ? shape.labelPosWithShield : shape.labelPos;
      cityOverlaysSvg.push(renderLabelPill(city.id, rotatePoint(lp, finalCityRot), "#6b4423"));
    }
  }

  // --- Слой 3: цветные полоски полусторон полей ---
  const fieldStripsSvg = [];
  const portBadgesSvg = [];

  tile.fields.forEach((field, idx) => {
    const color = FIELD_COLORS[idx % FIELD_COLORS.length];
    const dimmed = activeFieldId && activeFieldId !== field.id;
    const opacity = dimmed ? "0.2" : "1";

    for (const port of field.ports) {
      if (showFieldStrips) {
        const [x, y, w, h] = PORT_STRIP[port];
        fieldStripsSvg.push(
          `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" fill="${color}" opacity="${dimmed ? "0.14" : "0.95"}"/>`
        );
      }
      if (showPorts) {
        const displayPort = rotatePort(port, totalRot);
        const pos = rotatePoint(PORT_POS[port], totalRot);
        portBadgesSvg.push(
          `<g data-field-id="${escapeXml(field.id)}" opacity="${opacity}">
            ${renderLabelPill(displayPort, pos, color)}
          </g>`
        );
      }
    }
  });

  const roadLabelsSvg = showSegments
    ? roadLabels.map((r) => renderLabelPill(r.id, r.pos, "#57534e")).join("")
    : "";

  const monastery = tile.monastery ? renderMonastery(tile, totalRot, showSegments) : null;
  const gatesSvg = gates.map((dir) => renderGate(dir)).join("");
  const junctionSvg = isJunction ? renderJunctionHub() : "";

  const clsAttr = className ? ` class="${escapeXml(className)}"` : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${clsAttr} role="img" aria-label="Тайл ${escapeXml(tile.id)}">
  <defs>
    <pattern id="${uid}-grass" width="12" height="12" patternUnits="userSpaceOnUse">
      <rect width="12" height="12" fill="#82b053"/>
      <circle cx="2.5" cy="3" r="0.9" fill="#749f46"/>
      <circle cx="8.5" cy="9" r="1.1" fill="#8fbc60"/>
      <path d="M 9 2 L 9.5 4 M 4 8.5 L 3.3 10.5" stroke="#6d9640" stroke-width="0.6" stroke-linecap="round"/>
    </pattern>
    <pattern id="${uid}-city" width="12" height="12" patternUnits="userSpaceOnUse">
      <rect width="12" height="12" fill="#c79759"/>
      <rect x="0.8" y="0.8" width="5" height="4.2" rx="0.5" fill="#bc6b43" opacity="0.7"/>
      <rect x="6.5" y="1.5" width="4.5" height="3.6" rx="0.5" fill="#a85735" opacity="0.65"/>
      <rect x="1.5" y="6.2" width="4.6" height="4.6" rx="0.5" fill="#a97442" opacity="0.65"/>
      <rect x="7" y="6.8" width="4.2" height="3.8" rx="0.5" fill="#bf6e45" opacity="0.7"/>
    </pattern>
  </defs>

  <g transform="rotate(${totalRot * 90} 50 50)">
    <rect x="0" y="0" width="100" height="100" fill="url(#${uid}-grass)"/>
    ${roadsSvg}
    ${cityShapesSvg.join("")}
    ${gatesSvg}
    ${junctionSvg}
    ${fieldStripsSvg.join("")}
    ${monastery?.artwork ?? ""}
  </g>

  ${monastery?.label ?? ""}
  ${cityOverlaysSvg.join("")}
  ${roadLabelsSvg}
  ${portBadgesSvg.join("")}
  <rect x="0.5" y="0.5" width="99" height="99" fill="none" stroke="#475534" stroke-opacity="0.35" stroke-width="1"/>
</svg>`;
}

/**
 * Создаёт DOM-элемент <svg> для прямой вставки в документ.
 */
export function createTileSvg(tile, options = {}) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = renderTileSvgMarkup(tile, options);
  return wrapper.firstElementChild;
}
