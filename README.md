<div align="center">

<img src="docs/images/hero-banner.svg" alt="RewindSkin v0.1.0 — Time-Travel Any Website in One Click" width="100%" />

<br />

[![Latest Release](https://img.shields.io/github/v/release/SusantiYanto/RewindSkin?style=for-the-badge&logo=github&label=Release&color=33FF66&labelColor=161618)](https://github.com/SusantiYanto/RewindSkin/releases/latest)
[![Browsers](https://img.shields.io/badge/Browsers-Chromium%20%7C%20Gecko%20%7C%20Safari-5AA9F0?style=for-the-badge&labelColor=161618)](https://susantiyanto.github.io/RewindSkin/)
[![Bundle Size](https://img.shields.io/badge/Size-%3C%2050%20KB%20Unzipped-E3C088?style=for-the-badge&labelColor=161618)](#performance--architecture)
[![License](https://img.shields.io/badge/License-MIT-A1A1AA?style=for-the-badge&labelColor=161618)](LICENSE)

<p>
  <strong>Time-travel any website in one click — ultra-lightweight, zero-runtime pure CSS/SVG, cross-browser &amp; cross-OS.</strong><br />
  Engineered for <strong>&lt; 50 KB total size</strong>, <strong>0% idle CPU</strong>, <strong>0 px layout shift</strong>, <strong>0 network requests</strong>, and instant <strong>Zero-FOUC</strong> rendering.
</p>

<p>
  <a href="https://susantiyanto.github.io/RewindSkin/"><strong>⬇ Download RewindSkin v0.1.0</strong></a> ·
  <a href="#-7-curated-eras"><strong>🎨 7 Retro Eras</strong></a> ·
  <a href="#-key-features"><strong>✦ Features</strong></a> ·
  <a href="#-downloads-v010"><strong>📦 All Packages</strong></a> ·
  <a href="#-installation"><strong>⚡ Install Guide</strong></a> ·
  <a href="#-build-from-source"><strong>🛠️ Build from Source</strong></a>
</p>

</div>

---

## 🖼️ 7 Curated Eras

<p align="center">
  <img src="docs/images/eras-showcase.svg" alt="RewindSkin 7 Curated Retro Web Eras Showcase" width="100%" />
</p>

| Era | Style | Visual Engine (0 KB External Assets) |
| :--- | :--- | :--- |
| **`1920`** | **Broadsheet Print** | Warm aged sepia newspaper (`#F4ECD8`), classic cross-OS serif stack, procedural inline SVG `<feTurbulence>` paper grain, and warm monochrome print photography. |
| **`1970`** | **Blueprint** | Architect Prussian blue (`#0D3B66`), crisp technical white ink, monospace drafting typography, and fine 24px technical grid overlay. |
| **`1983`** | **Phosphor Terminal** | Classic CRT monitor with instant **Green (`#33FF66`)** &amp; **Amber (`#FFB000`)** phosphor switch, subtle glow, scanlines, and radial vignette. |
| **`1989`** | **Handheld DMG** | Authentic 4-color olive GameBoy palette (`#0F380F`, `#306230`, `#8BAC0F`, `#9BBC0F`), GPU SVG `<feComponentTransfer type="discrete">` color quantizer, `pixelated` rendering, and LCD pixel grid. |
| **`1995`** | **Classic 95** | Early web / Netscape nostalgia with 0px-shift 3D inset bevel controls, crisp square corners, and classic `#0000EE` / `#551A8B` underlined text links. |
| **`2000`** | **Y2K Gloss** | Early-2000s metallic silver-blue cyber aesthetic with glossy inset buttons, cool sheen vignette, and Verdana/Tahoma typography. |
| **`E-INK`** | **Paper Reader** | Glare-free matte monochrome paper (`#F5F5F0`) with high-contrast charcoal ink (`#111111`) built for distraction-free deep reading. |

---

## ✦ Key Features

- **⚡ Zero-Runtime &amp; Zero-Layout-Shift:** Built with pure TypeScript + `esbuild` (no React, Vue, Vite, or framework runtime). All styling uses `box-shadow: inset`, GPU `backdrop-filter`, and `mix-blend-mode` — **never altering element dimensions, flex/grid alignment, modals, video players, or icon fonts**.
- **🌓 Smart Dark/Light Polarity Detection:** Automatically detects whether the target site is natively Light Mode or Dark Mode (e.g. YouTube Dark, GitHub Dark, Wikipedia) and adapts polarity seamlessly without breaking `position: fixed` navbars.
- **🎬 Keep Videos &amp; Images Clear:** One-click toggle to preserve `<video>`, `<canvas>`, and `<img>` in 100% true natural colors while the surrounding UI transforms.
- **🔤 Keep Original Font:** Apply any era's color palette, bevels, and textures while keeping the website's original typography intact.
- **📺 Optional CRT Screen Bezel:** Pure-CSS curved monitor bezel frame (`0 KB` assets, `0%` idle CPU) scaled dynamically with the Texture Intensity fader.
- **🌐 Global &amp; Per-Site Scope + Site Rules Manager:** Enable per-domain or globally across all websites, exclude specific domains (e.g., excluding `youtube.com` automatically covers `www.youtube.com` and `m.youtube.com`), or toggle/remove rules from one clean drawer.
- **⌨️ Instant Keyboard Shortcuts:**
  - `Alt + Shift + R` (`⌥⇧R` on macOS) — Toggle RewindSkin ON/OFF for the current site
  - `Alt + Shift + E` (`⌥⇧E` on macOS) — Cycle through all 7 eras instantly
- **🔒 100% Offline &amp; Privacy-First:** Zero network requests, zero analytics, minimal permissions (`storage` + `activeTab`), automatically inactive on protected internal browser pages.

---

## 📊 Performance &amp; Architecture

| Metric | RewindSkin v0.1.0 |
| :--- | :--- |
| **Total Extension Size (Unzipped)** | **49.6 KB** *(~20.0 KB zipped)* |
| **Master 7-Era CSS (`content.css`)** | **7.69 KB** minified *(0 rules match when OFF)* |
| **Idle CPU Usage** | **0%** *(no `setInterval`, `rAF`, or `MutationObserver`)* |
| **Scroll Frame Rate** | **60 FPS** *(GPU-composited layers)* |
| **FOUC on Navigation** | **0 ms** *(`document_start` + synchronous `sessionStorage` cache)* |
| **Network Requests &amp; Tracking** | **0** *(100% local)* |
| **OS Support** | **Windows · Linux · macOS** *(native cross-OS font stacks &amp; shortcuts)* |

---

## 📦 Downloads (v0.1.0)

Visit the [**RewindSkin Download Page**](https://susantiyanto.github.io/RewindSkin/) (auto-detects your browser) or grab the ZIP directly from [**GitHub Releases (v0.1.0)**](https://github.com/SusantiYanto/RewindSkin/releases/latest):

| Package | Supported Browsers | Manifest | Size (ZIP) |
| :--- | :--- | :---: | :---: |
| **`rewindskin-0.1.0-chromium-mv3.zip`** | Chrome, Brave, Edge, Opera, Vivaldi, Arc, Ungoogled Chromium, Thorium, Orion | MV3 | ~20.0 KB |
| **`rewindskin-0.1.0-gecko-mv3.zip`** | Firefox (109+/127+), Zen Browser, LibreWolf, Floorp, Waterfox, Mullvad, Tor, Firefox Android | MV3 | ~20.1 KB |
| **`rewindskin-0.1.0-safari-mv3.zip`** | Safari 15.4+ (macOS &amp; iOS via Xcode converter) | MV3 | ~20.0 KB |
| **`rewindskin-0.1.0-universal-mv2.zip`** | Legacy Gecko / ESR &amp; MV2-only WebExtension browsers | MV2 | ~20.1 KB |

> 🔐 **Integrity Verification:** SHA-256 checksums for every release archive are published in `SHA256SUMS.txt` on the Releases page.

---

## ⚡ Installation

### Chromium Browsers (Chrome, Brave, Edge, Vivaldi, Opera, Arc)
1. Download and extract **`rewindskin-0.1.0-chromium-mv3.zip`**.
2. Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`).
3. Toggle **Developer mode** ON.
4. Click **Load unpacked** and select the extracted folder.
5. Pin **RewindSkin** in your toolbar and refresh any already-open tab once.

### Gecko Browsers (Firefox, Zen, LibreWolf, Floorp, Waterfox)
1. Download and extract **`rewindskin-0.1.0-gecko-mv3.zip`**.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...** and choose `manifest.json` inside the extracted folder.
*(Gecko forks with `xpinstall.signatures.required = false` can install the archive permanently from `about:addons`.)*

### Safari (macOS / iOS)
1. Download and extract **`rewindskin-0.1.0-safari-mv3.zip`**.
2. Run in Terminal:
   ```bash
   xcrun safari-web-extension-converter ./rewindskin-0.1.0-safari-mv3 --app-name RewindSkin
   ```
3. Build and enable the extension in Safari Settings → Extensions.

---

## 🛠️ Build from Source

Requires **Node.js 20+** (works identically on Windows, Linux, and macOS with only 2 devDependencies: `esbuild` &amp; `typescript`):

```bash
git clone https://github.com/SusantiYanto/RewindSkin.git
cd RewindSkin
npm install
npm run typecheck    # Strict TypeScript check
npm run zip          # Build & package all 4 browser ZIPs in ~160 ms
npm test             # Run automated verification suite
```

Single-target build commands:
```bash
npm run build:chromium
npm run build:gecko
npm run build:safari
npm run build:mv2
```

---

## 📄 License

Licensed under the [MIT License](LICENSE).
