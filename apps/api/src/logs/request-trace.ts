import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";

const storage = new AsyncLocalStorage<{ traceId: string }>();

export const traceIdLength = 16;

export function newTraceId(): string {
  return randomBytes(traceIdLength / 2).toString("hex");
}

export function currentTraceId(): string {
  return storage.getStore()?.traceId ?? newTraceId();
}

export function runWithTrace<T>(traceId: string, work: () => T): T {
  return storage.run({ traceId }, work);
}
