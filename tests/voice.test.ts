import { describe, expect, it } from "vitest";

import { MAX_AUDIO_SECONDS, normalizeText, VoiceError } from "../server/voice/transcribe";

describe("normalizeText", () => {
  it("limpa espaços e capitaliza o início", () => {
    expect(normalizeText("  gostou muito   da varanda. ")).toBe("Gostou muito da varanda.");
  });

  it("devolve string vazia quando não há texto", () => {
    expect(normalizeText(undefined)).toBe("");
    expect(normalizeText("   ")).toBe("");
  });
});

describe("VoiceError", () => {
  it("mantém o código para o router traduzir em erro tRPC", () => {
    const error = new VoiceError("demasiado longo", "too_long");
    expect(error.code).toBe("too_long");
    expect(error.name).toBe("VoiceError");
  });

  it("expõe o limite de duração usado na validação", () => {
    expect(MAX_AUDIO_SECONDS).toBe(180);
  });
});
