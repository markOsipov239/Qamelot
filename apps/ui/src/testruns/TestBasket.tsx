import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Basket = Record<string, string[]>;
type BasketApi = {
  tests: (projectId: number) => string[];
  toggle: (projectId: number, fullName: string) => void;
  clear: (projectId: number) => void;
};
const Context = createContext<BasketApi | null>(null);
const empty: string[] = [];

export function TestBasketProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const key = `qamelot-test-basket:${userId}`;
  const [basket, setBasket] = useState<Basket>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "{}");
      return Object.fromEntries(Object.entries(saved).filter(([id, names]) => /^\d+$/.test(id) && Array.isArray(names))
        .map(([id, names]) => [id, (names as unknown[]).filter((name): name is string => typeof name === "string" && Boolean(name))]));
    } catch { return {}; }
  });
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(basket)); } catch { /* Storage may be unavailable. */ } }, [basket, key]);
  const toggle = useCallback((projectId: number, name: string) => setBasket((current) => {
    const list = current[projectId] ?? [];
    return { ...current, [projectId]: list.includes(name) ? list.filter((item) => item !== name) : [...list, name] };
  }), []);
  const clear = useCallback((projectId: number) => setBasket((current) => ({ ...current, [projectId]: [] })), []);
  const api = useMemo(() => ({ tests: (projectId: number) => basket[projectId] ?? empty, toggle, clear }), [basket, toggle, clear]);
  return <Context.Provider value={api}>{children}</Context.Provider>;
}

export function useTestBasket() {
  const value = useContext(Context);
  if (!value) throw new Error("Test basket requires a provider");
  return value;
}
