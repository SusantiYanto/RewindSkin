/**
 * Ultra-lightweight universal WebExtension API shim.
 * Supports Chromium (Chrome, Edge, Brave, Opera, Vivaldi, Arc),
 * Gecko (Firefox, Zen, LibreWolf, Floorp, Waterfox), WebKit (Safari, Orion),
 * and both Manifest V3 & V2 on Windows, macOS, and Linux.
 */

export interface RawTab {
  id?: number;
  url?: string;
}

export interface RawMessageSender {
  tab?: RawTab;
}

export interface RawStorageChange {
  oldValue?: unknown;
  newValue?: unknown;
}

interface RawActionApi {
  setBadgeText: (details: { tabId?: number; text: string }, cb?: () => void) => Promise<void> | void;
  setBadgeBackgroundColor: (details: { tabId?: number; color: string }, cb?: () => void) => Promise<void> | void;
  setBadgeTextColor?: (details: { tabId?: number; color: string }, cb?: () => void) => Promise<void> | void;
}

interface RawExtensionApi {
  runtime: {
    id?: string;
    lastError?: { message?: string };
    sendMessage: (msg: unknown, cb?: (res: unknown) => void) => Promise<unknown> | void;
    onMessage: {
      addListener: (
        fn: (msg: unknown, sender: RawMessageSender, sendResponse: (res?: unknown) => void) => boolean | void,
      ) => void;
    };
  };
  storage: {
    local: {
      get: (key: string, cb?: (res: Record<string, unknown>) => void) => Promise<Record<string, unknown>> | void;
      set: (items: Record<string, unknown>, cb?: () => void) => Promise<void> | void;
    };
    onChanged: {
      addListener: (fn: (changes: Record<string, RawStorageChange>, areaName: string) => void) => void;
    };
  };
  tabs?: {
    query: (queryInfo: { active?: boolean; currentWindow?: boolean }, cb?: (tabs: RawTab[]) => void) => Promise<RawTab[]> | void;
    sendMessage: (tabId: number, msg: unknown, cb?: (res: unknown) => void) => Promise<unknown> | void;
  };
  commands?: {
    onCommand: { addListener: (fn: (command: string) => void) => void };
  };
  action?: RawActionApi;
  browserAction?: RawActionApi;
}

const g = globalThis as unknown as { browser?: RawExtensionApi; chrome?: RawExtensionApi };
const usePromise = Boolean(g.browser?.runtime?.id);
export const ext: RawExtensionApi = (usePromise ? g.browser : g.chrome)!;

function call<T>(p: () => Promise<T> | void, c: (cb: (res: T) => void) => void): Promise<T> {
  if (usePromise) {
    try {
      return Promise.resolve(p() as Promise<T>);
    } catch (e) {
      return Promise.reject(e);
    }
  }
  return new Promise<T>((resolve, reject) => {
    try {
      c((res) => {
        const err = ext?.runtime?.lastError;
        if (err) reject(new Error(err.message || 'API error'));
        else resolve(res);
      });
    } catch (e) {
      reject(e);
    }
  });
}

export const storageGet = (key: string): Promise<Record<string, unknown>> =>
  call(() => ext.storage.local.get(key), (cb) => ext.storage.local.get(key, cb));

export const storageSet = (items: Record<string, unknown>): Promise<void> =>
  call(() => ext.storage.local.set(items), (cb) => ext.storage.local.set(items, cb));

export const queryActiveTab = (): Promise<RawTab | null> =>
  ext?.tabs
    ? call<RawTab[]>(
        () => ext.tabs!.query({ active: true, currentWindow: true }),
        (cb) => ext.tabs!.query({ active: true, currentWindow: true }, cb),
      ).then((t) => t?.[0] ?? null)
    : Promise.resolve(null);

export const sendTabMessage = <T = unknown>(tabId: number, msg: unknown): Promise<T> =>
  ext?.tabs
    ? call<T>(
        () => ext.tabs!.sendMessage(tabId, msg) as Promise<T>,
        (cb) => ext.tabs!.sendMessage(tabId, msg, cb as (r: unknown) => void),
      )
    : Promise.reject(new Error('No tabs API'));

export const sendRuntimeMessage = <T = unknown>(msg: unknown): Promise<T> =>
  call<T>(
    () => ext.runtime.sendMessage(msg) as Promise<T>,
    (cb) => ext.runtime.sendMessage(msg, cb as (r: unknown) => void),
  );

export function onRuntimeMessage(
  handler: (msg: unknown, sender: RawMessageSender) => unknown | Promise<unknown> | void,
): void {
  ext?.runtime?.onMessage?.addListener((msg, sender, sendResponse) => {
    const res = handler(msg, sender);
    if (res === undefined) return false;
    if (res && typeof (res as Promise<unknown>).then === 'function') {
      (res as Promise<unknown>).then(sendResponse, () => sendResponse(undefined));
      return true;
    }
    sendResponse(res);
    return false;
  });
}

export async function setTabBadge(
  tabId: number,
  text: string,
  bgColor?: string,
  textColor?: string,
): Promise<void> {
  const action = ext?.action ?? ext?.browserAction;
  if (!action) return;
  try {
    await call<void>(() => action.setBadgeText({ tabId, text }), (cb) => action.setBadgeText({ tabId, text }, cb));
    if (text && bgColor) {
      await call<void>(
        () => action.setBadgeBackgroundColor({ tabId, color: bgColor }),
        (cb) => action.setBadgeBackgroundColor({ tabId, color: bgColor }, cb),
      );
    }
    if (text && textColor && typeof action.setBadgeTextColor === 'function') {
      await call<void>(
        () => action.setBadgeTextColor!({ tabId, color: textColor }),
        (cb) => action.setBadgeTextColor!({ tabId, color: textColor }, cb),
      );
    }
  } catch {
    // Tab closed or optional API unsupported
  }
}
