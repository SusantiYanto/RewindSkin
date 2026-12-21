import { ext, queryActiveTab, sendTabMessage } from '../shared/ext';
import {
  STORAGE_KEY,
  extractHostname,
  getStorageState,
  normalizeDomainInput,
  resolveConfigForSite,
  sanitizeStorageState,
  saveStorageState,
} from '../shared/storage';
import {
  ERA_META,
  ERA_ORDER,
  type CrtColor,
  type EraId,
  type RuntimeMessage,
  type ScopeMode,
  type SkinConfig,
  type StorageSchema,
} from '../shared/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const ERA_CARDS: readonly [EraId, string, string, string][] = [
  ['1920', '1920', 'Koran', 'Broadsheet'],
  ['1970', '1970', 'Blueprint', 'Architect'],
  ['1983', '1983', 'Terminal', 'Phosphor CRT'],
  ['1989', '1989', 'GameBoy', '4-Color DMG'],
  ['1995', '1995', 'Classic 95', 'Bevel Web UI'],
  ['2000', '2000', 'Y2K Gloss', 'Cyber 2000'],
  ['eink', 'E-INK', 'Paper Reader', 'Glare-Free Matte Monochrome'],
];

const consoleEl = document.querySelector<HTMLElement>('.c')!;
const scopeGlobalBtn = $<HTMLButtonElement>('scope-global');
const scopeSiteBtn = $<HTMLButtonElement>('scope-site');
const domainLabel = $<HTMLSpanElement>('domain-label');
const resetSiteBtn = $<HTMLButtonElement>('reset-site-btn');
const powerToggle = $<HTMLButtonElement>('power-toggle');
const powerLabel = $<HTMLSpanElement>('power-label');
const fallbackBanner = $<HTMLDivElement>('fallback-banner');
const mainView = $<HTMLDivElement>('main-view');
const globalExcludeBar = $<HTMLDivElement>('global-exclude-bar');
const excludeSummary = $<HTMLSpanElement>('exclude-summary');
const quickExcludeBtn = $<HTMLButtonElement>('quick-exclude-btn');
const openRulesInline = $<HTMLButtonElement>('open-rules-inline');
const statusToast = $<HTMLSpanElement>('status-toast');
const eraGrid = $<HTMLDivElement>('era-grid');
const intensitySlider = $<HTMLInputElement>('intensity-slider');
const intensityValue = $<HTMLSpanElement>('intensity-value');
const preserveMediaInput = $<HTMLInputElement>('preserve-media');
const keepFontInput = $<HTMLInputElement>('keep-font');
const crtBezelInput = $<HTMLInputElement>('crt-bezel');
const rulesView = $<HTMLElement>('rules-view');
const closeRulesBtn = $<HTMLButtonElement>('close-rules-btn');
const excludeForm = $<HTMLFormElement>('exclude-form');
const excludeInput = $<HTMLInputElement>('exclude-input');
const rulesList = $<HTMLUListElement>('rules-list');
const rulesEmpty = $<HTMLDivElement>('rules-empty');
const rulesBtn = $<HTMLButtonElement>('rules-btn');
const shortcutHint = $<HTMLSpanElement>('shortcut-hint');
const shortcutKbd = $<HTMLElement>('shortcut-kbd');

let eraCardEls: HTMLElement[] = [];
let crtGreenBtn!: HTMLButtonElement;
let crtAmberBtn!: HTMLButtonElement;

let state: StorageSchema;
let activeTabId: number | null = null;
let activeHostname: string | null = null;
let isSupportedPage = false;
let needsTabReload = false;
let scope: ScopeMode = 'site';
let showRulesPanel = false;
let saveDebounceTimer: number | undefined;
let pendingIntensity: number | null = null;
let toastTimer: number | undefined;

function buildSwatch(era: EraId): HTMLElement {
  const sw = el('span', `sw sw-${era}`);
  sw.setAttribute('aria-hidden', 'true');
  if (era === '1920') {
    sw.append(el('span', '', 'Aa'), el('i'));
  } else if (era === '1983') {
    sw.textContent = '>_';
  } else if (era === '1989') {
    sw.append(el('i'), el('i'), el('i'), el('i'));
  } else if (era === '1995') {
    sw.append(el('i'), el('b'));
  } else if (era === 'eink') {
    sw.append(el('i'), el('i'));
  }
  return sw;
}

function buildEraCards(): void {
  eraCardEls = ERA_CARDS.map(([id, tag, name, sub]) => {
    const card = el('div', id === 'eink' ? 'ec ew' : 'ec');
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', 'false');
    card.dataset.era = id;
    card.tabIndex = -1;

    if (id === 'eink') {
      const left = el('div', 'ewl');
      const txt = el('div');
      txt.append(el('div', 'en', name), el('div', 'esub', sub));
      left.append(el('span', 'ey', tag), txt);
      card.append(left, buildSwatch(id));
    } else if (id === '1983') {
      const top = el('div', 'et');
      const ct = el('div', 'ct');
      const mk = (c: CrtColor, lbl: string) => {
        const b = el('button', 'cp', lbl);
        b.type = 'button';
        b.dataset.crtBtn = c;
        b.title = c === 'green' ? 'Green Phosphor' : 'Amber Phosphor';
        return b;
      };
      crtGreenBtn = mk('green', 'G');
      crtAmberBtn = mk('amber', 'A');
      ct.append(crtGreenBtn, crtAmberBtn);
      top.append(el('span', 'ey', tag), ct);

      const row = el('div', 'er');
      const txt = el('div');
      txt.append(el('div', 'en', name), el('div', 'esub', sub));
      row.append(buildSwatch(id), txt);
      card.append(top, row);
    } else {
      const top = el('div', 'et');
      top.append(el('span', 'ey', tag), buildSwatch(id));
      card.append(top, el('div', 'en', name), el('div', 'esub', sub));
    }

    eraGrid.appendChild(card);
    return card;
  });
}

function showToast(message: string): void {
  statusToast.textContent = message;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    statusToast.textContent = '';
  }, 1800);
}

function getDisplayedConfig(): SkinConfig {
  return scope === 'global' || !activeHostname ? { ...state.global } : resolveConfigForSite(state, activeHostname);
}

function updateSliderFill(val: number): void {
  intensitySlider.style.setProperty('--pct', `${val}%`);
  intensityValue.textContent = `${val}%`;
}

function renderRulesList(): void {
  const entries = Object.entries(state.sites).sort(([a], [b]) => a.localeCompare(b));
  rulesBtn.textContent = `Sites (${entries.length})`;
  rulesList.textContent = '';
  rulesEmpty.hidden = entries.length > 0;

  for (const [host, cfg] of entries) {
    const li = el('li', 'ri');
    const hostEl = el('span', 'rhost', host);
    hostEl.title = host;

    const actions = el('div', 'ra');
    const toggleBtn = el('button', `rb ${cfg.enabled ? 'on' : 'off'}`, cfg.enabled ? `ON·${ERA_META[cfg.era].badge}` : 'OFF');
    toggleBtn.type = 'button';
    toggleBtn.title = cfg.enabled ? 'Disable on this site' : 'Enable on this site';
    toggleBtn.addEventListener('click', () => void toggleSiteRule(host));

    const delBtn = el('button', 'rd', '×');
    delBtn.type = 'button';
    delBtn.title = 'Remove custom rule';
    delBtn.addEventListener('click', () => void deleteSiteRule(host));

    actions.append(toggleBtn, delBtn);
    li.append(hostEl, actions);
    rulesList.appendChild(li);
  }
}

function render(): void {
  const cfg = getDisplayedConfig();

  consoleEl.dataset.era = cfg.era;
  consoleEl.dataset.enabled = String(cfg.enabled);
  consoleEl.dataset.crt = cfg.crtColor;

  scopeGlobalBtn.classList.toggle('on', scope === 'global');
  scopeGlobalBtn.setAttribute('aria-selected', String(scope === 'global'));
  scopeSiteBtn.classList.toggle('on', scope === 'site');
  scopeSiteBtn.setAttribute('aria-selected', String(scope === 'site'));
  scopeSiteBtn.disabled = !isSupportedPage;

  if (!isSupportedPage) {
    domainLabel.textContent = 'global defaults';
    resetSiteBtn.hidden = true;
    fallbackBanner.textContent = 'Protected browser page — editing Global defaults.';
    fallbackBanner.hidden = false;
  } else if (scope === 'global') {
    domainLabel.textContent = 'all websites';
    resetSiteBtn.hidden = true;
    fallbackBanner.hidden = true;
  } else {
    domainLabel.textContent = activeHostname ?? 'current site';
    domainLabel.title = activeHostname ?? '';
    resetSiteBtn.hidden = !Boolean(activeHostname && state.sites[activeHostname]);
    fallbackBanner.textContent = 'Reload this tab once to activate RewindSkin.';
    fallbackBanner.hidden = !needsTabReload;
  }

  powerToggle.setAttribute('aria-checked', String(cfg.enabled));
  powerLabel.textContent = cfg.enabled ? 'ON' : 'OFF';

  mainView.hidden = showRulesPanel;
  rulesView.hidden = !showRulesPanel;

  const disabledCount = Object.values(state.sites).filter((s) => !s.enabled).length;
  globalExcludeBar.hidden = scope !== 'global';
  if (scope === 'global') {
    excludeSummary.textContent =
      disabledCount > 0 ? `${disabledCount} excluded site${disabledCount > 1 ? 's' : ''}` : 'Active on all websites';
    const currentExcluded = Boolean(activeHostname && !resolveConfigForSite(state, activeHostname).enabled);
    quickExcludeBtn.hidden = !isSupportedPage || !activeHostname || currentExcluded;
    quickExcludeBtn.textContent = 'Exclude this';
  }

  for (const card of eraCardEls) {
    const sel = card.dataset.era === cfg.era;
    card.classList.toggle('sel', sel);
    card.setAttribute('aria-checked', String(sel));
    card.tabIndex = sel ? 0 : -1;
  }

  crtGreenBtn.classList.toggle('on', cfg.crtColor === 'green');
  crtAmberBtn.classList.toggle('on', cfg.crtColor === 'amber');

  intensitySlider.value = String(cfg.intensity);
  updateSliderFill(cfg.intensity);
  preserveMediaInput.checked = cfg.preserveMedia;
  keepFontInput.checked = cfg.keepFont;
  crtBezelInput.checked = cfg.crtBezel;

  renderRulesList();
}

async function sendToActiveTab(message: RuntimeMessage): Promise<void> {
  if (activeTabId === null || !isSupportedPage || needsTabReload) return;
  try {
    await sendTabMessage(activeTabId, message);
  } catch {
    // Restricted or closed tab
  }
}

async function syncActiveTab(): Promise<void> {
  await sendToActiveTab({ type: 'APPLY_CONFIG', config: resolveConfigForSite(state, activeHostname) });
}

async function commitConfigPatch(patch: Partial<SkinConfig>, push = true, redraw = true): Promise<void> {
  const next: SkinConfig = { ...getDisplayedConfig(), ...patch };
  if (scope === 'global' || !activeHostname) state.global = { ...next };
  else state.sites[activeHostname] = { ...next };

  if (redraw) render();
  if (push) await syncActiveTab();
  await saveStorageState(state);
}

async function excludeDomain(host: string): Promise<void> {
  state.sites[host] = { ...(state.sites[host] ?? state.global), enabled: false };
  await saveStorageState(state);
  render();
  await syncActiveTab();
  showToast(`Disabled ${host}`);
}

async function toggleSiteRule(host: string): Promise<void> {
  const existing = state.sites[host];
  if (!existing) return;
  state.sites[host] = { ...existing, enabled: !existing.enabled };
  await saveStorageState(state);
  render();
  await syncActiveTab();
}

async function deleteSiteRule(host: string): Promise<void> {
  if (!state.sites[host]) return;
  delete state.sites[host];
  await saveStorageState(state);
  render();
  await syncActiveTab();
}

function flushPendingIntensity(): void {
  if (pendingIntensity === null) return;
  const val = pendingIntensity;
  pendingIntensity = null;
  window.clearTimeout(saveDebounceTimer);
  void commitConfigPatch({ intensity: val }, false, false);
}

async function detectActiveTab(): Promise<void> {
  try {
    const tab = await queryActiveTab();
    if (!tab || tab.id === undefined) {
      scope = 'global';
      return;
    }

    activeTabId = tab.id;
    const hostFromUrl = extractHostname(tab.url);
    if (tab.url && !hostFromUrl) {
      scope = 'global';
      return;
    }

    try {
      const res = await sendTabMessage<{ ok?: boolean; hostname?: string }>(tab.id, { type: 'PING' } satisfies RuntimeMessage);
      if (res?.ok && (res.hostname || hostFromUrl)) {
        activeHostname = res.hostname ?? hostFromUrl;
        isSupportedPage = true;
        return;
      }
    } catch {
      // Tab opened before install or restricted
    }

    if (hostFromUrl) {
      activeHostname = hostFromUrl;
      isSupportedPage = true;
      needsTabReload = true;
    } else {
      scope = 'global';
    }
  } catch {
    scope = 'global';
  }
}

function bindEvents(): void {
  scopeGlobalBtn.addEventListener('click', () => {
    if (scope === 'global') return;
    flushPendingIntensity();
    scope = 'global';
    render();
  });

  scopeSiteBtn.addEventListener('click', () => {
    if (!isSupportedPage || scope === 'site') return;
    flushPendingIntensity();
    scope = 'site';
    render();
  });

  powerToggle.addEventListener('click', () => {
    flushPendingIntensity();
    void commitConfigPatch({ enabled: !getDisplayedConfig().enabled });
  });

  resetSiteBtn.addEventListener('click', async () => {
    if (!activeHostname || !state.sites[activeHostname]) return;
    flushPendingIntensity();
    await deleteSiteRule(activeHostname);
    showToast('Reset to global');
  });

  const toggleRules = (open: boolean) => {
    flushPendingIntensity();
    showRulesPanel = open;
    render();
    if (open) excludeInput.focus();
  };

  rulesBtn.addEventListener('click', () => toggleRules(!showRulesPanel));
  openRulesInline.addEventListener('click', () => toggleRules(true));
  closeRulesBtn.addEventListener('click', () => toggleRules(false));

  quickExcludeBtn.addEventListener('click', () => {
    if (activeHostname) void excludeDomain(activeHostname);
  });

  excludeForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const host = normalizeDomainInput(excludeInput.value);
    if (!host) return excludeInput.focus();
    excludeInput.value = '';
    void excludeDomain(host);
  });

  const selectEra = (era: EraId) => {
    flushPendingIntensity();
    void commitConfigPatch({ era, enabled: true });
  };

  for (const card of eraCardEls) {
    card.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('.cp')) return;
      selectEra(card.dataset.era as EraId);
    });

    card.addEventListener('keydown', (ev) => {
      const idx = ERA_ORDER.indexOf(card.dataset.era as EraId);
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        selectEra(ERA_ORDER[idx]);
      } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        const next = (idx + 1) % ERA_ORDER.length;
        eraCardEls[next]?.focus();
        selectEra(ERA_ORDER[next]);
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        const prev = (idx - 1 + ERA_ORDER.length) % ERA_ORDER.length;
        eraCardEls[prev]?.focus();
        selectEra(ERA_ORDER[prev]);
      }
    });
  }

  const setCrt = (crtColor: CrtColor) => (ev: Event) => {
    ev.stopPropagation();
    flushPendingIntensity();
    void commitConfigPatch({ era: '1983', crtColor, enabled: true });
  };
  crtGreenBtn.addEventListener('click', setCrt('green'));
  crtAmberBtn.addEventListener('click', setCrt('amber'));

  intensitySlider.addEventListener('input', () => {
    const val = Number(intensitySlider.value);
    pendingIntensity = val;
    updateSliderFill(val);
    if (scope === 'site' || !activeHostname || !state.sites[activeHostname]) {
      void sendToActiveTab({ type: 'PREVIEW_INTENSITY', intensity: val });
    }
    window.clearTimeout(saveDebounceTimer);
    saveDebounceTimer = window.setTimeout(flushPendingIntensity, 100);
  });

  intensitySlider.addEventListener('change', flushPendingIntensity);
  window.addEventListener('pagehide', flushPendingIntensity);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingIntensity();
  });

  preserveMediaInput.addEventListener('change', () => {
    flushPendingIntensity();
    void commitConfigPatch({ preserveMedia: preserveMediaInput.checked });
  });
  keepFontInput.addEventListener('change', () => {
    flushPendingIntensity();
    void commitConfigPatch({ keepFont: keepFontInput.checked });
  });
  crtBezelInput.addEventListener('change', () => {
    flushPendingIntensity();
    void commitConfigPatch({ crtBezel: crtBezelInput.checked });
  });

  ext?.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes[STORAGE_KEY] || pendingIntensity !== null) return;
    state = sanitizeStorageState(changes[STORAGE_KEY].newValue);
    render();
  });
}

async function init(): Promise<void> {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  if (/mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform || navigator.platform || navigator.userAgent)) {
    shortcutKbd.textContent = '⌥⇧R';
    shortcutHint.title = 'Toggle: ⌥⇧R • Cycle: ⌥⇧E';
  }
  buildEraCards();
  state = await getStorageState();
  await detectActiveTab();
  bindEvents();
  render();
}

void init();
