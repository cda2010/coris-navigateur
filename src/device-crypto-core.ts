import { createPrivateKey, createPublicKey, createSign, generateKeyPairSync, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const DEVICE_KEY_ALGO = "ES256";

export interface DeviceIdentity {
  appareilId: string;
  publicKeySpkiBase64: string;
  keyAlgo: typeof DEVICE_KEY_ALGO;
}

interface MetaFile {
  appareilId: string;
  publicKeySpkiBase64: string;
}

export interface KeyStoreCodec {
  encode(pem: string): Buffer;
  decode(raw: Buffer): string;
}

const plainCodec: KeyStoreCodec = {
  encode: (pem) => Buffer.from(pem, "utf8"),
  decode: (raw) => raw.toString("utf8"),
};

function exportSpkiBase64(publicPem: string): string {
  const key = createPublicKey(publicPem);
  return key.export({ type: "spki", format: "der" }).toString("base64");
}

export class DeviceKeyStore {
  private cached: { meta: MetaFile; privatePem: string } | null = null;

  constructor(
    private readonly directory: string,
    private readonly codec: KeyStoreCodec = plainCodec,
  ) {}

  private metaPath(): string {
    return join(this.directory, "device-binding.json");
  }

  private keyPath(): string {
    return join(this.directory, "device-private.pem");
  }

  private ensureDir(): void {
    mkdirSync(this.directory, { recursive: true });
  }

  private loadOrCreate(): { meta: MetaFile; privatePem: string } {
    this.ensureDir();
    const metaFile = this.metaPath();
    const pemFile = this.keyPath();
    if (existsSync(metaFile) && existsSync(pemFile)) {
      const meta = JSON.parse(readFileSync(metaFile, "utf8")) as MetaFile;
      const privatePem = this.codec.decode(readFileSync(pemFile));
      createPrivateKey(privatePem);
      return { meta, privatePem };
    }
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();
    const meta: MetaFile = {
      appareilId: randomUUID(),
      publicKeySpkiBase64: exportSpkiBase64(publicPem),
    };
    writeFileSync(pemFile, this.codec.encode(privatePem));
    writeFileSync(metaFile, JSON.stringify(meta, null, 2), "utf8");
    return { meta, privatePem };
  }

  private ensure(): { meta: MetaFile; privatePem: string } {
    if (!this.cached) this.cached = this.loadOrCreate();
    return this.cached;
  }

  identity(): DeviceIdentity {
    const { meta } = this.ensure();
    return {
      appareilId: meta.appareilId,
      publicKeySpkiBase64: meta.publicKeySpkiBase64,
      keyAlgo: DEVICE_KEY_ALGO,
    };
  }

  /** Signature ECDSA SHA-256 du nonce (DER Base64URL). */
  signNonce(nonce: string): string {
    const { privatePem } = this.ensure();
    const signer = createSign("SHA256");
    signer.update(nonce, "utf8");
    signer.end();
    const der = signer.sign(createPrivateKey(privatePem));
    return der
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
}

export function shellDeviceName(platform = process.platform): string {
  if (platform === "darwin") return "Fortexi Browser (Mac)";
  if (platform === "win32") return "Fortexi Browser (Windows)";
  return "Fortexi Browser (Linux)";
}
