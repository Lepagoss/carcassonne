import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes, randomInt, createHash } from "node:crypto";
import { WebSocketServer } from "ws";
import pg from "pg";
import { createSession, submitCommand, saveGame, replayGame, getPublicState,
  CommandError, EngineError } from "../src/engine/index.js";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
db.on("error", err => console.error("Database", err.code));
await db.query(`CREATE TABLE IF NOT EXISTS rooms (
  code text PRIMARY KEY, seats jsonb NOT NULL, game text,
  version integer NOT NULL DEFAULT 0, updated timestamptz NOT NULL DEFAULT now()
)`);
const http = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const file = path === "/" ? "/game.html" : path;
  if (file === "/favicon.ico") return res.writeHead(204).end();
  if (file === "/health") return res.end("ok");
  if (!/^\/(game\.html|index\.html|(?:data|src\/(?:engine|ui))\/[\w-]+\.js)$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(".." + file, import.meta.url));
    res.setHeader("Content-Type", (file.endsWith(".js") ? "text/javascript" : "text/html") + "; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(file === "/game.html" ? data.toString().replace("<html ", "<html data-online ") : data);
  } catch { res.writeHead(404).end(); }
});

const sockets = new WebSocketServer({ server: http, path: "/room", maxPayload: 4096,
  verifyClient: ({ origin, req }) => origin === (process.env.ORIGIN || "http://" + req.headers.host) });
const rooms = new Map();
const queues = new Map();
const digest = value => createHash("sha256").update(value).digest("hex");
function check(ok, code) { if (!ok) throw new CommandError(code); }
function send(socket, message) {
  if (socket.readyState === 1) socket.send(JSON.stringify(message));
}

async function load(code) {
  if (rooms.has(code)) return rooms.get(code);
  const { rows: [row] } = await db.query("SELECT * FROM rooms WHERE code=$1", [code]);
  check(row, "NO_ROOM");
  const room = { code, version: row.version, seats: row.seats, game: row.game && replayGame(row.game) };
  rooms.set(code, room);
  return room;
}

async function commit(room, seats, game) {
  const result = await db.query(
    "UPDATE rooms SET seats=$1,game=$2,version=version+1,updated=now() WHERE code=$3 AND version=$4",
    [JSON.stringify(seats), game && saveGame(game), room.code, room.version]);
  if (!result.rowCount) {
    rooms.delete(room.code);
    throw new CommandError("RELOAD");
  }
  Object.assign(room, { seats, game, version: room.version + 1 });
}

function sync(room, only) {
  const peers = [...sockets.clients].filter(s => s.code === room.code && s.readyState === 1);
  const players = room.seats.map(({ id, name }) => ({ id, name, online: peers.some(s => s.actor === id) }));
  const state = room.game && getPublicState(room.game);
  for (const peer of only ? [only] : peers) {
    send(peer, { type: "sync", code: room.code, actor: peer.actor, players, state });
  }
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

async function handle(s, msg, code) {
  if (!s.actor) {
    check(["create","join","resume"].includes(msg.type), "LOGIN");
    let room, actor;
    if (msg.type === "resume") {
      room = await load(code);
      check(typeof msg.token === "string", "BAD_TOKEN");
      actor = room.seats.find(p => p.hash === digest(msg.token))?.id;
      check(actor, "BAD_TOKEN");
    } else {
      const name = typeof msg.name === "string" && msg.name.trim();
      check(name && name.length <= 24, "BAD_NAME");
      const token = randomBytes(32).toString("hex");
      if (msg.type === "create") {
        actor = "p1";
        const seats = [{ id: actor, name, hash: digest(token) }];
        await db.query("INSERT INTO rooms(code,seats) VALUES($1,$2)", [code, JSON.stringify(seats)]);
        room = { code, seats, game: null, version: 0 };
        rooms.set(code, room);
      } else {
        room = await load(code);
        check(!room.game && room.seats.length < 5, "CLOSED");
        check(!room.seats.some(p => p.name === name), "NAME_TAKEN");
        actor = "p" + (room.seats.length + 1);
        await commit(room, [...room.seats, { id: actor, name, hash: digest(token) }], null);
      }
      send(s, { type: "ticket", code, token });
    }
    s.code = code;
    s.actor = actor;
    sync(room);
    return;
  }
  const room = await load(code);
  if (msg.type === "start") {
    check(s.actor === "p1" && !room.game && room.seats.length >= 2, "CANNOT_START");
    const players = room.seats.map(({id,name}) => ({id,name}));
    await commit(room, room.seats, createSession({ players, shuffleFn: shuffle }));
  } else {
    check(room.game && msg.type === "move", "INVALID_COMMAND");
    const next = submitCommand(room.game, s.actor, msg);
    if (next === room.game) return sync(room, s);
    await commit(room, room.seats, next);
  }
  sync(room);
}

// Serialize writes per room, including membership changes and database awaits.
sockets.on("connection", s => {
  let busy = false;
  s.alive = true;
  s.on("pong", () => { s.alive = true; });
  s.on("message", raw => {
    if (busy) return send(s, {type:"error", code:"BUSY"});
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return s.close(1007); }
    if (!msg || typeof msg !== "object") return s.close(1007);
    const code = s.code || (msg?.type === "create" ? randomBytes(5).toString("hex").toUpperCase() : msg?.code);
    if (typeof code !== "string" || !/^[0-9A-F]{10}$/.test(code)) return send(s,{type:"error",code:"BAD_CODE"});
    busy = true;
    const task = (queues.get(code) || Promise.resolve()).then(() => handle(s, msg, code))
      .catch(err => {
        const known = err instanceof CommandError || err instanceof EngineError;
        if (!known) console.error("Room error",err.code);
        send(s, { type:"error", code:known ? err.code : "SERVER" });
        if (s.actor && rooms.has(code)) sync(rooms.get(code), s);
      }).finally(() => {
        busy = false;
        if (queues.get(code) === task) queues.delete(code);
      });
    queues.set(code, task);
  });
  s.on("error", () => s.terminate());
  s.on("close", () => { if (rooms.has(s.code)) sync(rooms.get(s.code)); });
});
setInterval(() => {
  const active = new Set();
  for (const s of sockets.clients) {
    if (!s.alive) { s.terminate(); continue; }
    active.add(s.code);
    s.alive = false;
    s.ping();
  }
  for (const code of rooms.keys()) if (!active.has(code) && !queues.has(code)) rooms.delete(code);
}, 30000).unref();
http.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1", () => console.log("Ready"));
