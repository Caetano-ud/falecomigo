import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { loadAccessCode, saveAccessCode } from "@/lib/access";
import { WINDOW_DAYS, type WindowDays } from "@/shared/c2s/windows";

interface AppStateValue {
  windowDays: WindowDays;
  setWindowDays: (days: WindowDays) => void;
  accessCode: string | null;
  setAccessCode: (code: string | null) => Promise<void>;
  hydrated: boolean;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [windowDays, setWindowDays] = useState<WindowDays>(WINDOW_DAYS[0]);
  const [accessCode, setAccessCodeState] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    loadAccessCode()
      .then((code) => {
        if (active) setAccessCodeState(code);
      })
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setAccessCode = useCallback(async (code: string | null) => {
    await saveAccessCode(code);
    setAccessCodeState(code?.trim() ? code.trim() : null);
  }, []);

  const value = useMemo(
    () => ({ windowDays, setWindowDays, accessCode, setAccessCode, hydrated }),
    [windowDays, accessCode, setAccessCode, hydrated],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState deve ser usado dentro de AppStateProvider");
  return ctx;
}
