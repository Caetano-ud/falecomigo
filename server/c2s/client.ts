export const C2S_BASE_URL = (
  process.env.C2S_API_BASE_URL ?? "https://api.contact2sale.com/integration"
).replace(/\/$/, "");

export type C2sErrorCode =
  | "not_authorized"
  | "not_found"
  | "timeout"
  | "network"
  | "server"
  | "bad_response";

export class C2sError extends Error {
  readonly code: C2sErrorCode;
  readonly status: number | null;
  readonly detail: string | null;

  constructor(code: C2sErrorCode, message: string, status: number | null = null, detail: string | null = null) {
    super(message);
    this.name = "C2sError";
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

const DEFAULT_TIMEOUT_MS = 20_000;

/**
 * Chamadas ao C2S acontecem exclusivamente no servidor: o token nunca é enviado ao
 * dispositivo, o que também evita CORS e impede que qualquer pessoa com o bundle
 * consiga ler o CRM.
 */
export async function c2sRequest<T>(
  token: string,
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${C2S_BASE_URL}${path}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...(headers as Record<string, string> | undefined),
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new C2sError("timeout", "O C2S não respondeu em 20 segundos. Tente novamente.");
    }
    throw new C2sError("network", "Não foi possível alcançar o C2S. Verifique a ligação do servidor.");
  } finally {
    clearTimeout(timer);
  }

  const rawBody = await response.text();
  let parsed: unknown = null;
  if (rawBody) {
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const detail =
      parsed && typeof parsed === "object" && "error" in parsed
        ? String((parsed as { error: unknown }).error)
        : rawBody.slice(0, 200) || null;

    if (response.status === 401 || response.status === 403) {
      throw new C2sError(
        "not_authorized",
        "O C2S recusou o token (not_authorized). Gere um novo token na integração do C2S.",
        response.status,
        detail,
      );
    }
    if (response.status === 404) {
      throw new C2sError("not_found", "Recurso não encontrado no C2S.", response.status, detail);
    }
    if (response.status >= 500) {
      throw new C2sError("server", "O C2S devolveu um erro interno.", response.status, detail);
    }
    throw new C2sError(
      "bad_response",
      `O C2S recusou o pedido (${response.status}).`,
      response.status,
      detail,
    );
  }

  if (parsed === null) {
    throw new C2sError("bad_response", "O C2S devolveu uma resposta que não é JSON.", response.status);
  }

  return parsed as T;
}
