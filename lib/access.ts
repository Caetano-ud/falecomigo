import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const STORAGE_KEY = "falecomigo.access.code";

/**
 * Código de acesso da equipa (opcional, ativado por `APP_ACCESS_CODE` no servidor).
 * Fica no armazenamento seguro do dispositivo e só viaja no header `x-app-access`.
 */
let cached: string | null = null;

async function readRaw(): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage === "undefined") return null;
      return localStorage.getItem(STORAGE_KEY);
    }
    return await SecureStore.getItemAsync(STORAGE_KEY);
  } catch {
    return null;
  }
}

async function writeRaw(value: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage === "undefined") return;
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
    return;
  }
  if (value) await SecureStore.setItemAsync(STORAGE_KEY, value);
  else await SecureStore.deleteItemAsync(STORAGE_KEY);
}

export async function loadAccessCode(): Promise<string | null> {
  cached = await readRaw();
  return cached;
}

export async function saveAccessCode(value: string | null): Promise<void> {
  const normalized = value?.trim() ? value.trim() : null;
  cached = normalized;
  await writeRaw(normalized);
}

export function accessCodeHeader(): Record<string, string> {
  return cached ? { "x-app-access": cached } : {};
}

export function hasCachedAccessCode(): boolean {
  return Boolean(cached);
}
