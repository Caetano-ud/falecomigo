import { timingSafeEqual } from "node:crypto";

import { TRPCError } from "@trpc/server";

import { publicProcedure } from "./trpc";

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
export const accessMiddleware = publicProcedure.use(async ({ ctx, next }) => {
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
