import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = PKG.version;

const ALL_TARGETS = ['chromium-mv3', 'gecko-mv3', 'safari-mv3', 'universal-mv2'];

const args = process.argv.slice(2);
const isWatch = args.includes('--watch');
const shouldZip = args.includes('--zip');
const targetArg = args.find((a) => a.startsWith('--target='))?.split('=')[1];
const targets = targetArg ? [targetArg] : ALL_TARGETS;

for (const t of targets) {
  if (!ALL_TARGETS.includes(t)) {
    console.error(`Unknown target "${t}". Valid targets: ${ALL_TARGETS.join(', ')}`);
    process.exit(1);
  }
}

function createManifest(target) {
  const icons = {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  };

  const actionMeta = {
    default_title: 'RewindSkin — Time-travel any website',
    default_icon: icons,
    default_popup: 'popup.html',
  };

  const commands = {
    'toggle-skin': {
      suggested_key: {
        default: 'Alt+Shift+R',
        windows: 'Alt+Shift+R',
        linux: 'Alt+Shift+R',
        mac: 'Alt+Shift+R',
      },
      description: 'Toggle RewindSkin on or off for the current site',
    },
    'cycle-era': {
      suggested_key: {
        default: 'Alt+Shift+E',
        windows: 'Alt+Shift+E',
        linux: 'Alt+Shift+E',
        mac: 'Alt+Shift+E',
      },
      description: 'Cycle to the next RewindSkin era',
    },
  };

  const base = {
    name: 'RewindSkin',
    short_name: 'RewindSkin',
    description:
      'Time-travel any website in one click — 1920 Broadsheet, 1970 Blueprint, 1983 CRT, 1989 GameBoy, 1995 Classic, 2000 Y2K & E-Ink Reader.',
    version: VERSION,
    icons,
    permissions: ['storage', 'activeTab'],
    commands,
    content_scripts: [
      {
        matches: ['http://*/*', 'https://*/*'],
        js: ['content.js'],
        css: ['content.css'],
        run_at: 'document_start',
        all_frames: false,
      },
    ],
  };

  if (target === 'chromium-mv3') {
    return {
      manifest_version: 3,
      ...base,
      action: actionMeta,
      background: { service_worker: 'background.js' },
    };
  }

  if (target === 'gecko-mv3') {
    return {
      manifest_version: 3,
      ...base,
      action: actionMeta,
      background: { scripts: ['background.js'] },
      browser_specific_settings: {
        gecko: {
          id: 'rewindskin@rewindskin.dev',
          strict_min_version: '109.0',
          data_collection_permissions: { required: ['none'] },
        },
        gecko_android: {
          strict_min_version: '113.0',
        },
      },
    };
  }

  if (target === 'safari-mv3') {
    return {
      manifest_version: 3,
      ...base,
      action: actionMeta,
      background: { scripts: ['background.js'], persistent: false },
    };
  }

  // universal-mv2 (Legacy Firefox/ESR, older Chromium forks, Orion, Waterfox, etc.)
  return {
    manifest_version: 2,
    ...base,
    browser_action: actionMeta,
    background: { scripts: ['background.js'], persistent: false },
    browser_specific_settings: {
      gecko: {
        id: 'rewindskin@rewindskin.dev',
        strict_min_version: '91.0',
      },
    },
  };
}

function minifyHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/>\s+</g, '><')
    .replace(/\s+\/>/g, '/>')
    .trim();
}

// Pure cross-platform PKZIP 2.0 writer (Windows, macOS & Linux — zero external tools)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, baseDir = dir) {
  const entries = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      entries.push(...collectFiles(full, baseDir));
    } else {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      entries.push({ name: rel, data: fs.readFileSync(full) });
    }
  }
  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

function writeZip(sourceDir, outZipPath) {
  const files = collectFiles(sourceDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8');
    const crc = crc32(file.data);
    const compressed = zlib.deflateRawSync(file.data, { level: 9 });
    const useStore = compressed.length >= file.data.length;
    const body = useStore ? file.data : compressed;
    const method = useStore ? 0 : 8;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(file.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(file.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    localParts.push(local, nameBuf, body);
    centralParts.push(central, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const zipBuf = Buffer.concat([...localParts, centralBuf, eocd]);
  fs.writeFileSync(outZipPath, zipBuf);
  return zipBuf.length;
}

function fmtSize(bytes) {
  return bytes >= 1024 ? `${(bytes / 1024).toFixed(2)} kB` : `${bytes} B`;
}

async function buildBundleAssets() {
  const jsEntries = [
    { in: path.join(ROOT, 'src/content/index.ts'), out: 'content.js' },
    { in: path.join(ROOT, 'src/background/index.ts'), out: 'background.js' },
    { in: path.join(ROOT, 'src/popup/main.ts'), out: 'popup.js' },
  ];

  const cssEntries = [
    { in: path.join(ROOT, 'src/content/skins.css'), out: 'content.css' },
    { in: path.join(ROOT, 'src/popup/style.css'), out: 'popup.css' },
  ];

  const outputs = new Map();

  for (const entry of jsEntries) {
    const res = await esbuild.build({
      entryPoints: [entry.in],
      bundle: true,
      write: false,
      format: 'iife',
      target: 'es2022',
      minify: true,
      treeShaking: true,
      legalComments: 'none',
    });
    outputs.set(entry.out, Buffer.from(res.outputFiles[0].contents));
  }

  for (const entry of cssEntries) {
    const res = await esbuild.build({
      entryPoints: [entry.in],
      bundle: false,
      write: false,
      loader: { '.css': 'css' },
      target: 'chrome88',
      minify: true,
      legalComments: 'none',
    });
    outputs.set(entry.out, Buffer.from(res.outputFiles[0].contents));
  }

  const rawHtml = fs.readFileSync(path.join(ROOT, 'src/popup/index.html'), 'utf8');
  outputs.set('popup.html', Buffer.from(minifyHtml(rawHtml), 'utf8'));

  const iconsDir = path.join(ROOT, 'public/icons');
  for (const name of ['icon-16.png', 'icon-32.png', 'icon-48.png', 'icon-128.png']) {
    outputs.set(`icons/${name}`, fs.readFileSync(path.join(iconsDir, name)));
  }

  return outputs;
}

async function runBuild() {
  const start = performance.now();
  const assets = await buildBundleAssets();

  fs.mkdirSync(DIST, { recursive: true });

  for (const target of targets) {
    const outDir = path.join(DIST, target);
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.mkdirSync(path.join(outDir, 'icons'), { recursive: true });

    let totalBytes = 0;
    const manifestBuf = Buffer.from(JSON.stringify(createManifest(target)), 'utf8');
    fs.writeFileSync(path.join(outDir, 'manifest.json'), manifestBuf);
    totalBytes += manifestBuf.length;

    const report = [['manifest.json', manifestBuf.length]];
    for (const [relPath, buf] of assets.entries()) {
      fs.writeFileSync(path.join(outDir, relPath), buf);
      totalBytes += buf.length;
      report.push([relPath, buf.length]);
    }

    console.log(`\n[RewindSkin] Built ${target} (${fmtSize(totalBytes)} unzipped):`);
    for (const [name, size] of report) {
      console.log(`  ├─ ${name.padEnd(20)} ${fmtSize(size)}`);
    }

    if (shouldZip) {
      const zipName = `rewindskin-${VERSION}-${target}.zip`;
      const zipSize = writeZip(outDir, path.join(DIST, zipName));
      console.log(`  └─ ZIP: dist/${zipName} (${fmtSize(zipSize)})`);
    }
  }

  const elapsed = Math.round(performance.now() - start);
  console.log(`\n✓ Done in ${elapsed} ms (${targets.length} target${targets.length > 1 ? 's' : ''}).`);
}

await runBuild();

if (isWatch) {
  console.log('\nWatching src/ for changes...');
  let timer;
  fs.watch(path.join(ROOT, 'src'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      runBuild().catch((err) => console.error(err));
    }, 80);
  });
}
