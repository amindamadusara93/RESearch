// Mock tests for Messages endpoints. Run: node --test worker-messages.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const store = new Map();
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))]
  .map((b) => b.toString(16).padStart(2, "0")).join("");
async function seed() {
  store.clear();
  store.set("auth:user:alice", JSON.stringify({ uid: "u_alice", username: "alice" }));
  store.set("auth:user:bob", JSON.stringify({ uid: "u_bob", username: "bob" }));
  store.set("auth:sess:" + await sha("rs1.alicetok"), JSON.stringify({ uid: "u_alice", username: "alice", exp: Date.now() + 1e9 }));
  store.set("auth:sess:" + await sha("rs1.bobtok"), JSON.stringify({ uid: "u_bob", username: "bob", exp: Date.now() + 1e9 }));
  store.set("auth:sess:" + await sha("rs1.evetok"), JSON.stringify({ uid: "u_eve", username: "eve", exp: Date.now() + 1e9 }));
}
const env = { POSTS_KV: {
  async get(k, type) { const v = store.get(k); if (v == null) return null; return type === "json" ? JSON.parse(v) : v; },
  async put(k, v) { store.set(k, v); },
  async delete(k) { store.delete(k); },
} };
const req = (path, tok, body) => new Request("https://research.example" + path, {
  method: body ? "POST" : "GET",
  headers: { "Content-Type": "application/json", ...(tok ? { "x-id-token": tok } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

test("guest cannot read or send messages", async () => {
  await seed();
  assert.equal((await worker.fetch(req("/inbox"), env, {})).status, 401);
  assert.equal((await worker.fetch(req("/messages", null, { to: "bob", text: "hi" }), env, {})).status, 401);
});

test("send by username, thread + inbox both sides, unread counts", async () => {
  await seed();
  const r = await worker.fetch(req("/messages", "rs1.alicetok", { to: "bob", text: "hello bob" }), env, {});
  assert.equal(r.status, 201);
  const d = await r.json();
  assert.equal(d.message.from, "u_alice");
  assert.equal(d.message.fromName, "alice");
  const bobInbox = await (await worker.fetch(req("/inbox", "rs1.bobtok"), env, {})).json();
  assert.equal(bobInbox.threads.length, 1);
  assert.equal(bobInbox.threads[0].with, "u_alice");
  assert.equal(bobInbox.threads[0].unread, 1);
  assert.equal(bobInbox.threads[0].last, "hello bob");
  const thread = await (await worker.fetch(req("/messages?with=alice", "rs1.bobtok"), env, {})).json();
  assert.equal(thread.messages.length, 1);
  const bobInbox2 = await (await worker.fetch(req("/inbox", "rs1.bobtok"), env, {})).json();
  assert.equal(bobInbox2.threads[0].unread, 0); // marked read
});

test("reply by uid, third party cannot read the thread", async () => {
  await seed();
  await worker.fetch(req("/messages", "rs1.alicetok", { to: "u_bob", text: "hi" }), env, {});
  await worker.fetch(req("/messages", "rs1.bobtok", { to: "u_alice", text: "hey" }), env, {});
  const thread = await (await worker.fetch(req("/messages?with=bob", "rs1.alicetok"), env, {})).json();
  assert.deepEqual(thread.messages.map((m) => m.text), ["hi", "hey"]);
  // Eve asking for alice/bob gets only her own (empty) thread with them.
  const eve = await (await worker.fetch(req("/messages?with=alice", "rs1.evetok"), env, {})).json();
  assert.equal(eve.messages.length, 0);
  const eveInbox = await (await worker.fetch(req("/inbox", "rs1.evetok"), env, {})).json();
  assert.equal(eveInbox.threads.length, 0);
});

test("self-message and empty text rejected", async () => {
  await seed();
  assert.equal((await worker.fetch(req("/messages", "rs1.alicetok", { to: "alice", text: "me" }), env, {})).status, 400);
  assert.equal((await worker.fetch(req("/messages", "rs1.alicetok", { to: "bob", text: "  " }), env, {})).status, 400);
});
