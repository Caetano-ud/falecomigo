import { describe, expect, it } from "vitest";

import { decryptSecret, encryptSecret, maskToken } from "../server/c2s/crypto";

// A cifra exige material de chave; nos testes usamos uma chave própria.
process.env.C2S_SETTINGS_KEY ??= "chave-de-teste";

describe("token C2S em repouso", () => {
  it("cifra e decifra de volta ao valor original", () => {
    const token = "c2s_live_9f8e7d6c5b4a3210";
    const cipher = encryptSecret(token);
    expect(cipher.startsWith("v1:")).toBe(true);
    expect(cipher).not.toContain(token);
    expect(decryptSecret(cipher)).toBe(token);
  });

  it("gera ciphertexts diferentes para o mesmo token (IV aleatório)", () => {
    const token = "mesmo-token";
    expect(encryptSecret(token)).not.toBe(encryptSecret(token));
  });

  it("devolve null para payload inválido ou adulterado", () => {
    expect(decryptSecret(null)).toBeNull();
    expect(decryptSecret("lixo")).toBeNull();
    const cipher = encryptSecret("token-a-ser-adulterado");
    const parts = cipher.split(":");
    parts[3] = Buffer.from("outro-conteudo").toString("base64");
    expect(decryptSecret(parts.join(":"))).toBeNull();
  });

  it("mostra apenas os últimos 4 caracteres", () => {
    expect(maskToken("abcdef1234")).toBe("•••• 1234");
    expect(maskToken("abc")).toBe("••••");
    expect(maskToken(null)).toBeNull();
  });
});
