/** Connection manifest shape (FR-B5) + secret-leak guard, positive and negative. */

const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  assertNoSecrets,
  buildManifest,
  manifestJson,
} = require("../dist/cjs/manifest");

const FAKE_JWT = "eyJhbGciOi.eyJzdWIiOjEyMzQ1Njc4OTAifQ.SflKxwRJSMeKKF2QT4";

const base = {
  baseUrl: "http://localhost:3003",
  organizationId: "6fa459ea-ee8a-3ca4-894e-db77e160355e",
  additionalType: "Self",
};

test("manifest matches the FR-B5 shape", () => {
  const m = buildManifest({
    ...base,
    workspaceId: "7fa459ea-ee8a-3ca4-894e-db77e160355e",
    agentOrganizationId: "8fa459ea-ee8a-3ca4-894e-db77e160355e",
  });
  assert.equal(m.version, 1);
  assert.equal(m.actionEndpoint, "/api/action");
  assert.equal(m.agent.pairingEndpoint, "/api/agents/pair");
  assert.deepEqual(m.authentication, {
    humanMode: "email-otp",
    agentMode: "pairing-token",
    tokenStorage: "memory",
  });
});

test("clean manifest passes the leak guard", () => {
  const m = buildManifest(base);
  assert.doesNotThrow(() => assertNoSecrets(m));
  assert.equal(JSON.parse(manifestJson(m)).version, 1);
});

test("leak guard rejects a seeded JWT", () => {
  const m = { ...buildManifest(base), organizationId: FAKE_JWT };
  assert.throws(() => assertNoSecrets(m), /JWT-shaped/);
});

test("leak guard rejects an OTP-shaped value", () => {
  const m = { ...buildManifest(base), organizationId: "123456" };
  assert.throws(() => assertNoSecrets(m), /OTP-shaped/);
});

test("leak guard rejects an opaque pairing token", () => {
  const m = {
    ...buildManifest(base),
    organizationId: "Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3dEf6h",
  };
  assert.throws(() => assertNoSecrets(m), /credential-shaped/);
});
