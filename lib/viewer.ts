import type { Actor } from "./claim.ts";
import type { Surface } from "./types.ts";

export interface RequestViewer {
  surface: Surface;
  actor: Actor;
  personId: string | null;
  lookupKey: string | null;
}

const asyncHooksSpecifier = "node:async_hooks";
const { AsyncLocalStorage } = await import(asyncHooksSpecifier) as {
  AsyncLocalStorage: new <T>() => {
    getStore(): T | undefined;
    run<R>(store: T, callback: () => R): R;
  };
};
const viewerStorage = new AsyncLocalStorage<RequestViewer>();

export function withRequestViewer<T>(fn: () => T): T {
  return viewerStorage.run({
    surface: "owner",
    actor: { deviceHash: null },
    personId: null,
    lookupKey: null,
  }, fn);
}

export function setRequestViewer(patch: Partial<RequestViewer>): void {
  const viewer = viewerStorage.getStore();
  if (!viewer) throw new Error("No request viewer context is active.");
  Object.assign(viewer, patch);
}

export function getRequestViewer(): RequestViewer | null {
  return viewerStorage.getStore() ?? null;
}
