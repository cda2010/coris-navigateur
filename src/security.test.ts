import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allowedOrigins, APPS } from "./catalog";
import { certCallbackCode, decideCertificate, isNavigationAllowed } from "./security";

const backoffice = APPS.find((app) => app.id === "backoffice");
const corporate = APPS.find((app) => app.id === "corporate");

describe("navigation", () => {
  it("autorise l'application et Keycloak, refuse le reste", () => {
    assert.ok(backoffice);
    const allowed = allowedOrigins(backoffice);
    assert.equal(isNavigationAllowed("http://127.0.0.1:4213/app/fidelite", allowed), true);
    assert.equal(isNavigationAllowed("http://localhost:8180/realms/payment/protocol/openid-connect/auth", allowed), true);
    assert.equal(isNavigationAllowed("http://127.0.0.1:4210/", allowed), false);
    assert.equal(isNavigationAllowed("https://example.com/", allowed), false);
    assert.equal(isNavigationAllowed("javascript:alert(1)", allowed), false);
    assert.equal(isNavigationAllowed("file:///etc/passwd", allowed), false);
    assert.equal(isNavigationAllowed("not a url", allowed), false);
  });

  it("isole le corporate du back-office", () => {
    assert.ok(corporate);
    const allowed = allowedOrigins(corporate);
    assert.equal(isNavigationAllowed("http://127.0.0.1:4210/app/dashboard", allowed), true);
    assert.equal(isNavigationAllowed("http://127.0.0.1:4213/", allowed), false);
    assert.equal(isNavigationAllowed("http://127.0.0.1:4211/", allowed), false);
    assert.equal(isNavigationAllowed("http://127.0.0.1:4200/", allowed), false);
  });

  it("catalogue contient payment-front", () => {
    const front = APPS.find((app) => app.id === "payment-front");
    assert.ok(front);
    assert.equal(front.url, "http://127.0.0.1:4200/");
    assert.equal(front.group, "pilotage");
  });
});

describe("certificats", () => {
  it("laisse Chromium décider quand aucune empreinte n'est posée", () => {
    assert.equal(decideCertificate("127.0.0.1", "aa", []), "default");
    assert.equal(certCallbackCode("default"), -3);
  });

  it("accepte l'empreinte configurée et refuse une autre", () => {
    const pins = [{ host: "backoffice.coris", fingerprint: "AB:CD" }];
    assert.equal(decideCertificate("backoffice.coris", "ab:cd", pins), "accept");
    assert.equal(decideCertificate("backoffice.coris", "ffff", pins), "reject");
    assert.equal(decideCertificate("autre.coris", "ffff", pins), "default");
    assert.equal(certCallbackCode("accept"), 0);
    assert.equal(certCallbackCode("reject"), -2);
  });
});
