import assert from "node:assert/strict";
import { createPublicKey, createVerify } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DeviceKeyStore, shellDeviceName } from "./device-crypto-core";

test("DeviceKeyStore persiste appareilId et signe un nonce vérifiable", () => {
  const dir = mkdtempSync(join(tmpdir(), "coris-device-"));
  try {
    const store = new DeviceKeyStore(dir);
    const first = store.identity();
    assert.match(first.appareilId, /^[0-9a-f-]{36}$/i);
    assert.equal(first.keyAlgo, "ES256");
    assert.ok(first.publicKeySpkiBase64.length > 80);

    const again = new DeviceKeyStore(dir).identity();
    assert.equal(again.appareilId, first.appareilId);
    assert.equal(again.publicKeySpkiBase64, first.publicKeySpkiBase64);

    const nonce = "challenge-nonce-test";
    const signatureB64Url = store.signNonce(nonce);
    const der = Buffer.from(signatureB64Url.replace(/-/g, "+").replace(/_/g, "/"), "base64");
    const spki = Buffer.from(first.publicKeySpkiBase64, "base64");
    const key = createPublicKey({ key: spki, format: "der", type: "spki" });
    const verifier = createVerify("SHA256");
    verifier.update(nonce, "utf8");
    verifier.end();
    assert.equal(verifier.verify(key, der), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("shellDeviceName couvre les plateformes courantes", () => {
  assert.match(shellDeviceName("darwin"), /Mac/);
  assert.match(shellDeviceName("win32"), /Windows/);
  assert.match(shellDeviceName("linux"), /Linux/);
});
