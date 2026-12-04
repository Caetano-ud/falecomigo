import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { accessMiddleware } from "../_core/access";
import { router } from "../_core/trpc";
import {
  MAX_AUDIO_SECONDS,
  MAX_BASE64_CHARS,
  sttAvailability,
  transcribeAudio,
  VoiceError,
} from "./transcribe";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;

/** Limite simples em memória: a transcrição custa créditos e o proxy pode estar exposto. */
const usage = new Map<string, number[]>();

function enforceRateLimit(key: string) {
  const now = Date.now();
  const recent = (usage.get(key) ?? []).filter((stamp) => now - stamp < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: `Limite de ${MAX_PER_WINDOW} transcrições por 10 minutos atingido. Tente daqui a pouco.`,
    });
  }
  recent.push(now);
  usage.set(key, recent);
}

function toTrpcError(error: unknown): never {
  if (error instanceof VoiceError) {
    const code =
      error.code === "too_long" || error.code === "invalid"
        ? "BAD_REQUEST"
        : error.code === "unavailable"
          ? "PRECONDITION_FAILED"
          : "INTERNAL_SERVER_ERROR";
    throw new TRPCError({ code, message: error.message });
  }
  throw error;
}

export const voiceRouter = router({
  status: accessMiddleware.query(async () => {
    const status = await sttAvailability();
    return { ...status, maxSeconds: MAX_AUDIO_SECONDS };
  }),

  transcribe: accessMiddleware
    .input(
      z.object({
        audio: z
          .string()
          .min(1, "Áudio vazio")
          .max(MAX_BASE64_CHARS, "Gravação demasiado grande: limite de cerca de 3 minutos"),
        mime: z.string().max(60),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      enforceRateLimit(ctx.req.ip ?? "unknown");
      try {
        return await transcribeAudio(input.audio, input.mime);
      } catch (error) {
        return toTrpcError(error);
      }
    }),
});
