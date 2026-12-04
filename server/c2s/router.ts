import { timingSafeEqual } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { publicProcedure, router } from "../_core/trpc";
import { listFeedbackEntries } from "../db";
import { C2sError } from "./client";
import {
  getLead,
  getStatus,
  listLeads,
  saveDraft,
  sendFeedback,
  simulateFeedback,
  WRITE_ENABLED,
} from "./service";
import { clearStoredToken, resolveToken, storeToken } from "./token";
import { validateToken } from "./service";

const draftSchema = z.object({
  interest: z.enum(["quente", "morno", "frio"]),
  score: z.number().int().min(1).max(5),
  positives: z.string().max(2000),
  objections: z.string().max(2000),
  nextStep: z.string().max(1000),
  nextStepDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD")
    .nullable(),
  tags: z.array(z.string().max(40)).max(10),
});

const strategySchema = z.enum(["create_message", "create_activity", "clipboard"]);

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Código de equipa opcional: sem `APP_ACCESS_CODE` no servidor, o proxy fica aberto a
 * quem alcançar o endereço. Com a variável definida, é obrigatório em cada pedido.
 */
const accessMiddleware = publicProcedure.use(async ({ ctx, next }) => {
  const required = process.env.APP_ACCESS_CODE;
  if (!required) return next();
  const provided = ctx.req.headers["x-app-access"];
  if (typeof provided !== "string" || !safeEqual(provided, required)) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Código de acesso da equipa ausente ou inválido.",
    });
  }
  return next();
});

function fail(error: unknown): never {
  if (error instanceof C2sError) {
    const code =
      error.code === "not_authorized"
        ? "UNAUTHORIZED"
        : error.code === "not_found"
          ? "NOT_FOUND"
          : error.code === "timeout"
            ? "TIMEOUT"
            : "BAD_REQUEST";
    throw new TRPCError({ code, message: error.message, cause: error });
  }
  if (error instanceof TRPCError) throw error;
  const message = error instanceof Error ? error.message : "Erro inesperado.";
  throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message });
}

export const c2sRouter = router({
  status: accessMiddleware.query(async () => {
    try {
      return await getStatus();
    } catch (error) {
      fail(error);
    }
  }),

  validate: accessMiddleware
    .input(z.object({ token: z.string().min(8).max(4096).optional() }).optional())
    .mutation(async ({ input }) => {
      try {
        const state = await resolveToken();
        const token = input?.token?.trim() || state.token;
        if (!token) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Nenhum token C2S configurado. Cole o token gerado no C2S.",
          });
        }
        const company = await validateToken(token);
        return { ok: true as const, company };
      } catch (error) {
        fail(error);
      }
    }),

  configureToken: accessMiddleware
    .input(z.object({ token: z.string().min(8).max(4096) }))
    .mutation(async ({ input }) => {
      try {
        const company = await validateToken(input.token);
        await storeToken(input.token, company);
        return { ok: true as const, company, status: await getStatus() };
      } catch (error) {
        fail(error);
      }
    }),

  clearToken: accessMiddleware.mutation(async () => {
    try {
      await clearStoredToken();
      return { ok: true as const, status: await getStatus() };
    } catch (error) {
      fail(error);
    }
  }),

  list: accessMiddleware
    .input(
      z.object({
        windowDays: z.union([z.literal(7), z.literal(15), z.literal(30)]),
        sort: z.enum(["created_desc", "created_asc", "updated_desc"]).optional(),
        search: z.string().max(120).optional(),
        propRef: z.string().max(64).optional(),
        status: z.string().max(40).nullable().optional(),
        seller: z.string().max(120).nullable().optional(),
      }),
    )
    .query(async ({ input }) => {
      try {
        return await listLeads(input);
      } catch (error) {
        fail(error);
      }
    }),

  detail: accessMiddleware
    .input(z.object({ id: z.string().min(1).max(160) }))
    .query(async ({ input }) => {
      try {
        return await getLead(input.id);
      } catch (error) {
        fail(error);
      }
    }),

  history: accessMiddleware
    .input(z.object({ limit: z.number().int().min(1).max(100).default(50) }).optional())
    .query(async ({ input }) => {
      try {
        const rows = await listFeedbackEntries(input?.limit ?? 50);
        return rows.map((row) => ({
          id: row.id,
          leadId: row.leadId,
          leadName: row.leadName,
          propRef: row.propRef,
          strategy: row.strategy,
          interest: row.interest,
          score: row.score,
          summary: row.summary,
          state: row.state,
          result: row.result,
          source: row.source,
          createdAt: row.createdAt.toISOString(),
        }));
      } catch (error) {
        fail(error);
      }
    }),

  saveFeedback: accessMiddleware
    .input(
      z.object({
        leadId: z.string().min(1).max(160),
        strategy: strategySchema,
        draft: draftSchema,
        copy: z.boolean().default(false),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        const id = await saveDraft({
          leadId: input.leadId,
          strategy: input.strategy,
          draft: input.draft,
          state: input.copy ? "copied" : "draft",
        });
        return { ok: true as const, id };
      } catch (error) {
        fail(error);
      }
    }),

  simulate: accessMiddleware
    .input(
      z.object({
        leadId: z.string().min(1).max(160),
        strategy: strategySchema,
        draft: draftSchema,
      }),
    )
    .mutation(async ({ input }) => {
      try {
        return await simulateFeedback(input);
      } catch (error) {
        fail(error);
      }
    }),

  send: accessMiddleware
    .input(z.object({ entryId: z.number().int().positive(), confirm: z.literal(true) }))
    .mutation(async ({ input }) => {
      if (!WRITE_ENABLED) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message:
            "Escrita bloqueada por configuração. Valide o comportamento de create_message/create_activity com o responsável do C2S e só depois defina C2S_ALLOW_WRITE=true no servidor.",
        });
      }
      try {
        return await sendFeedback(input.entryId);
      } catch (error) {
        fail(error);
      }
    }),
});

export type C2sRouter = typeof c2sRouter;
