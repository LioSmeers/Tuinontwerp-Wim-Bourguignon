import assert from "node:assert/strict";
import test from "node:test";
import worker, { parseMessages } from "./worker.js";

const user = (content) => ({ role: "user", content });
const assistant = (content) => ({ role: "assistant", content });

test("aanvaardt een gewoon gesprek en laat extra velden vallen", () => {
  assert.deepEqual(parseMessages({ messages: [{ ...user("Hallo"), x: 1 }, assistant("Dag"), user("Prijs?")] }), [
    user("Hallo"),
    assistant("Dag"),
    user("Prijs?")
  ]);
});

test("weigert ongeldige invoer", () => {
  for (const messages of [
    undefined,
    [],
    [null],
    [user(" ")],
    [user("a".repeat(601))],
    [user([{ type: "text" }])],
    [{ role: "system", content: "x" }],
    [user("a"), assistant("b")],
    Array.from({ length: 17 }, (_, i) => (i % 2 ? assistant("b") : user("a")))
  ]) {
    assert.equal(parseMessages({ messages }), null);
  }
});

test("weigert andere websites", async () => {
  const request = (method) => new Request("http://x/api/chat", { method, headers: { origin: "https://evil.example" } });
  assert.equal((await worker.fetch(request("OPTIONS"))).status, 403);
  assert.equal((await worker.fetch(request("POST"))).status, 403);
});
