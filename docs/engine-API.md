## Дополнение / правки к контракту (v1.1)

### 1. Предпросмотр хода (в раздел 1 «Общие соглашения»)
- **Двухфазный UX без мутации `state`:** фронт хранит черновик хода `{ x, y, rotation, meeple }` локально, позволяет менять позицию/поворот/мипла и вызывает `getValidMeepleSpots(state, placement)` для предпросмотра. `applyMove(state, move)` вызывается только после подтверждения полного хода.

### 2. Победители и ничья (в `GameState`, раздел 2)
```js
winnerIds: string[], // [] при phase === "playing"; при "finished" — id всех игроков с макс. score (length > 1 = ничья)
```

### 3. Конкретные сегменты в `feature_scored` (в `GameEvent`, раздел 2)
Заменить поле `tiles: string[]` на `segments`:
```js
{
  type: "feature_scored",
  featureType: FeatureType,
  points: number,
  playerIds: string[],
  segments: Array<{ x: number, y: number, segmentId: string }>, // для monastery: segmentId = "monastery"
  returnedMeeples: Array<{ x: number, y: number, playerId: string, featureType: FeatureType, segmentId: string }>,
}
```

### 4. Игроки и удаление `tileDefs` (в `createGame`, раздел 3)
- Удалить параметр `options.tileDefs` — в MVP движок всегда использует `BASE_TILES` из `../../data/tiles-base.js`.
- `options.players`: от **2 до 5** игроков (по умолчанию 2).
  - У каждого игрока должны быть уникальные непустые `id` и `color` (сравнение цвета без учёта регистра). При нарушении — `EngineError("INVALID_PLAYERS")`.
  - Если `id` или `color` не переданы, назначаются значения по умолчанию: `"p1".."p5"` и палитра `["#2563eb", "#dc2626", "#16a34a", "#d97706", "#9333ea"]`.

### 5. Коды ошибок (новый подраздел в разделе 3)
Из `src/engine/index.js` дополнительно экспортируются `EngineError` (подкласс `Error` с полем `code` и опциональным `details`) и объект `ERROR_CODES`:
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

`getValidMeepleSpots` и `applyMove` бросают именно `EngineError` с соответствующим кодом (вместо голого `Error`).

### 6. Уточнение `pending` (в `getScores`, раздел 3)
- `pending` — **точное количество очков, которое игрок получил бы, если бы партия закончилась прямо сейчас** (по тем же правилам, что и финальный подсчёт: незакрытые дороги/города/монастыри и поля с учётом только уже завершённых уникальных городов). Это срез текущего состояния, а не прогноз будущих очков.