import { ext, onRuntimeMessage, sendRuntimeMessage } from '../shared/ext';
import {
  STORAGE_KEY,
  getStorageState,
  resolveConfigForSite,
  sanitizeSkinConfig,
  sanitizeStorageState,
} from '../shared/storage';
import {
  mountDmgSvgDefs,
  mountEraOverlay,
  unmountDmgSvgDefs,
  unmountEraOverlay,
} from '../shared/svg-filters';
import type { EraId, RuntimeMessage, SkinConfig } from '../shared/types';

const SESSION_CACHE_KEY = '__rewindskin_cache_v1';

let activeConfig: SkinConfig | null = null;
let lastSignature = '';

function readSessionCache(): SkinConfig | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    return raw ? sanitizeSkinConfig(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeSessionCache(config: SkinConfig): void {
  try {
    if (config.enabled) {
      window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(config));
    } else {
      window.sessionStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

function parseRgbLuminance(color: string): number | null {
  const m = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?/);
  if (!m) return null;
  const alpha = m[4] !== undefined ? Number(m[4]) : 1;
  if (alpha < 0.15) return null;
  return 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
}

function detectPageIsDark(): boolean {
  const root = document.documentElement;
  if (!root || typeof window.getComputedStyle !== 'function') return false;

  const prevEra = root.getAttribute('data-rewindskin');
  if (prevEra !== null) root.removeAttribute('data-rewindskin');

  let isDark = false;
  try {
    let lum: number | null = null;
    for (const el of [document.body, root]) {
      if (!el) continue;
      lum = parseRgbLuminance(window.getComputedStyle(el).backgroundColor);
      if (lum !== null) break;
    }

    if (lum !== null) {
      isDark = lum < 128;
    } else {
      const cs = window.getComputedStyle(root).colorScheme || '';
      isDark = cs.includes('dark') && !cs.includes('light');
    }
  } catch {
    isDark = false;
  } finally {
    if (prevEra !== null) root.setAttribute('data-rewindskin', prevEra);
  }

  return isDark;
}

function needsOpticalInvert(era: EraId, pageIsDark: boolean): boolean {
  const eraIsDark = era === '1983' || era === '1970';
  return eraIsDark !== pageIsDark;
}

function setIntensityVar(intensity: number): void {
  const normalized = Math.max(0, Math.min(100, intensity)) / 100;
  document.documentElement.style.setProperty('--rs-intensity', normalized.toFixed(3));
}

function applySkin(config: SkinConfig, forceRecheckTheme = false): void {
  const root = document.documentElement;
  if (!root) return;
  activeConfig = config;

  if (!config.enabled) {
    if (lastSignature === '0') return;
    lastSignature = '0';
    root.removeAttribute('data-rewindskin');
    root.removeAttribute('data-rs-crt');
    root.removeAttribute('data-rs-preserve-media');
    root.removeAttribute('data-rs-keep-font');
    root.removeAttribute('data-rs-invert');
    root.style.removeProperty('--rs-intensity');
    unmountEraOverlay();
    unmountDmgSvgDefs();
    return;
  }

  const pageIsDark = detectPageIsDark();
  const invert = needsOpticalInvert(config.era, pageIsDark);
  const sig = [
    1,
    config.era,
    config.intensity,
    config.preserveMedia ? 1 : 0,
    config.keepFont ? 1 : 0,
    config.crtBezel ? 1 : 0,
    config.crtColor,
    invert ? 1 : 0,
  ].join(':');
  if (!forceRecheckTheme && sig === lastSignature) return;
  lastSignature = sig;

  root.setAttribute('data-rewindskin', config.era);
  root.setAttribute('data-rs-preserve-media', String(config.preserveMedia));
  root.setAttribute('data-rs-keep-font', String(config.keepFont));
  root.setAttribute('data-rs-invert', String(invert));
  setIntensityVar(config.intensity);

  if (config.era === '1983') {
    root.setAttribute('data-rs-crt', config.crtColor);
  } else {
    root.removeAttribute('data-rs-crt');
  }

  if (config.era === '1989' && !config.preserveMedia) {
    mountDmgSvgDefs();
  } else {
    unmountDmgSvgDefs();
  }

  mountEraOverlay({
    era: config.era,
    crtColor: config.crtColor,
    invert,
    preserveMedia: config.preserveMedia,
    crtBezel: config.crtBezel,
  });
}

function notifyBadge(config: SkinConfig): void {
  const msg: RuntimeMessage = { type: 'SYNC_BADGE', config };
  void sendRuntimeMessage(msg).catch(() => {});
}

const win = window as unknown as { __rewindskinInit?: boolean };
if (!win.__rewindskinInit) {
  win.__rewindskinInit = true;
  const hostname = window.location.hostname.toLowerCase();

  const cached = readSessionCache();
  if (cached?.enabled) applySkin(cached);

  void getStorageState().then((state) => {
    const config = resolveConfigForSite(state, hostname);
    applySkin(config);
    writeSessionCache(config);
    notifyBadge(config);
  });

  const recheckTheme = () => {
    if (activeConfig?.enabled) applySkin(activeConfig, true);
  };
  if (typeof document.addEventListener === 'function') {
    document.addEventListener('DOMContentLoaded', recheckTheme, { once: true });
  }
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('load', recheckTheme, { once: true });
  }

  onRuntimeMessage((message) => {
    if (!message || typeof message !== 'object') return undefined;
    const msg = message as RuntimeMessage;

    if (msg.type === 'APPLY_CONFIG') {
      const config = sanitizeSkinConfig(msg.config);
      applySkin(config, true);
      writeSessionCache(config);
      notifyBadge(config);
      return { ok: true };
    }

    if (msg.type === 'PREVIEW_INTENSITY') {
      lastSignature = '';
      setIntensityVar(msg.intensity);
      return { ok: true };
    }

    if (msg.type === 'PING') {
      return { ok: true, hostname };
    }

    return undefined;
  });

  ext?.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes[STORAGE_KEY]) return;
    const nextState = sanitizeStorageState(changes[STORAGE_KEY].newValue);
    const config = resolveConfigForSite(nextState, hostname);
    applySkin(config, true);
    writeSessionCache(config);
    notifyBadge(config);
  });
}
