import {
  ext,
  onRuntimeMessage,
  queryActiveTab,
  sendTabMessage,
  setTabBadge,
} from '../shared/ext';
import {
  extractHostname,
  getNextEra,
  getStorageState,
  resolveConfigForSite,
  saveStorageState,
} from '../shared/storage';
import { ERA_META, type RuntimeMessage, type SkinConfig } from '../shared/types';

async function syncTabBadge(tabId: number, config: SkinConfig): Promise<void> {
  if (!config.enabled) {
    await setTabBadge(tabId, '');
    return;
  }
  const meta = ERA_META[config.era];
  const bg = config.era === '1983' && config.crtColor === 'amber' ? '#FFB000' : meta.accent;
  await setTabBadge(tabId, meta.badge, bg, meta.badgeText);
}

async function resolveActiveTab(): Promise<{ tabId: number; hostname: string } | null> {
  const tab = await queryActiveTab();
  if (!tab || tab.id === undefined) return null;

  const fromUrl = extractHostname(tab.url);
  if (fromUrl) return { tabId: tab.id, hostname: fromUrl };

  try {
    const res = await sendTabMessage<{ ok?: boolean; hostname?: string }>(tab.id, {
      type: 'PING',
    } satisfies RuntimeMessage);
    if (res?.ok && res.hostname) return { tabId: tab.id, hostname: res.hostname };
  } catch {
    // Protected internal browser page
  }

  return null;
}

async function handleCommand(command: string): Promise<void> {
  if (command !== 'toggle-skin' && command !== 'cycle-era') return;

  const target = await resolveActiveTab();
  if (!target) return;

  const state = await getStorageState();
  const current = resolveConfigForSite(state, target.hostname);

  const nextConfig: SkinConfig =
    command === 'toggle-skin'
      ? { ...current, enabled: !current.enabled }
      : {
          ...current,
          enabled: true,
          era: current.enabled ? getNextEra(current.era) : current.era,
        };

  state.sites[target.hostname] = { ...nextConfig };
  await saveStorageState(state);
  await syncTabBadge(target.tabId, nextConfig);

  try {
    await sendTabMessage(target.tabId, {
      type: 'APPLY_CONFIG',
      config: nextConfig,
    } satisfies RuntimeMessage);
  } catch {
    // Content script unavailable on restricted page
  }
}

ext?.commands?.onCommand?.addListener((command) => {
  void handleCommand(command);
});

onRuntimeMessage((message, sender) => {
  if (!message || typeof message !== 'object') return undefined;
  const msg = message as RuntimeMessage;
  if (msg.type === 'SYNC_BADGE' && sender.tab?.id !== undefined) {
    void syncTabBadge(sender.tab.id, msg.config);
  }
  return undefined;
});
