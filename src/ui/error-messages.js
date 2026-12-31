const API_ERROR_MESSAGES = {
  UNAUTHORIZED: 'Нужна авторизация. Проверьте ссылку или войдите снова.',
  RANKED_ACCOUNT_REQUIRED: 'Для рейтинговой партии нужно привязать место к своему аккаунту.',
  LOGIN_REQUIRED: 'Войдите в свой аккаунт, чтобы продолжить.',
  FORBIDDEN: 'Недостаточно прав для этого действия.',
  ADMIN_REQUIRED: 'Доступно только администратору.',
  ORIGIN_DENIED: 'Запрос отклонён: откройте игру с её основного адреса.',
  NOT_FOUND: 'Не найдено.',
  ROOM_NOT_FOUND: 'Комната не найдена или ссылка недействительна.',
  NOT_YOUR_ROOM: 'Вы не участник этой комнаты.',
  NOT_YOUR_TURN: 'Сейчас ход другого игрока.',
  GAME_FINISHED: 'Партия уже завершена.',
  MATCH_FINISHED: 'Партия уже завершена.',
  MATCH_NOT_FINISHED: 'Реванш доступен только после завершения партии.',
  MATCH_STARTED: 'Партия уже началась.',
  WAITING_FOR_PLAYERS: 'Ожидаем остальных игроков.',
  READY_DISABLED: 'В этой комнате подтверждение готовности отключено.',
  LOBBY_EXPIRED: 'Срок ожидания комнаты истёк.',
  ROOM_FULL: 'В комнате уже нет свободных мест.',
  ALREADY_JOINED: 'Вы уже участвуете в этой комнате.',
  SEAT_ALREADY_CLAIMED: 'Это место уже занято другим игроком.',
  ACCOUNT_SEAT_CONFLICT: 'Ваш аккаунт уже занял другое место в этой комнате.',
  REMATCH_UNAVAILABLE: 'Реванш для этой комнаты сейчас недоступен.',
  REMATCH_CONSENT_REQUIRED: 'Для новой партии нужно согласие всех участников.',
  REMATCH_STALE: 'Приглашение уже изменилось. Обновите результаты.',
  REMATCH_COOLDOWN: 'Подождите несколько секунд перед новым приглашением.',
  REMATCH_NOT_PROPOSER: 'Отменить предложение может его автор.',
  INVALID_REVISION: 'Состояние партии обновилось. Подождите пару секунд и повторите.',
  INVALID_COMMAND: 'Команда не принята сервером.',
  INVALID_ROOM: 'Некорректная ссылка на комнату.',
  INVALID_ROOM_OPTION: 'Проверьте настройки комнаты.',
  INVALID_NAME: 'Введите корректный ник (до 45 символов).',
  INVALID_PLAYERS: 'Нужно 2–5 игроков с непустыми именами и разными цветами.',
  INVALID_COLOR: 'У игроков должны быть разные корректные цвета.',
  INVALID_TIMER: 'Выберите поддерживаемое время на ход.',
  INVALID_EMAIL: 'Введите корректный адрес электронной почты.',
  INVALID_LINK: 'Ссылка недействительна или срок её действия истёк.',
  INVALID_CHAT: 'Сообщение пустое или слишком длинное (до 300 символов).',
  INVALID_CHAT_CURSOR: 'Чат обновился, попробуйте отправить сообщение ещё раз.',
  CHAT_DISABLED: 'В этой комнате чат отключён.',
  CHAT_CAPACITY: 'В чате временно слишком много сообщений. Попробуйте позже.',
  PENALTY_REQUIRES_TIMER: 'Штраф за время и AFK работают только с лимитом на ход.',
  CHOOSE_ONE_SANCTION: 'Выберите что-то одно: штраф очками или поражение за AFK.',
  RATE_LIMIT: 'Слишком много запросов. Подождите немного и попробуйте снова.',
  SERVER_BUSY: 'Сервер сейчас занят. Попробуйте через пару секунд.',
  SERVER_ERROR: 'Ошибка сервера. Попробуйте ещё раз позже.',
  CREATION_PAUSED: 'Создание новых комнат временно приостановлено.',
  ROOM_CAPACITY: 'Достигнут лимит активных комнат. Попробуйте позже.',
  STORAGE_CAPACITY: 'Недостаточно места для сохранения новых комнат.',
  ACCOUNT_CAPACITY: 'Временно достигнут лимит аккаунтов.',
  ACCOUNTS_DISABLED: 'Вход через аккаунты сейчас отключён.',
  EMAIL_DISABLED: 'Вход по почте сейчас отключён.',
  TELEGRAM_DISABLED: 'Вход через Telegram сейчас отключён.',
  MAIL_UNAVAILABLE: 'Не удалось отправить письмо. Попробуйте позже.',
  TELEGRAM_UNAVAILABLE: 'Сервис входа Telegram временно недоступен.',
  INVALID_TELEGRAM_STATE: 'Сессия входа через Telegram устарела. Начните вход заново.',
  REAUTH_REQUIRED: 'Для этого действия нужно заново войти в аккаунт.',
  LINK_SESSION_REQUIRED: 'Откройте ссылку из письма в том же браузере, где вы вошли.',
  EMAIL_ALREADY_LINKED: 'Эта почта уже привязана к другому аккаунту.',
  TELEGRAM_ALREADY_LINKED: 'Этот Telegram уже привязан к другому аккаунту.',
  IDENTITY_ALREADY_LINKED: 'Этот способ входа уже привязан к другому аккаунту.',
  TOO_LARGE: 'Запрос слишком большой.',
  AFK_FORFEIT: 'Партия завершена из-за длительного бездействия.',
};

export function formatApiError(err, fallback = 'Не удалось выполнить действие.') {
  const code = typeof err === 'string' ? err : err?.message;
  if (!code) return fallback;
  if (API_ERROR_MESSAGES[code]) return API_ERROR_MESSAGES[code];
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return 'Сервер не ответил вовремя. Проверьте соединение.';
  }
  if (err?.name === 'TypeError' && /fetch/i.test(code)) {
    return 'Нет связи с сервером. Проверьте интернет.';
  }
  if (/^HTTP_4\d\d$/.test(code)) return 'Запрос отклонён сервером (' + code.slice(5) + ').';
  if (/^HTTP_5\d\d$/.test(code)) return 'Ошибка сервера (' + code.slice(5) + '). Попробуйте позже.';
  return fallback;
}
