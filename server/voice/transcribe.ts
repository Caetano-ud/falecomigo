import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/** Limite de duração do áudio aceite por pedido. */
export const MAX_AUDIO_SECONDS = 180;

/** Limite de tamanho do corpo base64 (≈8 MB de áudio). */
export const MAX_BASE64_CHARS = 12_000_000;

const MIME_EXTENSIONS: Record<string, string> = {
  "audio/m4a": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mp4": "m4a",
  "audio/aac": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/3gpp": "3gp",
};

export type VoiceErrorCode = "unavailable" | "invalid" | "too_long" | "empty" | "failed";

export class VoiceError extends Error {
  constructor(
    message: string,
    public readonly code: VoiceErrorCode,
  ) {
    super(message);
    this.name = "VoiceError";
  }
}

export interface Transcription {
  text: string;
  language: string | null;
  durationSec: number;
}

interface ProxyResponse {
  text?: string;
  language?: string;
  duration?: number;
}

/** Credenciais do proxy interno de modelos, injetadas pela plataforma. */
function proxyConfig(): { base: string; key: string } | null {
  const base = process.env.BUILT_IN_FORGE_API_URL;
  const key = process.env.BUILT_IN_FORGE_API_KEY;
  if (!base || !key) return null;
  return { base: base.replace(/\/+$/, ""), key };
}

export async function sttAvailability(): Promise<{ available: boolean; detail: string }> {
  const config = proxyConfig();
  if (!config) {
    return {
      available: false,
      detail: "Transcrição indisponível: faltam as credenciais do serviço de modelos neste ambiente.",
    };
  }
  return { available: true, detail: "Transcrição no servidor disponível (proxy de modelos)." };
}

/** Duração do áudio com ffprobe; se falhar, devolve 0 e o limite é aplicado pelo proxy. */
async function probeDuration(file: string): Promise<number> {
  try {
    const { stdout } = await run(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
      { timeout: 15_000 },
    );
    const seconds = Number.parseFloat(stdout.trim());
    return Number.isFinite(seconds) ? seconds : 0;
  } catch {
    return 0;
  }
}

/** Normaliza o texto devolvido: espaços, pontuação inicial e primeira letra maiúscula. */
export function normalizeText(raw: string | undefined): string {
  const text = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Transcreve com o proxy interno de modelos (Whisper). O áudio nunca sai do servidor
 * para outro destino e nenhum modelo corre no telemóvel.
 */
export async function transcribeAudio(audioBase64: string, mime: string): Promise<Transcription> {
  const config = proxyConfig();
  if (!config) throw new VoiceError("Transcrição não configurada neste ambiente.", "unavailable");

  const extension = MIME_EXTENSIONS[mime.split(";")[0].trim().toLowerCase()];
  if (!extension) throw new VoiceError(`Formato de áudio não suportado: ${mime}.`, "invalid");

  const buffer = Buffer.from(audioBase64, "base64");
  if (buffer.byteLength < 1024) {
    throw new VoiceError("Gravação demasiado curta para transcrever.", "empty");
  }

  const workDir = await mkdtemp(join(tmpdir(), "falecomigo-voice-"));
  try {
    const file = join(workDir, `audio.${extension}`);
    await writeFile(file, buffer);

    const duration = await probeDuration(file);
    if (duration > MAX_AUDIO_SECONDS) {
      throw new VoiceError(
        `Gravação com ${Math.round(duration)} s excede o limite de ${MAX_AUDIO_SECONDS} s.`,
        "too_long",
      );
    }

    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buffer)], { type: mime }), `audio.${extension}`);
    form.append("model", "whisper-1");
    form.append("language", "pt");
    form.append("response_format", "verbose_json");

    let response: Response;
    try {
      response = await fetch(`${config.base}/v1/audio/transcriptions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.key}` },
        body: form,
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      throw new VoiceError("Não foi possível contactar o serviço de transcrição.", "failed");
    }

    if (!response.ok) {
      throw new VoiceError(
        `O serviço de transcrição respondeu ${response.status}.`,
        response.status === 413 ? "too_long" : "failed",
      );
    }

    const payload = (await response.json()) as ProxyResponse;
    const text = normalizeText(payload.text);
    if (!text) throw new VoiceError("Não se percebeu fala na gravação.", "empty");

    return {
      text,
      language: payload.language ?? null,
      durationSec: Math.round((payload.duration ?? duration) * 10) / 10,
    };
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
