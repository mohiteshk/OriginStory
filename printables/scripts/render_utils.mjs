import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const QRCode = require('qrcode');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PRINTABLES_DIR = path.resolve(__dirname, '..');
export const REPO_ROOT = path.resolve(PRINTABLES_DIR, '..');
export const OUT_DIR = path.join(PRINTABLES_DIR, 'out');
export const PREVIEW_DIR = path.join(PRINTABLES_DIR, 'preview');
export const CLEAN_DIR = path.join(PRINTABLES_DIR, 'assets', 'clean');
export const FONTS_CSS_PATH = path.join(PRINTABLES_DIR, 'fonts', 'fonts.css');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

export function loadConfig() {
  const cfgPath = path.join(PRINTABLES_DIR, 'config.json');
  return JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
}

export function resolveRepoPath(relPath) {
  return path.isAbsolute(relPath) ? relPath : path.join(REPO_ROOT, relPath);
}

export function toFileUrl(absPath) {
  return pathToFileURL(absPath).href;
}

/** Prefer cleaned copy in printables/assets/clean/<cleanName> if present, else fallback to repo asset. */
export function assetUrl(cleanName, fallbackRelPath) {
  if (cleanName) {
    const cleanPath = path.join(CLEAN_DIR, cleanName);
    if (fs.existsSync(cleanPath)) return toFileUrl(cleanPath);
  }
  if (fallbackRelPath) {
    const abs = resolveRepoPath(fallbackRelPath);
    if (fs.existsSync(abs)) return toFileUrl(abs);
  }
  throw new Error(`Missing asset: clean=${cleanName} fallback=${fallbackRelPath}`);
}

export function brightnessFilterCss(config) {
  if (!config?.print?.applyBrightnessBoost) return 'none';
  const b = config.print.printBrightnessBoost ?? 1.07;
  const c = config.print.printContrastBoost ?? 1.03;
  return `brightness(${b}) contrast(${c})`;
}

export async function generateQrSvg(url, opts = {}) {
  return QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: opts.ecl ?? 'M',
    margin: opts.margin ?? 1,
    color: {
      dark: opts.dark ?? '#151a2e',
      light: opts.light ?? '#ffffff'
    }
  });
}

export async function generateQrPngFile(url, outPath, opts = {}) {
  await QRCode.toFile(outPath, url, {
    type: 'png',
    width: opts.width ?? 1024,
    errorCorrectionLevel: opts.ecl ?? 'M',
    margin: opts.margin ?? 2,
    color: {
      dark: opts.dark ?? '#151a2e',
      light: opts.light ?? '#ffffff'
    }
  });
  return outPath;
}

/**
 * Generates a crisp novelty Code-39-like barcode SVG encoding `text` deterministically.
 */
export function generateBarcodeSvg(text, opts = {}) {
  const height = opts.height ?? 34;
  const barColor = opts.color ?? '#151a2e';
  const bg = opts.bg ?? '#ffffff';
  const quiet = 6;
  const clean = String(text).toUpperCase().replace(/[^A-Z0-9\- ]/g, '');
  // Simple Code 39 patterns (n=1, w=2.5) for visual authenticity
  const C39 = {
    '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
    '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
    '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', 'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw',
    'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn', 'F': 'nnwnwwnnn',
    'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn',
    'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww',
    'O': 'wnnnwnnwn', 'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn',
    'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn', 'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw',
    'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn', 'Z': 'nwwnwnnnn',
    '-': 'nwnnnnwnw', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn'
  };
  const encoded = `*${clean}*`;
  let x = quiet;
  const rects = [];
  for (const ch of encoded) {
    const pat = C39[ch] || C39['-'];
    for (let i = 0; i < pat.length; i++) {
      const w = pat[i] === 'w' ? 2.4 : 1;
      if (i % 2 === 0) {
        rects.push(`<rect x="${x.toFixed(1)}" y="0" width="${w}" height="${height}" fill="${barColor}"/>`);
      }
      x += w;
    }
    x += 1.2; // inter-char gap
  }
  const totalW = x + quiet;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW.toFixed(1)} ${height}" preserveAspectRatio="none" style="width:100%;height:100%;display:block;background:${bg};">${rects.join('')}</svg>`;
}

export async function renderHtmlToPdf({ htmlPath, pdfPath, previewPrefix, previewDpi = 150, config, extraCheck }) {
  const { chromium } = await import('playwright');
  const launchOpts = { headless: true };
  if (config?.print?.chromeExecutablePath && fs.existsSync(config.print.chromeExecutablePath)) {
    launchOpts.executablePath = config.print.chromeExecutablePath;
  }

  const browser = await chromium.launch(launchOpts);
  const errors = [];
  try {
    const page = await browser.newPage({ deviceScaleFactor: 2 });
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.goto(toFileUrl(htmlPath), { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((res, rej) => {
            img.addEventListener('load', res, { once: true });
            img.addEventListener('error', () => rej(new Error(`Failed to load image: ${img.src}`)), { once: true });
          });
        })
      );
    });

    const brokenImgs = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('img'))
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute('src'));
    });

    if (brokenImgs.length > 0) {
      throw new Error(`Broken images in ${path.basename(htmlPath)}: ${brokenImgs.join(', ')}`);
    }

    if (extraCheck) {
      await extraCheck(page);
    }

    await page.pdf({
      path: pdfPath,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' }
    });

    if (errors.length > 0) {
      throw new Error(`Browser errors while rendering ${path.basename(htmlPath)}:\n${errors.join('\n')}`);
    }
  } finally {
    await browser.close();
  }

  // Generate PNG previews for every PDF page via pdftoppm
  const previewFiles = [];
  if (previewPrefix) {
    // Clean old previews for this prefix
    for (const f of fs.readdirSync(PREVIEW_DIR)) {
      if (f.startsWith(previewPrefix) && f.endsWith('.png')) {
        fs.unlinkSync(path.join(PREVIEW_DIR, f));
      }
    }
    const outPrefix = path.join(PREVIEW_DIR, previewPrefix);
    execFileSync('pdftoppm', ['-png', '-r', String(previewDpi), pdfPath, outPrefix]);
    for (const f of fs.readdirSync(PREVIEW_DIR).sort()) {
      if (f.startsWith(previewPrefix) && f.endsWith('.png')) {
        previewFiles.push(path.join(PREVIEW_DIR, f));
      }
    }
  }

  // Verify PDF metadata via pdfinfo
  const info = execFileSync('pdfinfo', [pdfPath]).toString();
  const pagesMatch = info.match(/Pages:\s+(\d+)/);
  const sizeMatch = info.match(/Page size:\s+([^\n]+)/);
  return {
    pdfPath,
    previewFiles,
    pages: pagesMatch ? Number(pagesMatch[1]) : 0,
    pageSize: sizeMatch ? sizeMatch[1].trim() : 'unknown'
  };
}

export async function renderHtmlToPng({ htmlPath, pngPath, widthPx, heightPx, config }) {
  const { chromium } = await import('playwright');
  const launchOpts = { headless: true };
  if (config?.print?.chromeExecutablePath && fs.existsSync(config.print.chromeExecutablePath)) {
    launchOpts.executablePath = config.print.chromeExecutablePath;
  }

  const browser = await chromium.launch(launchOpts);
  try {
    const page = await browser.newPage({
      viewport: { width: widthPx, height: heightPx },
      deviceScaleFactor: 1
    });
    await page.goto(toFileUrl(htmlPath), { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const imgs = Array.from(document.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((res, rej) => {
            img.addEventListener('load', res, { once: true });
            img.addEventListener('error', () => rej(new Error(`Failed to load image: ${img.src}`)), { once: true });
          });
        })
      );
    });
    await page.screenshot({ path: pngPath, fullPage: false });
  } finally {
    await browser.close();
  }
  return pngPath;
}
