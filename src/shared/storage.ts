import { storageGet, storageSet } from './ext';
import {
  DEFAULT_GLOBAL_CONFIG,
  ERA_ORDER,
  type CrtColor,
  type EraId,
  type SiteConfig,
  type SkinConfig,
  type StorageSchema,
} from './types';

export const STORAGE_KEY = 'rewindskin_v1';

const VALID_ERAS = new Set<string>(ERA_ORDER);

// Browser extension stores & protected origins where browsers block content scripts
const RESTRICTED_HOSTS = new Set([
  'chromewebstore.google.com',
  'addons.mozilla.org',
  'accounts.firefox.com',
  'addons.opera.com',
]);

function clampIntensity(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function parseEra(value: unknown, fallback: EraId): EraId {
  return typeof value === 'string' && VALID_ERAS.has(value) ? (value as EraId) : fallback;
}

function parseCrtColor(value: unknown, fallback: CrtColor): CrtColor {
  return value === 'amber' || value === 'green' ? value : fallback;
}

export function sanitizeSkinConfig(raw: unknown, fallback: SkinConfig = DEFAULT_GLOBAL_CONFIG): SkinConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    era: parseEra(obj.era, fallback.era),
    intensity: clampIntensity(obj.intensity, fallback.intensity),
    preserveMedia: typeof obj.preserveMedia === 'boolean' ? obj.preserveMedia : fallback.preserveMedia,
    keepFont: typeof obj.keepFont === 'boolean' ? obj.keepFont : fallback.keepFont,
    crtBezel: typeof obj.crtBezel === 'boolean' ? obj.crtBezel : fallback.crtBezel,
    crtColor: parseCrtColor(obj.crtColor, fallback.crtColor),
  };
}

export function sanitizeStorageState(raw: unknown): StorageSchema {
  if (!raw || typeof raw !== 'object') {
    return { global: { ...DEFAULT_GLOBAL_CONFIG }, sites: {} };
  }

  const obj = raw as Record<string, unknown>;
  const global = sanitizeSkinConfig(obj.global, DEFAULT_GLOBAL_CONFIG);
  const sites: Record<string, SiteConfig> = {};

  if (obj.sites && typeof obj.sites === 'object') {
    for (const [host, cfg] of Object.entries(obj.sites as Record<string, unknown>)) {
      const cleanHost = host.trim().toLowerCase();
      if (!cleanHost || cleanHost.length > 253) continue;
      sites[cleanHost] = sanitizeSkinConfig(cfg, global);
    }
  }

  return { global, sites };
}

export async function getStorageState(): Promise<StorageSchema> {
  try {
    const result = await storageGet(STORAGE_KEY);
    return sanitizeStorageState(result?.[STORAGE_KEY]);
  } catch {
    return { global: { ...DEFAULT_GLOBAL_CONFIG }, sites: {} };
  }
}

export async function saveStorageState(state: StorageSchema): Promise<void> {
  await storageSet({ [STORAGE_KEY]: state });
}

export function isSupportedUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (RESTRICTED_HOSTS.has(host)) return false;
    if (host === 'chrome.google.com' && u.pathname.startsWith('/webstore')) return false;
    if (host === 'microsoftedge.microsoft.com' && u.pathname.startsWith('/addons')) return false;
    return true;
  } catch {
    return false;
  }
}

export function extractHostname(url?: string | null): string | null {
  if (!isSupportedUrl(url)) return null;
  try {
    return new URL(url!).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Normalizes user-typed domain or URL input (e.g. "https://www.YouTube.com/watch" or "github.com")
 * into a clean lowercase hostname for Site Rules Manager.
 */
export function normalizeDomainInput(input: string): string | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(withProto).hostname.toLowerCase();
    if (!host || host.length > 253 || !/^[a-z0-9.-]+$/.test(host)) return null;
    if (host !== 'localhost' && !host.includes('.')) return null;
    return host;
  } catch {
    return null;
  }
}

/**
 * Resolves effective config for a hostname:
 * 1. Exact host match (e.g., "en.wikipedia.org")
 * 2. Parent domain match (e.g., rule on "youtube.com" automatically covers "www.youtube.com" & "m.youtube.com"!)
 * 3. Fallback to global config
 */
export function resolveConfigForSite(state: StorageSchema, hostname: string | null): SkinConfig {
  if (hostname) {
    const h = hostname.toLowerCase();
    const direct = state.sites[h];
    if (direct) {
      return { ...direct, crtColor: direct.crtColor ?? state.global.crtColor };
    }
    // Check parent domains so excluding "youtube.com" also excludes "www.youtube.com" & "music.youtube.com"
    const parts = h.split('.');
    for (let i = 1; i < parts.length - 1; i++) {
      const parent = parts.slice(i).join('.');
      const parentRule = state.sites[parent];
      if (parentRule) {
        return { ...parentRule, crtColor: parentRule.crtColor ?? state.global.crtColor };
      }
    }
  }
  return { ...state.global };
}

export function getNextEra(current: EraId): EraId {
  return ERA_ORDER[(ERA_ORDER.indexOf(current) + 1) % ERA_ORDER.length];
}
