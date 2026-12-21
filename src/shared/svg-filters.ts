import type { CrtColor, EraId } from './types';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFS_ID = 'rewindskin-svg-defs';
const DMG_FILTER_ID = 'rewindskin-dmg-filter';
const HOST_ID = 'rewindskin-host';

export interface OverlayOptions {
  era: EraId;
  crtColor: CrtColor;
  invert: boolean;
  preserveMedia: boolean;
  crtBezel: boolean;
}

function elSvg(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

export function resolveSvgFilterUrl(filterId: string): string {
  const hasBase = Boolean(document.querySelector('base[href]'));
  if (hasBase) {
    const docUrl = window.location.href.split('#')[0];
    return `url("${docUrl}#${filterId}")`;
  }
  return `url(#${filterId})`;
}

export function mountDmgSvgDefs(): void {
  document.documentElement.style.setProperty('--rs-dmg-filter', resolveSvgFilterUrl(DMG_FILTER_ID));
  if (document.getElementById(DEFS_ID)) return;

  const svg = elSvg('svg', { id: DEFS_ID, 'aria-hidden': 'true', focusable: 'false' });
  svg.style.cssText = 'position:fixed;width:0;height:0;opacity:0;pointer-events:none;overflow:hidden;';

  const defs = elSvg('defs', {});
  const filter = elSvg('filter', {
    id: DMG_FILTER_ID,
    'color-interpolation-filters': 'sRGB',
  });

  const gray = elSvg('feColorMatrix', {
    type: 'matrix',
    values:
      '0.2126 0.7152 0.0722 0 0 ' +
      '0.2126 0.7152 0.0722 0 0 ' +
      '0.2126 0.7152 0.0722 0 0 ' +
      '0 0 0 1 0',
  });

  const transfer = elSvg('feComponentTransfer', {});
  transfer.appendChild(elSvg('feFuncR', { type: 'discrete', tableValues: '0.0588 0.1882 0.5451 0.6078' }));
  transfer.appendChild(elSvg('feFuncG', { type: 'discrete', tableValues: '0.2196 0.3843 0.6745 0.7373' }));
  transfer.appendChild(elSvg('feFuncB', { type: 'discrete', tableValues: '0.0588 0.1882 0.0588 0.0588' }));

  filter.appendChild(gray);
  filter.appendChild(transfer);
  defs.appendChild(filter);
  svg.appendChild(defs);
  document.documentElement.appendChild(svg);
}

export function unmountDmgSvgDefs(): void {
  document.documentElement.style.removeProperty('--rs-dmg-filter');
  document.getElementById(DEFS_ID)?.remove();
}

function buildOverlayCss({ era, crtColor, invert, preserveMedia, crtBezel }: OverlayOptions): string {
  const I = 'var(--rs-intensity,.65)';
  const Z = 'z-index:214748364';
  const grid = (rgba: string, sz: number) =>
    `background-image:linear-gradient(to right,${rgba} 1px,transparent 1px),linear-gradient(to bottom,${rgba} 1px,transparent 1px);background-size:${sz}px ${sz}px`;

  let css = `:host{display:contents!important}.l{position:fixed;inset:0;pointer-events:none}.bf{${Z}3}.t,.t2{${Z}4}.g,.bp,.s,.d{${Z}5}.v,.w,.y2{${Z}6}`;

  const f: string[] = [];
  if (invert) f.push('invert(1) hue-rotate(180deg)');
  if (!preserveMedia) {
    if (era === '1970') f.push('grayscale(1) contrast(1.18)');
    else if (era === '1983') f.push('grayscale(1) contrast(1.14) brightness(.95)');
    else if (era === '1989') f.push('grayscale(1) contrast(1.32) brightness(1.02)');
    else if (era === 'eink') f.push('grayscale(1) contrast(1.18) brightness(1.02)');
  }
  if (f.length) {
    const s = f.join(' ');
    css += `.bf{-webkit-backdrop-filter:${s};backdrop-filter:${s}}`;
  }

  if (era === '1920') {
    css +=
      `.t{background:rgba(244,236,216,${preserveMedia ? .68 : .94});mix-blend-mode:multiply}` +
      `.g{width:100%;height:100%;display:block;opacity:calc(${I}*.22);mix-blend-mode:multiply}` +
      `.v{background:radial-gradient(ellipse,transparent 56%,rgba(74,67,56,calc(${I}*.3)) 100%)}`;
  } else if (era === '1970') {
    if (!preserveMedia) css += '.t{background:#0d3b66;mix-blend-mode:screen}';
    css += `.bp{${grid(`rgba(255,255,255,calc(${I}*.12))`, 24)}}.v{box-shadow:inset 0 0 calc(${I}*42px) rgba(4,20,38,.48)}`;
  } else if (era === '1983') {
    const amber = crtColor === 'amber';
    if (!preserveMedia) css += `.t{background:${amber ? '#ffb000' : '#33ff66'};mix-blend-mode:multiply}`;
    css +=
      `.s{background:repeating-linear-gradient(to bottom,transparent 0 2px,rgba(0,0,0,calc(${I}*.34)) 2px 4px)}` +
      `.v{background:radial-gradient(ellipse,rgba(${amber ? '255,176,0' : '51,255,102'},calc(${I}*.05)) 0%,transparent 62%,rgba(0,0,0,calc(${I}*.58)) 100%)}`;
  } else if (era === '1989') {
    if (!preserveMedia) css += '.t{background:#94b608;mix-blend-mode:multiply}.t2{background:#0f380f;mix-blend-mode:screen}';
    css += `.d{${grid(`rgba(15,56,15,calc(${I}*.16))`, 3)}}.v{box-shadow:inset 0 0 calc(${I}*34px) rgba(15,56,15,.34)}`;
  } else if (era === '1995') {
    css += `.w{box-shadow:inset 2px 2px 0 rgba(255,255,255,calc(${I}*.8)),inset -2px -2px 0 rgba(128,128,128,calc(${I}*.8))}`;
  } else if (era === '2000') {
    css +=
      `.t{background:rgba(218,234,252,calc(${I}*.45));mix-blend-mode:multiply}` +
      `.y2{background:linear-gradient(180deg,rgba(255,255,255,calc(${I}*.22)),transparent 16%),radial-gradient(ellipse,transparent 65%,rgba(36,88,150,calc(${I}*.2)) 100%)}`;
  } else {
    css +=
      `.t{background:rgba(244,244,238,${preserveMedia ? .52 : .85});mix-blend-mode:multiply}` +
      `.g{width:100%;height:100%;display:block;opacity:calc(${I}*.11);mix-blend-mode:multiply}`;
  }

  if (crtBezel) {
    css += `.bz{position:fixed;inset:-14px;border:14px solid #101012;border-radius:36px;pointer-events:none;${Z}7;box-shadow:inset 0 0 0 2px rgba(255,255,255,.08),inset 0 0 calc(16px + ${I}*28px) rgba(0,0,0,.75),0 0 0 999px #101012}`;
  }

  return css;
}

function buildPaperGrainSvg(baseFrequency: string): SVGElement {
  const svg = elSvg('svg', { class: 'l g', 'aria-hidden': 'true', preserveAspectRatio: 'none' });
  const defs = elSvg('defs', {});
  const filter = elSvg('filter', { id: 'rs-paper-noise' });
  filter.appendChild(
    elSvg('feTurbulence', { type: 'fractalNoise', baseFrequency, numOctaves: '3', stitchTiles: 'stitch' }),
  );
  filter.appendChild(elSvg('feColorMatrix', { type: 'saturate', values: '0' }));
  defs.appendChild(filter);
  svg.appendChild(defs);
  svg.appendChild(elSvg('rect', { width: '100%', height: '100%', filter: 'url(#rs-paper-noise)' }));
  return svg;
}

export function mountEraOverlay(opts: OverlayOptions): void {
  const { era, crtColor, invert, preserveMedia, crtBezel } = opts;
  let host = document.getElementById(HOST_ID);
  const sig = `${era}:${crtColor}:${invert ? 1 : 0}:${preserveMedia ? 1 : 0}:${crtBezel ? 1 : 0}`;
  if (host && host.getAttribute('data-rs-sig') === sig) return;

  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'display:contents!important;';
    document.documentElement.appendChild(host);
  }

  host.setAttribute('data-rs-sig', sig);
  const root: ShadowRoot | HTMLElement =
    host.shadowRoot ?? (typeof host.attachShadow === 'function' ? host.attachShadow({ mode: 'open' }) : host);

  while (root.firstChild) root.removeChild(root.firstChild);

  const style = document.createElement('style');
  style.textContent = buildOverlayCss(opts);
  root.appendChild(style);

  const div = (cls: string) => {
    const el = document.createElement('div');
    el.className = `l ${cls}`;
    return el;
  };

  const hasBackdrop =
    invert || ((era === '1970' || era === '1983' || era === '1989' || era === 'eink') && !preserveMedia);
  if (hasBackdrop) root.appendChild(div('bf'));

  if (era === '1920') {
    root.appendChild(div('t'));
    root.appendChild(buildPaperGrainSvg('0.75'));
    root.appendChild(div('v'));
  } else if (era === '1970') {
    if (!preserveMedia) root.appendChild(div('t'));
    root.appendChild(div('bp'));
    root.appendChild(div('v'));
  } else if (era === '1983') {
    if (!preserveMedia) root.appendChild(div('t'));
    root.appendChild(div('s'));
    root.appendChild(div('v'));
  } else if (era === '1989') {
    if (!preserveMedia) {
      root.appendChild(div('t'));
      root.appendChild(div('t2'));
    }
    root.appendChild(div('d'));
    root.appendChild(div('v'));
  } else if (era === '1995') {
    root.appendChild(div('w'));
  } else if (era === '2000') {
    root.appendChild(div('t'));
    root.appendChild(div('y2'));
  } else {
    root.appendChild(div('t'));
    root.appendChild(buildPaperGrainSvg('0.95'));
  }

  if (crtBezel) {
    const bz = document.createElement('div');
    bz.className = 'bz';
    root.appendChild(bz);
  }
}

export function unmountEraOverlay(): void {
  document.getElementById(HOST_ID)?.remove();
}
