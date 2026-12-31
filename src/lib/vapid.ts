import fs from "node:fs";
import path from "node:path";
import { generateVAPIDKeys, setVapidDetails } from "web-push";

export interface VapidKeyPair {
  publicKey: string;
  privateKey: string;
}

const VAPID_FILE = path.join(process.cwd(), "data", "vapid.json");
const g = globalThis as unknown as { __npVapidKeys?: VapidKeyPair };

/**
 * Returns a persistent, process-wide VAPID keypair without logging secrets or
 * generating rotating keys per Next.js build worker.
 */
export function getVapidKeys(): VapidKeyPair {
  if (g.__npVapidKeys) return g.__npVapidKeys;

  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) {
    g.__npVapidKeys = { publicKey: envPub, privateKey: envPriv };
    setVapidDetails("mailto:admin@naijapulse.os", envPub, envPriv);
    return g.__npVapidKeys;
  }

  try {
    if (fs.existsSync(VAPID_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, "utf8")) as Partial<VapidKeyPair>;
      if (parsed.publicKey && parsed.privateKey) {
        g.__npVapidKeys = { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
        setVapidDetails("mailto:admin@naijapulse.os", parsed.publicKey, parsed.privateKey);
        return g.__npVapidKeys;
      }
    }
  } catch {}

  const generated = generateVAPIDKeys();
  try {
    fs.mkdirSync(path.dirname(VAPID_FILE), { recursive: true });
    fs.writeFileSync(VAPID_FILE, JSON.stringify(generated, null, 2), "utf8");
  } catch {}

  g.__npVapidKeys = generated;
  setVapidDetails("mailto:admin@naijapulse.os", generated.publicKey, generated.privateKey);
  return generated;
}
