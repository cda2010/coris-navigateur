import { join } from "node:path";
import { app, safeStorage } from "electron";
import {
  DeviceKeyStore,
  shellDeviceName as nameForPlatform,
  type DeviceIdentity,
  type KeyStoreCodec,
} from "./device-crypto-core";

export type { DeviceIdentity };

function electronCodec(): KeyStoreCodec {
  return {
    encode(pem: string): Buffer {
      if (safeStorage.isEncryptionAvailable()) {
        return safeStorage.encryptString(pem);
      }
      return Buffer.from(pem, "utf8");
    },
    decode(raw: Buffer): string {
      if (safeStorage.isEncryptionAvailable()) {
        try {
          return safeStorage.decryptString(raw);
        } catch {
          return raw.toString("utf8");
        }
      }
      return raw.toString("utf8");
    },
  };
}

let store: DeviceKeyStore | null = null;

function keyStore(): DeviceKeyStore {
  if (!store) {
    store = new DeviceKeyStore(join(app.getPath("userData"), "device-binding"), electronCodec());
  }
  return store;
}

export function deviceIdentity(): DeviceIdentity {
  return keyStore().identity();
}

export function signNonce(nonce: string): string {
  return keyStore().signNonce(nonce);
}

export function shellDeviceName(): string {
  return nameForPlatform();
}
