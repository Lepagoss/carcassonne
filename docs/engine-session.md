# Аналитика и управление партией · 1.4–1.5

Модуль src/engine/index.js сохраняет API локальной игры. Для управления партией в одном процессе используйте один экземпляр openGame на партию.

```js
import { createSession, openGame, replayGame, getPlayerFeatures,
  getRemainingTiles, getMeepleRestrictions } from "./src/engine/index.js";

const game = openGame(createSession({ seed: "5" })); // фиксированный пример для теста
const view = game.snapshot();
const move = { x: 0, y: -1, rotation: 2, meeple: { type: "city", segmentId: "c1" } };
const restrictions = getMeepleRestrictions(view, move);
const command = { type: "move", id: "first", revision: view.revision, move };
const { snapshot, duplicate } = game.submit("p1", command);
const features = getPlayerFeatures(snapshot, "p1");
const remaining = getRemainingTiles(snapshot);
const stats = game.stats("p1"); // byType.cities === 4
const saved = game.save();
const restored = openGame(replayGame(saved));
const history = restored.history();
const before = openGame(replayGame(saved, 0)).snapshot();
```

## Границы доверия

- Передавайте actorId первым аргументом submit из проверенной сервером сессии. Сервер определяет партию и игрока. Команда клиента не назначает игрока. Аутентификация и сетевой транспорт здесь не реализованы.
- Раздавайте клиентам snapshot(), history() и stats(id). Снимок содержит текущий тайл, счёт, доску и количества оставшихся копий без текущего тайла. Порядок добора, возвращённые тайлы и исходная колода скрыты. Не отправляйте session или save() клиенту. Не используйте известный игрокам seed в соревновательной игре.
- Для локального previewMove требуется полное состояние. На публичном снимке доступны осмотр, допустимые позиции и миплы. Онлайн-предпросмотр нужно считать на сервере.
- save() возвращает приватную JSON-строку. Запись в постоянное хранилище выполняет вызывающий код. replayGame(saved, n) заново применяет первые n ходов, по умолчанию все. Загружайте только свои сохранения. Формат 1 хранит начальную колоду, игроков и команды, без готового счёта.

## Команды

revision начинается с 0 и растёт на 1 после принятого хода. id — непустая строка до 128 символов, уникальная в рамках игрока и партии. При повторе отправляйте тот же id, ход и исходную revision. Результат содержит duplicate=true и актуальный снимок. Повторно события не публикуйте.

CommandError.code принимает INVALID_COMMAND, COMMAND_CONFLICT, STALE_REVISION, NOT_YOUR_TURN, INVALID_SAVE или INVALID_REVISION. Ошибки правил по-прежнему возвращает EngineError. При STALE_REVISION запросите свежий снимок. Повтор с изменённым ходом требует нового id.

Синхронный submit сериализует вызовы на одном экземпляре. При нескольких процессах потребуется атомарная проверка версии при записи в БД. Подтверждайте ход клиентам только после успешной записи.

## Аналитика

- getPlayerFeatures(view, id) перечисляет объекты с миплами игрока, включая объекты, где он потерял большинство. points — стоимость объекта, controls — входит ли игрок в число лидеров.
- getMeepleRestrictions(view, move) возвращает только недоступные сегменты. При пустом запасе NO_MEEPLES_LEFT имеет приоритет над FEATURE_OCCUPIED.
- getRemainingTiles(view) возвращает количества A–X, включая нули.
- getPlayerStats(session, id) и game.stats(id) дают число ходов, размещений, возвратов, запас, подтверждённые очки по категориям byType и confirmed, pending, total из getScores.
- Для работы с неизменяемыми данными доступны submitCommand(session, actorId, command), getPublicState(session), getGameHistory(session), saveGame(session). Храните возвращённое submitCommand состояние. Не применяйте две команды независимо к одной старой копии.
