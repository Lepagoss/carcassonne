const errors = {
  NO_ROOM: "Комната не найдена", BAD_CODE: "Нужен код из 10 символов",
  BAD_NAME: "Введите имя", NAME_TAKEN: "Это имя уже занято",
  CLOSED: "Партия началась или нет мест", BAD_TOKEN: "Не удалось восстановить место",
  CANNOT_START: "Нужно хотя бы два игрока", NOT_YOUR_TURN: "Сейчас ход другого игрока",
  STALE_REVISION: "Состояние партии обновилось", SERVER: "Ошибка сохранения. Повторите попытку.",
};

export function onlineControls({ update, notify }) {
  const local = { canMove: () => true, active: () => false };
  if (!document.documentElement.hasAttribute("data-online")) return local;
  const byId = id => document.getElementById(id);
  const panel = byId("network");
  const status = byId("roomStatus");
  const codeInput = byId("roomCode");
  const start = byId("roomStart");
  const name = byId("roomName");
  const query = new URL(location.href);
  let code = query.searchParams.get("room") || "";
  let socket, actor, state, pending, retry, connected = false;
  const key = () => "tiles.room." + code;
  const canMove = () => !actor || (connected && !pending && state?.phase === "playing" &&
    state.players[state.currentPlayerIndex].id === actor);
  panel.hidden = false;
  codeInput.value = code;
  const last = localStorage.getItem("tiles.lastRoom");
  if (!code && last && localStorage.getItem("tiles.room." + last)) {
    byId("roomResume").hidden = false;
    byId("roomResume").onclick = () => { code = last; connect("resume"); };
  }
  const leave = () => location.assign(location.pathname);
  byId("roomLeave").onclick = leave;
  byId("roomExit").onclick = leave;
  byId("roomCopy").onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); status.textContent = "Ссылка скопирована"; }
    catch { status.textContent = "Скопируйте адрес страницы из браузера"; }
  };

  function send(message) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  function showPlayers(players) {
    byId("roomPlayers").textContent = players.map(p =>
      (p.online ? "● " : "○ ") + p.name + (p.id === actor ? " (вы)" : "")).join("  ·  ");
    start.hidden = actor !== "p1";
    start.disabled = players.length < 2;
  }

  function connect(type) {
    clearTimeout(retry);
    const old = socket;
    socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/room");
    old?.close();
    const current = socket;
    status.textContent = "Подключение…";
    byId("roomForm").disabled = true;
    current.onopen = () => {
      if (socket !== current) return;
      send(type === "resume" ? { type, code, token: localStorage.getItem(key()) } :
        { type, code, name: name.value.trim() });
    };
    current.onmessage = event => {
      if (socket !== current) return;
      const msg = JSON.parse(event.data);
      if (msg.type === "ticket") {
        code = msg.code;
        localStorage.setItem(key(), msg.token);
        localStorage.setItem("tiles.lastRoom", code);
        query.searchParams.set("room", code);
        history.replaceState(null, "", query);
        return;
      }
      if (msg.type === "error") {
        const text = errors[msg.code] || msg.code;
        status.textContent = text;
        pending = null;
        if (!actor || msg.code === "BAD_TOKEN" || msg.code === "NO_ROOM") {
          socket = null;
          current.close();
          byId("roomForm").disabled = false;
          if (msg.code === "BAD_TOKEN" || msg.code === "NO_ROOM") localStorage.removeItem(key());
        } else {
          notify(text);
          if (state) update(state, false);
        }
        if (msg.code === "RELOAD") current.close();
        return;
      }
      const changed = msg.state && msg.state.revision !== state?.revision;
      const reconnect = !connected;
      const wasPending = Boolean(pending);
      actor = msg.actor;
      state = msg.state;
      connected = true;
      status.textContent = "Комната " + code;
      byId("roomForm").hidden = true;
      byId("roomLobby").hidden = false;
      byId("setupModal").classList.add("networked");
      showPlayers(msg.players);
      if (!state) return;
      byId("roomBar").hidden = false;
      byId("roomIdentity").textContent = code + " · " + msg.players.find(p => p.id === actor).name;
      if (pending && state.revision > pending.revision) pending = null;
      if (reconnect && pending) send(pending);
      if (changed || reconnect || (wasPending && !pending)) update(state, changed);
    };
    current.onclose = () => {
      if (socket !== current) return;
      connected = false;
      status.textContent = "Нет связи";
      byId("roomForm").disabled = false;
      if (state) {
        byId("roomIdentity").textContent = "Восстанавливаем связь…";
        update(state, false);
      }
      if (code && localStorage.getItem(key())) retry = setTimeout(() => connect("resume"), 1400);
    };
  }
  byId("roomCreate").onclick = () => { code = ""; connect("create"); };
  byId("roomJoin").onclick = () => {
    code = codeInput.value.trim().toUpperCase();
    connect(localStorage.getItem(key()) ? "resume" : "join");
  };
  start.onclick = () => send({ type: "start" });
  if (code) {
    panel.open = true;
    if (localStorage.getItem(key())) connect("resume");
  }
  return {
    active: () => Boolean(actor), canMove,
    submit(move) {
      if (!canMove()) return;
      const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
      pending = { type: "move", id, revision: state.revision, move };
      send(pending);
    },
  };
}
