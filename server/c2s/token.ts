import { getC2sSettings, saveC2sSettings } from "../db";
import { decryptSecret, encryptSecret, maskToken } from "./crypto";

export type TokenSource = "env" | "database" | "none";

export interface TokenState {
  token: string | null;
  source: TokenSource;
  masked: string | null;
}

/**
 * Ordem de resolução:
 * 1. `C2S_API_TOKEN` no ambiente do servidor (recomendado em produção, rotacionável
 *    sem tocar na base de dados);
 * 2. token guardado pela app, cifrado em repouso na tabela `c2s_settings`.
 */
export async function resolveToken(): Promise<TokenState> {
  const fromEnv = process.env.C2S_API_TOKEN?.trim();
  if (fromEnv) {
    return { token: fromEnv, source: "env", masked: maskToken(fromEnv) };
  }

  const settings = await getC2sSettings();
  const decrypted = decryptSecret(settings?.tokenCipher);
  if (decrypted) {
    return { token: decrypted, source: "database", masked: maskToken(decrypted) };
  }

  return { token: null, source: "none", masked: null };
}

export async function storeToken(token: string, company: {
  companyName: string;
  companyId: string;
  subCompanies: { companyId: string; companyName: string }[];
}): Promise<void> {
  await saveC2sSettings({
    tokenCipher: encryptSecret(token.trim()),
    companyName: company.companyName,
    companyId: company.companyId,
    subCompanies: JSON.stringify(company.subCompanies),
    validatedAt: new Date(),
  });
}

export async function clearStoredToken(): Promise<void> {
  await saveC2sSettings({
    tokenCipher: null,
    companyName: null,
    companyId: null,
    subCompanies: null,
    validatedAt: null,
  });
}

export async function rememberCompany(company: {
  companyName: string;
  companyId: string;
  subCompanies: { companyId: string; companyName: string }[];
}): Promise<void> {
  await saveC2sSettings({
    companyName: company.companyName,
    companyId: company.companyId,
    subCompanies: JSON.stringify(company.subCompanies),
    validatedAt: new Date(),
  });
}
