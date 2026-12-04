import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Cifra do token C2S em repouso (AES-256-GCM).
 *
 * A chave vem de `C2S_SETTINGS_KEY`; sem ela usamos o segredo da sessão e, em último
 * recurso, uma chave local de desenvolvimento. Rotacionar a chave obriga a reintroduzir
 * o token — comportamento aceitável e explícito.
 */
function key(): Buffer {
  const material = process.env.C2S_SETTINGS_KEY ?? process.env.MANUS_JWT_SECRET;
  if (!material) {
    throw new Error(
      "C2S_SETTINGS_KEY (ou MANUS_JWT_SECRET) não está definida: sem chave não há cifra do token.",
    );
  }
  return createHash("sha256").update(material).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), encrypted.toString("base64")].join(":");
}

export function decryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const [, ivPart, tagPart, dataPart] = parts;
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivPart, "base64"));
    decipher.setAuthTag(Buffer.from(tagPart, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataPart, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function maskToken(token: string | null): string | null {
  if (!token) return null;
  if (token.length <= 4) return "••••";
  return `•••• ${token.slice(-4)}`;
}
