/** Redaction heuristics — the single implementation every consumer shares. */

const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  isOpaqueToken,
  isSecretString,
  redactDeep,
} = require("../dist/cjs/core/redact");

const MASK = "•••redacted•••";
const FAKE_JWT = "eyJhbGciOi.eyJzdWIiOjEyMzQ1Njc4OTAifQ.SflKxwRJSMeKKF2QT4";
const PAIRING_TOKEN = "Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3dEf6h";

test("JWT-shaped strings are secret", () => {
  assert.equal(isSecretString(FAKE_JWT), true);
});

test("opaque tokens require length AND entropy", () => {
  assert.equal(isOpaqueToken(PAIRING_TOKEN), true);
  // Long lowercase org slugs must NOT be flagged (support transcripts).
  assert.equal(isOpaqueToken("team-user_83484b-e2e-m1abc2de-workspace"), false);
  assert.equal(isOpaqueToken("short1A"), false);
});

test("UUIDs are not shape-detected (name-based redaction covers them)", () => {
  assert.equal(isSecretString("6fa459ea-ee8a-3ca4-894e-db77e160355e"), false);
});

test("redactDeep masks by value shape", () => {
  const out = redactDeep({ note: "hello", jwt: FAKE_JWT });
  assert.equal(out.note, "hello");
  assert.equal(out.jwt, MASK);
});

test("redactDeep masks by property name, including PropertyValue rows", () => {
  const out = redactDeep({
    pairingToken: "6fa459ea-ee8a-3ca4-894e-db77e160355e",
    instrument: [
      {
        "@type": "PropertyValue",
        name: "key",
        value: "6fa459ea-ee8a-3ca4-894e-db77e160355e",
      },
    ],
  });
  assert.equal(out.pairingToken, MASK);
  assert.equal(out.instrument[0].value, MASK);
  // The PropertyValue's own name survives.
  assert.equal(out.instrument[0].name, "key");
});

test("redactDeep masks non-string primitives under secret-named keys", () => {
  const out = redactDeep({
    instrument: [{ "@type": "PropertyValue", name: "code", value: 123456 }],
    count: 42,
  });
  assert.equal(out.instrument[0].value, MASK);
  // Numbers under non-secret keys pass through untouched.
  assert.equal(out.count, 42);
});

test("redactDeep is a deep copy, not a mutation", () => {
  const input = { token: FAKE_JWT };
  redactDeep(input);
  assert.equal(input.token, FAKE_JWT);
});
