/** HTTP error classification — one implementation both admin apps share. */

const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  classifyStatus,
  retryAfterSeconds,
} = require("../dist/cjs/core/errors");
const {
  isAcceptableBaseUrl,
  isLocalhostUrl,
} = require("../dist/cjs/core/environments");

test("status classification covers the FR-11 quartet", () => {
  assert.equal(classifyStatus(401), "auth");
  assert.equal(classifyStatus(402), "billing");
  assert.equal(classifyStatus(403), "forbidden");
  assert.equal(classifyStatus(429), "rate-limited");
});

test("status classification edges", () => {
  assert.equal(classifyStatus(0), "network");
  assert.equal(classifyStatus(200), "none");
  assert.equal(classifyStatus(400), "client");
  assert.equal(classifyStatus(500), "server");
});

test("Retry-After parses seconds and HTTP dates", () => {
  assert.equal(retryAfterSeconds("30"), 30);
  assert.equal(retryAfterSeconds(null), undefined);
  const future = new Date(Date.now() + 60_000).toUTCString();
  const parsed = retryAfterSeconds(future);
  assert.ok(parsed >= 58 && parsed <= 61);
});

test("base URLs: https anywhere, http only on localhost", () => {
  assert.equal(isAcceptableBaseUrl("https://api.example.com"), true);
  assert.equal(isAcceptableBaseUrl("http://localhost:3003"), true);
  assert.equal(isAcceptableBaseUrl("http://api.example.com"), false);
  assert.equal(isAcceptableBaseUrl("not a url"), false);
  assert.equal(isLocalhostUrl("http://127.0.0.1:3003"), true);
});
