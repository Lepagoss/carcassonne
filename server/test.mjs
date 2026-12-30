import WebSocket from "ws";
import assert from "node:assert/strict";
import { getValidPlacements } from "../src/engine/index.js";

const origin = process.env.TEST_ORIGIN ?? "http://127.0.0.1:3000";
const url = origin.replace(/^http/, "ws") + "/room";
const count = Number(process.env.ROOMS || 1);
const clients = [];
const timings = [];

async function connect() {
  const ws = new WebSocket(url, {origin});
  clients.push(ws);
  const backlog = [];
  ws.on("message", raw => backlog.push(JSON.parse(raw.toString())));
  await new Promise((resolve,reject) => { ws.once("open",resolve); ws.once("error",reject); });
  return {
    send: msg => ws.send(JSON.stringify(msg)),
    async next(type, predicate = () => true) {
      const deadline = Date.now()+10000;
      while (Date.now()<deadline) {
        while (backlog.length) {
          const message = backlog.shift();
          if (message.type === "error" && type !== "error") throw Error(message.code);
          if (message.type === type && predicate(message)) return message;
        }
        await new Promise(resolve => setTimeout(resolve, 2));
      }
      throw Error("Timeout " + type);
    },
  };
}

async function play(index) {
  const a = await connect(), b = await connect();
  a.send({type:"create", name:"A"});
  const ticket = await a.next("ticket");
  const {code} = ticket;
  b.send({type:"join",code,name:"B"});
  await b.next("ticket");
  await a.next("sync", m=>m.players.length===2);
  if (!index) {
    const outsider = await connect();
    outsider.send({type:"resume", code, token:"wrong"});
    assert.equal((await outsider.next("error")).code,"BAD_TOKEN");
    b.send({type:"start"});
    assert.equal((await b.next("error")).code,"CANNOT_START");
  }
  a.send({type:"start"});
  let {state} = await a.next("sync", m=>m.state);
  await b.next("sync", m=>m.state);
  for (let i=0;state.phase==="playing";i++) {
    assert.ok(i<71);
    const [actor,other] = i%2 ? [b,a] : [a,b];
    const command = {type:"move",id:"move-"+i,revision:i,move:getValidPlacements(state)[0]};
    if (!i && !index) {
      other.send({...command,playerId:"p1"});
      assert.equal((await other.next("error")).code,"NOT_YOUR_TURN");
    }
    const start = performance.now();
    actor.send(command);
    const [one,two] = await Promise.all([actor,other].map(c=>c.next("sync", m=>m.state?.revision===i+1)));
    timings.push(performance.now()-start);
    assert.deepEqual(one.state,two.state);
    assert.ok(!("deck" in one.state));
    assert.ok(!JSON.stringify(one).includes(ticket.token));
    assert.ok(one.players.every(p=>!("hash" in p)));
    state = one.state;
    if (!i && !index) {
      actor.send(command);
      assert.deepEqual((await actor.next("sync")).state,state);
      actor.send({...command,id:"stale"});
      assert.equal((await actor.next("error")).code,"STALE_REVISION");
    }
  }
}

try {
  await Promise.all(Array.from({length:count},(_,i)=>play(i)));
  timings.sort((a,b)=>a-b);
  console.log(count, "rooms,",timings.length,"moves, p95 ms",timings[Math.floor(timings.length*.95)].toFixed(1));
} finally {
  for (const ws of clients) ws.close();
}
