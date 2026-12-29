# docs/engine-api.md — Контракт игрового движка (v1.2)

Публичный API движка экспортируется из **`src/engine/index.js`** (чистые ES-модули, без DOM, без `Map`/`Set` в `state`).

## 1. Общие соглашения

- **Система координат поля** (совпадает с экранной SVG-сеткой):
  - `N` (север): `(x, y - 1)`
  - `E` (восток): `(x + 1, y)`
  - `S` (юг): `(x, y + 1)`
  - `W` (запад): `(x - 1, y)`
  - Ключ клетки в `state.board`: строка `"${x},${y}"` (например, `"0,0"`, `"-1,2"`).
- **Поворот тайла (`rotation`):** `0 | 1 | 2 | 3` (по часовой стрелке × 90°). Буквы сдвигаются `N → E → S → W → N`, индексы портов `0`/`1` не меняются (`N0 → E0`, `N1 → E1`).
- **Стыковка портов полей:** `E0 ↔ W1`, `E1 ↔ W0`, `S0 ↔ N1`, `S1 ↔ N0` (см. `AGENTS.md`).
- **Идентификаторы сегментов (`segmentId`):** всегда **неповёрнутые** ID из `data/tiles-base.js` (`"c1"`, `"c2"`, `"r1"`, `"f1"` …), а для монастыря — константа `"monastery"`.
  - `FeatureType`: `"city" | "road" | "field" | "monastery"`.
- **Иммутабельность и сериализация:**
  - `state` содержит только JSON-совместимые объекты, массивы и примитивы (работает `structuredClone(state)` и `JSON.stringify(state)`).
  - Ни одна функция API не мутирует переданный `state`.
- **Двухфазный UX и предпросмотр хода без мутации `state`:**
  - Фронт хранит черновик хода `{ x, y, rotation, meeple }` локально, позволяет менять позицию, поворот или мипла и вызывает `getValidMeepleSpots(state, placement)` для предпросмотра.
  - `applyMove(state, move)` вызывается только один раз после подтверждения полного хода.
- **Инвариант колоды (для базовых 72 тайлов):**
  `Object.keys(state.board).length + state.deck.length + (state.currentTileId ? 1 : 0) === 72`.
  - Старт: 1 копия `D` (`isStart: true`) кладётся на `"0,0"` с `rotation: 0`, первый выкладываемый тайл сразу вытянут в `currentTileId`, в `deck` остаётся `70` тайлов.
  - Если партия закончилась из-за того, что ни один оставшийся тайл нельзя положить, эти тайлы остаются в `deck`, а `currentTileId === null`.
- **Инвариант миплов:** у каждого игрока `meeplesLeft + (число его миплов на board) === 7`.

---

## 2. Формат `state`

```js
/**
 * @typedef {"city" | "road" | "field" | "monastery"} FeatureType
 *
 * @typedef {{
 *   playerId: string,
 *   type: FeatureType,
 *   segmentId: string, // "c1" | "r1" | "f1" | ... | "monastery"
 * }} PlacedMeeple
 *
 * @typedef {{
 *   x: number,
 *   y: number,
 *   tileId: string,
 *   rotation: 0 | 1 | 2 | 3,
 *   meeple: PlacedMeeple | null,
 * }} PlacedTile
 *
 * @typedef {{
 *   id: string,
 *   name: string,
 *   color: string,
 *   score: number,      // во время игры: только закрытые объекты; при phase="finished": уже с финальным подсчётом
 *   meeplesLeft: number // старт: 7
 * }} PlayerState
 *
 * @typedef {{
 *   completed: number,
 *   roads: number,
 *   cities: number,
 *   monasteries: number,
 *   fields: number,
 * }} FinalScoreBreakdown
 *
 * @typedef {(
 *   | { type: "tile_returned_to_deck", tileId: string }
 *   | { type: "tile_placed", playerId: string, tileId: string, x: number, y: number, rotation: 0|1|2|3 }
 *   | { type: "meeple_placed", playerId: string, x: number, y: number, featureType: FeatureType, segmentId: string }
 *   | {
 *       type: "feature_scored",
 *       featureType: FeatureType,
 *       points: number,
 *       playerIds: string[],
 *       segments: Array<{ x: number, y: number, segmentId: string }>, // для monastery: segmentId = "monastery"
 *       returnedMeeples: Array<{ x: number, y: number, playerId: string, featureType: FeatureType, segmentId: string }>,
 *     }
 *   | { type: "game_finished" }
 * )} GameEvent
 *
 * @typedef {{
 *   version: 1,
 *   phase: "playing" | "finished",
 *   turnNumber: number,               // начинается с 1
 *   players: PlayerState[],           // 2–5 игроков
 *   currentPlayerIndex: number,
 *   board: Record<string, PlacedTile>, // ключ: "x,y"
 *   deck: string[],                   // верх колоды — последний элемент (добор через pop())
 *   currentTileId: string | null,     // null при phase === "finished"
 *   rngState?: number | null,         // опционально: состояние ГСЧ для воспроизводимости с seed при возврате тайлов
 *   finalBreakdown: Record<string, FinalScoreBreakdown> | null, // заполняется при завершении игры
 *   winnerIds: string[],              // [] при phase === "playing"; при "finished" — id всех игроков с макс. score (length > 1 = ничья)
 *   lastMove: {
 *     playerId: string,
 *     tileId: string,
 *     x: number,
 *     y: number,
 *     rotation: 0 | 1 | 2 | 3,
 *     meeple: { type: FeatureType, segmentId: string } | null,
 *   } | null,
 *   lastEvents: GameEvent[],          // события последнего хода (для попапов и лога в UI)
 * }} GameState
 */
```

---

## 3. Коды ошибок и публичные функции (`src/engine/index.js`)

### `EngineError` и `ERROR_CODES`
Из `src/engine/index.js` экспортируются `EngineError` (подкласс `Error` с полем `code` и опциональным `details`) и объект `ERROR_CODES`:
- `GAME_FINISHED` — ход или запрос при `phase !== "playing"`
- `INVALID_PLAYERS` — не 2–5 игроков, пустое имя, дубль `id` или `color`
- `INVALID_TILE` — неизвестный `tileId` или не совпадает с `state.currentTileId`
- `INVALID_ROTATION` — `rotation` не из `0 | 1 | 2 | 3`
- `CELL_OCCUPIED` — клетка `(x, y)` уже занята
- `NO_ADJACENT_TILE` — клетка не касается ни одного тайла по стороне
- `EDGE_MISMATCH` — типы сторон не совпадают с соседями (`details: { directions }`)
- `NO_MEEPLES_LEFT` — попытка поставить мипла при `meeplesLeft === 0`
- `INVALID_MEEPLE_SEGMENT` — сегмент `(type, segmentId)` отсутствует на тайле
- `FEATURE_OCCUPIED` — объединённый объект после стыковки уже содержит мипла

`createGame`, `getValidMeepleSpots` и `applyMove` бросают именно `EngineError` с соответствующим кодом (вместо голого `Error`).

### Утилиты координат
```js
coordKey(x, y)      // => `${x},${y}`
parseCoordKey(key)  // => { x: number, y: number }
```

### `createGame(options?) => GameState`
Создаёт начальное состояние партии. В MVP движок всегда использует `BASE_TILES` из `../../data/tiles-base.js`.
- `options.players`: от **2 до 5** игроков (по умолчанию 2):
  - `{ id: "p1", name: "Игрок 1", color: "#2563eb" }`
  - `{ id: "p2", name: "Игрок 2", color: "#dc2626" }`
  - У каждого игрока должны быть непустое имя, уникальные непустые `id` и `color` (сравнение цвета без учёта регистра). При нарушении — `EngineError("INVALID_PLAYERS")`.
  - Если `id` или `color` не переданы, назначаются `"p1".."p5"` и палитра `["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea"]`.
- `options.seed`: `number | string` (опционально) для детерминированного перемешивания колоды (рекомендуется сохранять состояние ГСЧ в `state.rngState`, чтобы повторное перемешивание после возврата невыкладываемых тайлов также оставалось воспроизводимым).
- `options.shuffleFn`: `(items: string[]) => string[]` (приоритетнее `seed`; возвращает новый перемешанный массив).
- Поведение: находит 1 тайл с `isStart: true` (`"D"`), ставит его на `"0,0"` (`rotation: 0`), остальные копии перемешивает в `deck`, достаёт первый выкладываемый тайл в `currentTileId` (невыкладываемые проверяет по одному разу через буфер `skipped`, возвращает обратно в `deck` и перемешивает; если ни один не подошёл — `currentTileId = null`).

### `getValidPlacements(state, tileId = state.currentTileId) => Placement[]`
Возвращает все допустимые позиции и повороты для `tileId`:
```js
// [{ x: 0, y: -1, rotation: 0 }, ...]
// Отсортировано по y, затем x, затем rotation.
// При phase === "finished" или tileId === null возвращает [].
```
Клетка допустима, если она свободна, касается минимум 1 занятой клетки по стороне (`N`/`E`/`S`/`W`) и типы всех смежных сторон (`"C"`, `"R"`, `"F"`) совпадают.

### `getValidMeepleSpots(state, placement) => MeepleSpot[]`
- `placement`: `{ x, y, rotation, tileId? }` (`tileId` по умолчанию `state.currentTileId`).
- Если партия завершена, клетка или поворот недопустимы — бросает `EngineError`.
- Если у текущего игрока `meeplesLeft === 0` — возвращает `[]`.
- Иначе мысленно ставит тайл, пересчитывает Union-Find (DSU) и возвращает все сегменты этого тайла, чей объединённый объект не содержит ни одного мипла:
```js
// [{ type: "city", segmentId: "c1" }, { type: "road", segmentId: "r1" }, { type: "monastery", segmentId: "monastery" }, { type: "field", segmentId: "f1" }]
// Порядок: city -> road -> monastery -> field, внутри по segmentId.
```

### `applyMove(state, move) => GameState`
Атомарно применяет полный ход (тайл + опциональный мипл) и возвращает **новое** состояние.
- `move`: `{ x, y, rotation, meeple?: { type: FeatureType, segmentId: string } | null }` (`null` или отсутствие — без мипла).
- Проверки: если `state.phase !== "playing"`, размещение невалидно или выбранный мипл недопустим — бросает `EngineError`.
- Порядок шагов внутри `applyMove`:
  1. Поставить тайл в копию `board` (`lastMove`, событие `tile_placed`).
  2. Если `move.meeple` задан — записать мипла на тайл, уменьшить `meeplesLeft` на `1` (событие `meeple_placed`).
  3. Проверить и закрыть все завершённые объекты (дороги, города, монастыри — включая 8 соседей вокруг нового тайла): начислить полные очки каждому лидеру по большинству миплов, вернуть **все** миплы закрытого объекта владельцам (`meeplesLeft += 1`), добавить событие `feature_scored` со списком конкретных сегментов `segments`.
  4. Увеличить `turnNumber` на `1`, переключить `currentPlayerIndex = (currentPlayerIndex + 1) % players.length`.
  5. Добор следующего тайла (с временным буфером `skipped`, чтобы проверить каждый оставшийся тайл не более одного раза): доставать тайл через `deck.pop()`. Если `getValidPlacements(nextState, drawn).length === 0`, положить его в `skipped` и добавить событие `tile_returned_to_deck`. Как только найдётся выкладываемый тайл — вернуть `skipped` обратно в `deck`, перемешать и записать найденный тайл в `currentTileId`. Если проверена вся колода и ни один тайл не подошёл — вернуть `skipped` в `deck` и установить `currentTileId = null`.
  6. Если `currentTileId === null` (колода закончилась или все оставшиеся тайлы невыкладываемые): `phase = "finished"`, выполнить финальный подсчёт (незакрытые дороги, города, монастыри, поля с дедупликацией уникальных закрытых городов), прибавить к `players[i].score`, заполнить `finalBreakdown`, записать в `winnerIds` всех игроков с максимальным `score` (`length > 1` означает ничью без тай-брейкера), (**миплы на финале с доски не снимать**, чтобы их было видно), добавить событие `game_finished`.

### `getScores(state) => ScoreReport`
Возвращает текущие подтверждённые очки и срез незавершённых объектов (для таблицы счёта и подсказок в UI без дублирования правил):
```js
{
  isFinal: false, // true при phase === "finished"
  byPlayer: {
    p1: {
      confirmed: 8, // всегда равно players[i].score
      pending: { roads: 2, cities: 3, monasteries: 4, fields: 6 }, // все 0 при isFinal === true
      total: 23     // confirmed + sum(pending); при isFinal === true равно confirmed
    },
    p2: { confirmed: 4, pending: { roads: 1, cities: 0, monasteries: 0, fields: 3 }, total: 8 }
  }
}
```
- `pending` — **точное количество очков, которое игрок получил бы, если бы партия закончилась прямо сейчас** (по тем же правилам, что и финальный подсчёт: незакрытые дороги/города/монастыри и поля с учётом только уже завершённых уникальных городов). Это срез текущего состояния, а не прогноз будущих очков.
- При `isFinal === true` детализация финального подсчёта хранится в `state.finalBreakdown` (не обнуляется), а `pending` возвращает нули, чтобы не было двойного счёта.

---

## 4. Рекомендуемая раскладка файлов в `src/engine/`

- `src/engine/index.js` — реэкспорт публичного API (`coordKey`, `parseCoordKey`, `ERROR_CODES`, `EngineError`, `createGame`, `getValidPlacements`, `getValidMeepleSpots`, `applyMove`, `getScores`).
- `src/engine/geometry.js` — поворот сторон и портов, соседи, проверка стыковки.
- `src/engine/dsu.js` — компактный Union-Find (DSU) и сборка компонент дорог, городов и полей по `(coordKey, segmentId)`.
- `src/engine/scoring.js` — закрытие объектов, большинство миплов, финальный подсчёт и `getScores`.
- `src/engine/deck.js` — разворачивание `BASE_TILES` в колоду и детерминированное перемешивание (`seed` / `rngState` / `shuffleFn`).

*(Для UI на время разработки подключён `src/ui/mock-engine.js` с тем же API v1.2; после PR с `src/engine/` в `game.html` меняется одна строка импорта.)*
