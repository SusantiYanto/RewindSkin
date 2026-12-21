## RewindSkin v0.1.0 — Cross-Browser & Cross-OS Initial Release

**Time-travel any website in one click** — ultra-lightweight (`< 50 KB` unzipped / `~20 KB` zipped), zero-runtime pure CSS/SVG, zero-layout-shift, and 100% offline.

### Highlights
- **7 Curated Retro Eras:**
  - `1920` **Broadsheet Print** — Warm sepia paper + procedural SVG `<feTurbulence>` grain.
  - `1970` **Blueprint** — Architect Prussian blue (`#0D3B66`) + crisp technical grid & white ink.
  - `1983` **Phosphor Terminal** — Green (`#33FF66`) & Amber (`#FFB000`) CRT + scanlines.
  - `1989` **Handheld DMG** — Exact 4-color GameBoy olive palette + GPU SVG `<feComponentTransfer>` quantizer + LCD pixel grid.
  - `1995` **Classic 95** — 0px-shift 3D inset bevel controls + classic blue/purple links.
  - `2000` **Y2K Gloss** — Metallic silver-blue glossy buttons & Verdana/Tahoma cyber styling.
  - `E-INK` **Paper Reader** — Glare-free matte monochrome Kindle-like reading experience.
- **Zero-Layout-Shift Architecture:** Pure TypeScript + `esbuild` (0 B framework runtime, 0% idle CPU, 0 network calls). Never mutates box-model widths/borders, transparent overlays, or icon fonts.
- **Smart Dark/Light Polarity Detection:** Automatically handles dark-mode sites (YouTube Dark, GitHub Dark) and light-mode sites while keeping videos & images in true natural colors when **Keep videos & images clear** is enabled.
- **Site Rules & Exclusions Manager:** Switch between **Site** and **Global** (`all websites`) modes and exclude specific domains with automatic parent-domain matching (excluding `youtube.com` covers `www.youtube.com` & `m.youtube.com`).
- **Keep Original Font & CRT Screen Bezel:** Preserve any website's original typography or enable a pure-CSS curved CRT monitor bezel.
- **Keyboard Shortcuts:** `Alt+Shift+R` (`⌥⇧R` on macOS) toggle ON/OFF · `Alt+Shift+E` (`⌥⇧E` on macOS) cycle through all 7 eras.

### Packages Included
| Package | Browsers | Manifest |
| :--- | :--- | :---: |
| `rewindskin-0.1.0-chromium-mv3.zip` | Chrome, Brave, Edge, Opera, Vivaldi, Arc, Ungoogled Chromium, Thorium, Orion | MV3 |
| `rewindskin-0.1.0-gecko-mv3.zip` | Firefox (109+/127+), Zen, LibreWolf, Floorp, Waterfox, Mullvad, Tor, Firefox Android | MV3 |
| `rewindskin-0.1.0-safari-mv3.zip` | Safari 15.4+ (macOS & iOS via `xcrun safari-web-extension-converter`) | MV3 |
| `rewindskin-0.1.0-universal-mv2.zip` | Legacy Gecko / ESR & MV2-only WebExtension browsers | MV2 |
| `SHA256SUMS.txt` | SHA-256 checksums for all release archives | — |

### Quick Install
- **Chromium (Chrome / Brave / Edge / Vivaldi / Opera / Arc):** Unzip `rewindskin-0.1.0-chromium-mv3.zip`, open `chrome://extensions` (or `brave://extensions`), enable **Developer mode**, click **Load unpacked**, and select the extracted folder.
- **Gecko (Firefox / Zen / LibreWolf / Floorp):** Unzip `rewindskin-0.1.0-gecko-mv3.zip`, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on...**, and select `manifest.json` (or install permanently on Gecko forks with `xpinstall.signatures.required = false`).
- **Safari (macOS):** Unzip `rewindskin-0.1.0-safari-mv3.zip` and run `xcrun safari-web-extension-converter ./rewindskin-safari --app-name RewindSkin`.
