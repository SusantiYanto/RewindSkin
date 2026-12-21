export type EraId = '1920' | '1970' | '1983' | '1989' | '1995' | '2000' | 'eink';
export type CrtColor = 'green' | 'amber';
export type ScopeMode = 'site' | 'global';

export interface SkinConfig {
  enabled: boolean;
  era: EraId;
  intensity: number;
  preserveMedia: boolean;
  keepFont: boolean;
  crtBezel: boolean;
  crtColor: CrtColor;
}

export interface SiteConfig {
  enabled: boolean;
  era: EraId;
  intensity: number;
  preserveMedia: boolean;
  keepFont: boolean;
  crtBezel: boolean;
  crtColor?: CrtColor;
}

export interface StorageSchema {
  global: SkinConfig;
  sites: Record<string, SiteConfig>;
}

export interface EraMeta {
  id: EraId;
  badge: string;
  accent: string;
  badgeText: string;
}

export const ERA_ORDER: readonly EraId[] = ['1920', '1970', '1983', '1989', '1995', '2000', 'eink'];

export const ERA_META: Record<EraId, EraMeta> = {
  '1920': { id: '1920', badge: '20', accent: '#E3C088', badgeText: '#1E1B18' },
  '1970': { id: '1970', badge: '70', accent: '#3B82C4', badgeText: '#FFFFFF' },
  '1983': { id: '1983', badge: '83', accent: '#33FF66', badgeText: '#070B07' },
  '1989': { id: '1989', badge: '89', accent: '#8BAC0F', badgeText: '#0F380F' },
  '1995': { id: '1995', badge: '95', accent: '#008080', badgeText: '#FFFFFF' },
  '2000': { id: '2000', badge: 'Y2K', accent: '#5BA4E6', badgeText: '#091E36' },
  eink: { id: 'eink', badge: 'INK', accent: '#E4E4DF', badgeText: '#111111' },
};

export const DEFAULT_GLOBAL_CONFIG: SkinConfig = {
  enabled: false,
  era: '1983',
  intensity: 65,
  preserveMedia: true,
  keepFont: false,
  crtBezel: false,
  crtColor: 'green',
};

export type RuntimeMessage =
  | { type: 'APPLY_CONFIG'; config: SkinConfig }
  | { type: 'PREVIEW_INTENSITY'; intensity: number }
  | { type: 'PING' }
  | { type: 'SYNC_BADGE'; config: SkinConfig };
