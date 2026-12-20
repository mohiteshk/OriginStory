import fs from 'node:fs';
import path from 'node:path';
import {
  PRINTABLES_DIR,
  OUT_DIR,
  PREVIEW_DIR,
  FONTS_CSS_PATH,
  loadConfig,
  assetUrl,
  toFileUrl,
  brightnessFilterCss,
  generateQrSvg,
  generateBarcodeSvg,
  renderHtmlToPdf,
  renderHtmlToPng
} from './render_utils.mjs';

const config = loadConfig();
const fontsCssUrl = toFileUrl(FONTS_CSS_PATH);
const imgFilter = brightnessFilterCss(config);
const dim = config.dimensions.caseWrap;

const TOTAL_W = dim.insertWidthMm + dim.bleedMm * 2;
const TOTAL_H = dim.insertHeightMm + dim.bleedMm * 2;
const BLEED = dim.bleedMm;
const BACK_W = dim.backWidthMm;
const SPINE_W = dim.spineWidthMm;
const FRONT_W = dim.frontWidthMm;
const TRIM_H = dim.insertHeightMm;

const SPRITE_DIR = path.join(PRINTABLES_DIR, 'assets', 'sprites');
const spriteUrl = (name) => toFileUrl(path.join(SPRITE_DIR, name));

// Asset URLs (preferring watermark-cleaned 300-DPI copies!)
const ASSETS = {
  cover1: assetUrl('box_front_1.png', config.coverArtPath),
  bgWaterfall: assetUrl('bg_waterfall_venue_bg.png', config.assets.backgrounds.waterfall_venue_bg),
  bgDrop: assetUrl('bg_big_waterfall_drop_bg.png', config.assets.backgrounds.big_waterfall_drop_bg),
  bgShack: assetUrl('bg_shack_table_bg.png', config.assets.backgrounds.shack_table_bg),
  bgBeach: assetUrl('bg_beach_trek_bg.png', config.assets.backgrounds.beach_trek_bg),
  bgCliff: assetUrl('bg_cliff_bay_vista.png', config.assets.backgrounds.cliff_bay_vista),
  bgCarrom: assetUrl(null, config.assets.backgrounds.carrom_board),
  bgArcade: assetUrl('bg_arcade_floor_bg.png', config.assets.backgrounds.arcade_floor_bg),
  bgCoast: assetUrl('bg_bus_coast_bg.png', config.assets.backgrounds.bus_coast_bg),
  bgNightBus: assetUrl(null, config.assets.backgrounds.night_bus_bg),
  raftDrop: assetUrl(null, config.assets.props.raft_drop),
  raftTop: assetUrl(null, config.assets.props.raft_topdown),
  striker: assetUrl(null, config.assets.props.striker),
  coinQueen: assetUrl(null, config.assets.props.coin_queen),
  coinBlack: assetUrl(null, config.assets.props.coin_black),
  coinWhite: assetUrl(null, config.assets.props.coin_white),
  beerMug: assetUrl(null, config.assets.props.beer_mug),
  bus: assetUrl(null, config.assets.props.gokarna_bus),
  splash: assetUrl(null, config.assets.props.splash_burst),
  monster: assetUrl(null, config.assets.props.arcade_monster),
  monsterGold: assetUrl(null, config.assets.props.arcade_monster_gold),
  meHappy: assetUrl(null, config.assets.portraits.me_happy),
  meSmirk: assetUrl(null, config.assets.portraits.me_smirk),
  meBeachFlex: assetUrl(null, config.assets.portraits.me_beach_flex),
  meArcadeProud: assetUrl(null, config.assets.portraits.me_arcade_proud),
  meCh1Happy: assetUrl(null, config.assets.portraits.me_ch1_happy),
  gfHappy: assetUrl(null, config.assets.portraits.gf_happy),
  gfSmirk: assetUrl(null, config.assets.portraits.gf_smirk),
  gfMaxPanic: assetUrl(null, config.assets.portraits.gf_ch1_max_panic),
  gfArcadeExcited: assetUrl(null, config.assets.portraits.gf_arcade_excited),
  gfSquint: assetUrl(null, config.assets.portraits.gf_squint),
  meWalkIdle: spriteUrl('me_walk_idle.png'),
  gfWalkIdle: spriteUrl('gf_walk_idle.png'),
  meWalkArcade: spriteUrl('me_walk_arcade_idle.png'),
  gfWalkArcade: spriteUrl('gf_walk_arcade_idle.png'),
  meFlexPose: spriteUrl('me_flex_2.png'),
  meWalkShirtless: spriteUrl('me_walk_shirtless_idle.png')
};

function buildBoxFront2Html() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="stylesheet" href="${fontsCssUrl}" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1806px;
    height: 2958px;
    overflow: hidden;
    background: #14182b;
    font-family: 'Space Mono', monospace;
  }
  .canvas {
    position: relative;
    width: 1806px;
    height: 2958px;
    overflow: hidden;
    background: linear-gradient(180deg, #1b2140 0%, #3a2b58 34%, #d1684c 62%, #143d59 80%, #14182b 100%);
  }
  /* Diagonal split hero backdrop */
  .bg-top {
    position: absolute;
    inset: 0 0 54% 0;
    background: url('${ASSETS.bgShack}') center 20% / cover no-repeat;
    image-rendering: pixelated;
    filter: saturate(1.12) contrast(1.04);
  }
  .bg-mid-drop {
    position: absolute;
    left: -30px; top: 760px; width: 1000px; height: 1060px;
    background: url('${ASSETS.bgDrop}') center / cover no-repeat;
    image-rendering: pixelated;
    clip-path: polygon(0 0, 100% 4%, 86% 96%, 0 100%);
    opacity: 0.96;
  }
  .bg-mid-beach {
    position: absolute;
    right: -30px; top: 760px; width: 1000px; height: 1060px;
    background: url('${ASSETS.bgCliff}') center / cover no-repeat;
    image-rendering: pixelated;
    clip-path: polygon(14% 0, 100% 2%, 100% 100%, 0 96%);
    opacity: 0.96;
  }
  .bg-bottom-arcade {
    position: absolute;
    left: 0; right: 0; bottom: 0; height: 1180px;
    background: url('${ASSETS.bgArcade}') center 35% / cover no-repeat;
    image-rendering: pixelated;
    filter: saturate(1.15) brightness(0.65);
  }
  .scrim-top {
    position: absolute; left: 0; right: 0; top: 0; height: 920px;
    background: linear-gradient(180deg, rgba(16,20,40,0.9) 0%, rgba(16,20,40,0.48) 58%, rgba(16,20,40,0) 100%);
  }
  .scrim-mid {
    position: absolute; left: 0; right: 0; top: 1580px; height: 420px;
    background: linear-gradient(180deg, rgba(16,20,40,0) 0%, rgba(18,22,42,0.85) 50%, rgba(18,22,42,0.45) 100%);
  }
  .scrim-bot {
    position: absolute; left: 0; right: 0; bottom: 0; height: 420px;
    background: linear-gradient(180deg, rgba(14,18,36,0) 0%, rgba(14,18,36,0.94) 100%);
  }
  /* Retro pixel frame borders (kept safely inside 3mm bleed = ~53px) */
  .outer-frame {
    position: absolute;
    inset: 78px;
    border: 10px solid #f4b41a;
    box-shadow: inset 0 0 0 8px #151a2e, 0 0 0 8px #151a2e;
    pointer-events: none;
    z-index: 30;
  }
  .top-banner {
    position: absolute;
    top: 78px; left: 78px; right: 78px;
    height: 132px;
    background: linear-gradient(180deg, #131b35 0%, #0d1224 100%);
    border-bottom: 10px solid #f4b41a;
    display: flex; align-items: center; justify-content: center;
    gap: 28px;
    z-index: 32;
  }
  .top-banner .txt {
    font-family: 'Silkscreen', monospace;
    font-weight: 700;
    font-size: 62px;
    letter-spacing: 6px;
    color: #ffd56b;
    text-shadow: 5px 5px 0 #7b2d00;
    white-space: nowrap;
  }
  .top-banner .dia {
    width: 24px; height: 24px;
    background: #ffd56b;
    transform: rotate(45deg);
    border: 3px solid #7b2d00;
  }
  /* Logo Block */
  .logo-wrap {
    position: absolute;
    top: 264px; left: 0; right: 0;
    text-align: center;
    z-index: 28;
  }
  .logo-main {
    font-family: 'Press Start 2P', monospace;
    font-size: 146px;
    line-height: 1.05;
    color: #ffdd66;
    text-shadow:
      0 10px 0 #b85b00,
      0 18px 0 #4d1900,
      8px 0 0 #4d1900,
      -8px 0 0 #4d1900,
      0 -6px 0 #4d1900,
      0 26px 40px rgba(0,0,0,0.65);
    letter-spacing: 4px;
  }
  .logo-amp {
    font-family: 'Press Start 2P', monospace;
    font-size: 68px;
    color: #ff6b6b;
    display: inline-block;
    margin: 18px 0 12px;
    text-shadow: 0 7px 0 #5b0f1b, 5px 5px 0 #151a2e;
  }
  .logo-sub {
    font-family: 'Press Start 2P', monospace;
    font-size: 74px;
    color: #fff6dc;
    text-shadow:
      0 7px 0 #2d4c7c,
      0 13px 0 #11182c,
      5px 0 0 #11182c,
      -5px 0 0 #11182c;
    letter-spacing: 2px;
  }
  .vol-ribbon {
    display: inline-block;
    margin-top: 34px;
    padding: 20px 68px;
    background: #c81d25;
    color: #fff5dc;
    font-family: 'Press Start 2P', monospace;
    font-size: 42px;
    letter-spacing: 6px;
    border: 7px solid #151a2e;
    box-shadow: 0 10px 0 #151a2e, inset 0 6px 0 #ff5960, inset 0 -6px 0 #7f0c14;
    position: relative;
  }
  /* Diagonal lightning divider */
  .divider-stripe {
    position: absolute;
    left: -60px; right: -60px; top: 1790px; height: 22px;
    background: #f4b41a;
    border-top: 6px solid #151a2e;
    border-bottom: 6px solid #151a2e;
    transform: rotate(-2.2deg);
    z-index: 16;
  }
  /* Mid action vignette cards */
  .vignette {
    position: absolute;
    background: #fff8e9;
    padding: 14px 14px 44px;
    border: 7px solid #151a2e;
    box-shadow: 12px 14px 0 rgba(10,12,24,0.72);
    z-index: 18;
  }
  .vignette .inner {
    width: 100%; height: 100%;
    position: relative;
    overflow: hidden;
    border: 4px solid #151a2e;
  }
  .vignette .cap {
    position: absolute;
    bottom: 8px; left: 0; right: 0;
    text-align: center;
    font-family: 'Silkscreen', monospace;
    font-size: 22px;
    font-weight: 700;
    color: #151a2e;
  }
  .v-raft {
    left: 112px; top: 920px; width: 430px; height: 360px;
    transform: rotate(-6.5deg);
  }
  .v-carrom {
    right: 112px; top: 930px; width: 420px; height: 360px;
    transform: rotate(6deg);
  }
  .v-bus {
    left: 635px; top: 825px; width: 535px; height: 255px;
    transform: rotate(1.2deg);
    z-index: 14;
    padding: 10px 10px 38px;
  }
  /* Hero Portrait Cards */
  .hero-duo {
    position: absolute;
    left: 0; right: 0; top: 1350px;
    height: 760px;
    z-index: 22;
    pointer-events: none;
  }
  .portrait-frame {
    position: absolute;
    width: 600px; height: 600px;
    border: 12px solid #f7efe1;
    outline: 8px solid #151a2e;
    box-shadow: 0 20px 0 rgba(10,12,24,0.78);
    overflow: hidden;
  }
  .portrait-frame img {
    width: 100%; height: 100%;
    object-fit: cover;
    image-rendering: pixelated;
  }
  .pf-gf {
    left: 155px; top: 36px;
    background: radial-gradient(circle at 50% 45%, #3dc7be 0%, #165e73 100%);
    transform: rotate(-4.5deg);
  }
  .pf-me {
    right: 155px; top: 56px;
    background: radial-gradient(circle at 50% 45%, #ffbd59 0%, #b84a39 100%);
    transform: rotate(4deg);
  }
  .pf-tag {
    position: absolute;
    bottom: 0; left: 0; right: 0;
    padding: 12px 0;
    background: rgba(21,26,46,0.92);
    color: #ffe082;
    font-family: 'Silkscreen', monospace;
    font-size: 30px;
    font-weight: 700;
    text-align: center;
    letter-spacing: 2px;
  }
  /* Floating pixel props */
  .prop {
    position: absolute;
    image-rendering: pixelated;
    filter: drop-shadow(8px 10px 0 rgba(10,12,24,0.75));
    z-index: 26;
  }
  .pill-strip {
    position: absolute;
    left: 124px; right: 124px; bottom: 470px;
    display: flex;
    justify-content: space-between;
    align-items: stretch;
    gap: 24px;
    z-index: 25;
  }
  .feat-pill {
    flex: 1;
    background: rgba(21,26,46,0.94);
    border: 6px solid #f4b41a;
    padding: 22px 14px;
    text-align: center;
    box-shadow: 0 10px 0 #090c18;
  }
  .feat-pill .big {
    font-family: 'Silkscreen', monospace;
    font-size: 30px;
    font-weight: 700;
    color: #ffe082;
  }
  .feat-pill .sm {
    font-family: 'Space Mono', monospace;
    font-size: 21px;
    color: #f7efe1;
    margin-top: 8px;
  }
  /* Bottom sprites + GOK badge */
  .gok-badge {
    position: absolute;
    left: 124px; bottom: 130px;
    width: 315px;
    background: #ffffff;
    border: 8px solid #151a2e;
    box-shadow: 8px 8px 0 rgba(0,0,0,0.65);
    z-index: 35;
    text-align: center;
  }
  .gok-badge .top {
    padding: 18px 10px 12px;
    font-family: 'Silkscreen', monospace;
    font-weight: 700;
    font-size: 54px;
    line-height: 1;
    color: #151a2e;
    border-bottom: 6px solid #151a2e;
    white-space: nowrap;
  }
  .gok-badge .bot {
    padding: 12px 10px;
    font-family: 'Space Mono', monospace;
    font-weight: 700;
    font-size: 19px;
    line-height: 1.28;
    color: #151a2e;
  }
  .edition-stamp {
    position: absolute;
    right: 124px; bottom: 134px;
    background: #151a2e;
    border: 6px solid #ff6b6b;
    padding: 20px 30px;
    text-align: right;
    box-shadow: 8px 8px 0 rgba(0,0,0,0.65);
    z-index: 35;
  }
  .edition-stamp .t1 {
    font-family: 'Press Start 2P', monospace;
    font-size: 23px;
    color: #ff6b6b;
    white-space: nowrap;
  }
  .edition-stamp .t2 {
    font-family: 'Silkscreen', monospace;
    font-size: 23px;
    color: #f7efe1;
    margin-top: 10px;
    white-space: nowrap;
  }
  .arcade-lineup {
    position: absolute;
    left: 470px; right: 560px; bottom: 120px;
    display: flex; align-items: flex-end; justify-content: center; gap: 18px;
    z-index: 32;
  }
  .arcade-lineup img {
    image-rendering: pixelated;
    filter: drop-shadow(5px 6px 0 rgba(0,0,0,0.75));
  }
</style>
</head>
<body>
<div class="canvas">
  <div class="bg-top"></div>
  <div class="bg-mid-drop"></div>
  <div class="bg-mid-beach"></div>
  <div class="bg-bottom-arcade"></div>
  <div class="scrim-top"></div>
  <div class="scrim-mid"></div>
  <div class="scrim-bot"></div>

  <div class="top-banner">
    <span class="dia"></span>
    <span class="txt">${config.meta.editionLabel}</span>
    <span class="dia"></span>
  </div>

  <div class="logo-wrap">
    <div class="logo-main">GOKARNA</div>
    <div class="logo-amp">&amp;</div>
    <div class="logo-sub">THE FIRST DATE</div>
    <div><span class="vol-ribbon">★ VOL. 1 ★</span></div>
  </div>

  <div class="vignette v-bus">
    <div class="inner" style="background:url('${ASSETS.bgCoast}') center/cover no-repeat;">
      <img src="${ASSETS.bus}" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);height:140px;image-rendering:pixelated;filter:drop-shadow(4px 6px 0 rgba(0,0,0,0.45));" />
    </div>
    <div class="cap">NH48 &rarr; MARATHAHALLI</div>
  </div>

  <div class="vignette v-raft">
    <div class="inner" style="background:url('${ASSETS.bgWaterfall}') center/cover no-repeat;">
      <img src="${ASSETS.raftDrop}" style="position:absolute;left:50%;top:55%;transform:translate(-50%,-50%) rotate(-8deg);width:230px;image-rendering:pixelated;filter:drop-shadow(5px 8px 0 rgba(0,0,0,0.5));" />
    </div>
    <div class="cap">CH. 1: RAPIDS</div>
  </div>

  <div class="vignette v-carrom">
    <div class="inner" style="background:url('${ASSETS.bgCarrom}') center/cover no-repeat;">
      <img src="${ASSETS.striker}" style="position:absolute;left:55px;bottom:48px;width:96px;image-rendering:pixelated;" />
      <img src="${ASSETS.coinQueen}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:74px;image-rendering:pixelated;" />
      <img src="${ASSETS.beerMug}" style="position:absolute;right:20px;bottom:18px;width:104px;image-rendering:pixelated;" />
    </div>
    <div class="cap">CH. 2: NO MERCY</div>
  </div>

  <div class="divider-stripe"></div>

  <div class="hero-duo">
    <div class="portrait-frame pf-gf">
      <img src="${ASSETS.gfArcadeExcited}" />
      <div class="pf-tag">THE CARROM SHARK</div>
    </div>
    <div class="portrait-frame pf-me">
      <img src="${ASSETS.meBeachFlex}" />
      <div class="pf-tag">THE WATER-TYPE</div>
    </div>
  </div>

  <!-- Scattered iconic game props -->
  <img class="prop" src="${ASSETS.beerMug}" style="left:86px;top:1980px;width:130px;transform:rotate(-12deg);" />
  <img class="prop" src="${ASSETS.beerMug}" style="right:86px;top:1975px;width:126px;transform:rotate(14deg) scaleX(-1);" />
  <img class="prop" src="${ASSETS.striker}" style="left:790px;top:2035px;width:124px;" />
  <img class="prop" src="${ASSETS.coinQueen}" style="left:918px;top:2075px;width:82px;" />
  <img class="prop" src="${ASSETS.monsterGold}" style="left:140px;top:2165px;width:120px;transform:rotate(-10deg);" />
  <img class="prop" src="${ASSETS.monster}" style="right:136px;top:2155px;width:126px;transform:rotate(9deg);" />

  <div class="pill-strip">
    <div class="feat-pill">
      <div class="big">5 CHAPTERS</div>
      <div class="sm">Raft &bull; Carrom &bull; Arcade</div>
    </div>
    <div class="feat-pill">
      <div class="big">2-BOTTLE</div>
      <div class="sm">Shower Survival Mode</div>
    </div>
    <div class="feat-pill">
      <div class="big">ALT ENDING</div>
      <div class="sm">Every Mistake Counts</div>
    </div>
  </div>

  <div class="gok-badge">
    <div class="top">${config.meta.ratingBadge}</div>
    <div class="bot">${config.meta.ratingTitle}</div>
  </div>

  <div class="arcade-lineup">
    <img src="${ASSETS.gfWalkIdle}" style="height:175px;" />
    <img src="${ASSETS.meWalkShirtless}" style="height:175px;" />
    <img src="${ASSETS.gfWalkArcade}" style="height:175px;" />
    <img src="${ASSETS.meWalkArcade}" style="height:175px;" />
  </div>

  <div class="edition-stamp">
    <div class="t1">REMIX COVER #2</div>
    <div class="t2">PIXEL SCRAPBOOK EDITION</div>
  </div>

  <div class="outer-frame"></div>
</div>
</body>
</html>`;
}

function buildCropMarksSvg(isPage2, showGuide) {
  // Exact mm coords on TOTAL_W x TOTAL_H sheet
  const xTrimL = BLEED;
  const xTrimR = BLEED + dim.insertWidthMm;
  const yTrimT = BLEED;
  const yTrimB = BLEED + TRIM_H;
  // On Page 1: back | spine | front
  // On Page 2 (short-edge horizontal duplex flip): front-inside | spine-inside | back-inside
  const xFold1 = isPage2 ? BLEED + FRONT_W : BLEED + BACK_W;
  const xFold2 = xFold1 + SPINE_W;

  const markColor = '#222222';
  const tickLen = 2.2;
  const out = [];

  // Corner hairline crop marks (strictly OUTSIDE trim area!)
  const corners = [
    [xTrimL, yTrimT, -1, -1],
    [xTrimR, yTrimT, 1, -1],
    [xTrimL, yTrimB, -1, 1],
    [xTrimR, yTrimB, 1, 1]
  ];
  for (const [cx, cy, dx, dy] of corners) {
    out.push(`<line x1="${cx}" y1="${cy + dy * 0.6}" x2="${cx}" y2="${cy + dy * (0.6 + tickLen)}" stroke="${markColor}" stroke-width="0.22"/>`);
    out.push(`<line x1="${cx + dx * 0.6}" y1="${cy}" x2="${cx + dx * (0.6 + tickLen)}" y2="${cy}" stroke="${markColor}" stroke-width="0.22"/>`);
  }

  // Spine fold tick marks (strictly OUTSIDE trim area!)
  for (const fx of [xFold1, xFold2]) {
    out.push(`<line x1="${fx}" y1="${yTrimT - 0.5}" x2="${fx}" y2="${yTrimT - 2.6}" stroke="${markColor}" stroke-width="0.25" stroke-dasharray="0.9,0.5"/>`);
    out.push(`<line x1="${fx}" y1="${yTrimB + 0.5}" x2="${fx}" y2="${yTrimB + 2.6}" stroke="${markColor}" stroke-width="0.25" stroke-dasharray="0.9,0.5"/>`);
  }

  // Guide overlay ONLY for preview/01_case_wrap_guide*.png
  if (showGuide) {
    out.push(`<rect x="${xTrimL}" y="${yTrimT}" width="${dim.insertWidthMm}" height="${TRIM_H}" fill="none" stroke="#00e5ff" stroke-width="0.45" stroke-dasharray="2.5,1.5"/>`);
    out.push(`<line x1="${xFold1}" y1="${yTrimT}" x2="${xFold1}" y2="${yTrimB}" stroke="#ff00aa" stroke-width="0.45" stroke-dasharray="2,1.5"/>`);
    out.push(`<line x1="${xFold2}" y1="${yTrimT}" x2="${xFold2}" y2="${yTrimB}" stroke="#ff00aa" stroke-width="0.45" stroke-dasharray="2,1.5"/>`);
    out.push(`<rect x="${xFold1}" y="${yTrimT}" width="${SPINE_W}" height="${TRIM_H}" fill="rgba(255,0,170,0.08)"/>`);
    // Small legend labels in bleed strip
    out.push(`<text x="${xTrimL + 2}" y="2.1" font-family="Space Mono, monospace" font-size="2.1" fill="#0088aa">TRIM: ${dim.insertWidthMm}x${TRIM_H}mm (BLEED: ${BLEED}mm)</text>`);
    out.push(`<text x="${(xFold1 + xFold2) / 2}" y="2.1" text-anchor="middle" font-family="Space Mono, monospace" font-size="1.9" fill="#cc0088">SPINE ${SPINE_W}mm</text>`);
    out.push(`<text x="${xTrimL + 2}" y="${TOTAL_H - 0.8}" font-family="Space Mono, monospace" font-size="2" fill="#cc0088">${isPage2 ? 'INSIDE LEFT (FRONT/CLIPS) ' + FRONT_W + 'mm' : 'OUTER BACK ' + BACK_W + 'mm'}</text>`);
    out.push(`<text x="${xTrimR - 2}" y="${TOTAL_H - 0.8}" text-anchor="end" font-family="Space Mono, monospace" font-size="2" fill="#cc0088">${isPage2 ? 'INSIDE RIGHT (CART BAY) ' + BACK_W + 'mm' : 'OUTER FRONT ' + FRONT_W + 'mm'}</text>`);
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TOTAL_W} ${TOTAL_H}" width="${TOTAL_W}mm" height="${TOTAL_H}mm" style="position:absolute;inset:0;width:${TOTAL_W}mm;height:${TOTAL_H}mm;pointer-events:none;z-index:999;">${out.join('')}</svg>`;
}

function buildCaseWrapHtml({ frontCoverUrl, coverFitMode = 'contain', qrSvg, barcodeSvg, showGuide = false, includePage2 = true }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<link rel="stylesheet" href="${fontsCssUrl}" />
<style>
  @page {
    size: ${TOTAL_W}mm ${TOTAL_H}mm;
    margin: 0;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    margin: 0;
    padding: 0;
    background: #14182b;
    color: #f7efe1;
    font-family: 'Space Mono', monospace;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet {
    position: relative;
    width: ${TOTAL_W}mm;
    height: ${TOTAL_H}mm;
    overflow: hidden;
    page-break-after: always;
    background: #14182b;
  }
  .sheet:last-child { page-break-after: auto; }

  .art-boost {
    filter: ${imgFilter};
  }

  /* ==================== PAGE 1: OUTER WRAP ==================== */
  /* BACK PANEL spans x=0 .. BLEED+BACK_W (includes left, top, bottom bleed) */
  .outer-back {
    position: absolute;
    left: 0;
    top: 0;
    width: ${BLEED + BACK_W}mm;
    height: ${TOTAL_H}mm;
    background: linear-gradient(175deg, #1b2240 0%, #171c33 52%, #111526 100%);
    overflow: hidden;
  }
  .back-bg-tint {
    position: absolute;
    inset: 0;
    background: url('${ASSETS.bgBeach}') center/cover no-repeat;
    opacity: 0.14;
    image-rendering: pixelated;
  }
  .back-inner {
    position: absolute;
    left: ${BLEED + 4.2}mm;
    right: 4.2mm;
    top: ${BLEED + 4.0}mm;
    bottom: ${BLEED + 3.6}mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  /* Header banner */
  .back-head {
    border-bottom: 0.65mm solid #f4b41a;
    padding-bottom: 2.2mm;
  }
  .back-kicker {
    display: inline-block;
    background: #c81d25;
    color: #fff6e0;
    font-family: 'Silkscreen', monospace;
    font-size: 5.5pt;
    font-weight: 700;
    letter-spacing: 0.5px;
    padding: 0.55mm 1.8mm;
    border: 0.35mm solid #0a0d1a;
    margin-bottom: 1.2mm;
  }
  .back-tagline {
    font-family: 'Press Start 2P', monospace;
    font-size: 7.4pt;
    line-height: 1.38;
    color: #ffe082;
    text-shadow: 0.35mm 0.35mm 0 #5b2100;
    margin-bottom: 1.4mm;
  }
  .back-blurb {
    font-family: 'Space Mono', monospace;
    font-size: 5.8pt;
    line-height: 1.36;
    color: #efe5d1;
  }

  /* 4 mini screenshots */
  .shots-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2.2mm;
    margin-top: 1mm;
  }
  .shot {
    position: relative;
    height: 24.5mm;
    border: 0.55mm solid #f4b41a;
    box-shadow: 0.65mm 0.65mm 0 #090c18;
    overflow: hidden;
    background: #0d1020;
  }
  .shot .bg-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    image-rendering: pixelated;
  }
  .shot .shot-label {
    position: absolute;
    left: 0; right: 0; bottom: 0;
    background: rgba(15, 20, 38, 0.88);
    color: #ffe082;
    font-family: 'Silkscreen', monospace;
    font-size: 4.5pt;
    padding: 0.55mm 1.2mm;
    letter-spacing: 0.2px;
    border-top: 0.25mm solid #f4b41a;
  }
  .shot .sprite-overlay {
    position: absolute;
    image-rendering: pixelated;
    filter: drop-shadow(0.3mm 0.45mm 0 rgba(0,0,0,0.65));
  }

  /* Reviews */
  .reviews-box {
    background: rgba(12, 16, 32, 0.82);
    border: 0.45mm solid #3c486e;
    border-left: 1.2mm solid #ff6b6b;
    padding: 1.8mm 2.2mm;
  }
  .reviews-title {
    font-family: 'Silkscreen', monospace;
    font-size: 4.8pt;
    font-weight: 700;
    color: #ff8e8e;
    letter-spacing: 0.5px;
    margin-bottom: 1.1mm;
  }
  .rev {
    font-size: 5.15pt;
    line-height: 1.28;
    color: #f7efe1;
    margin-bottom: 1.05mm;
  }
  .rev:last-child { margin-bottom: 0; }
  .rev .stars { color: #f4b41a; font-weight: 700; }
  .rev .src { color: #9fc2d8; font-style: italic; }

  /* Parody Specs pills */
  .specs-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.2mm 2mm;
  }
  .spec-item {
    display: flex;
    align-items: center;
    gap: 1.2mm;
    background: rgba(255,255,255,0.06);
    border: 0.3mm solid rgba(244,180,26,0.45);
    padding: 0.85mm 1.3mm;
    font-size: 4.85pt;
    font-weight: 700;
    color: #f7efe1;
  }
  .spec-dot {
    width: 2.3mm; height: 2.3mm;
    background: #20b2aa;
    border: 0.25mm solid #090c18;
    flex-shrink: 0;
  }

  /* Bottom Bar: Rating | QR | Barcode */
  .back-bottom {
    display: flex;
    align-items: stretch;
    gap: 2.1mm;
    padding-top: 1.4mm;
    border-top: 0.45mm solid rgba(244,180,26,0.65);
  }
  .rating-card {
    flex: 1.38;
    background: #ffffff;
    color: #151a2e;
    border: 0.5mm solid #151a2e;
    display: flex;
    overflow: hidden;
  }
  .rating-left {
    width: 14.5mm;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    border-right: 0.45mm solid #151a2e;
    background: #f5f5f5;
    padding: 0.6mm;
    flex-shrink: 0;
  }
  .rating-left .code {
    font-family: 'Silkscreen', monospace;
    font-weight: 700;
    font-size: 6.2pt;
    line-height: 1;
    color: #151a2e;
    white-space: nowrap;
  }
  .rating-left .mini {
    font-size: 3.1pt;
    font-weight: 700;
    text-align: center;
    margin-top: 0.6mm;
    line-height: 1.1;
  }
  .rating-right {
    padding: 0.9mm 1.2mm;
    font-size: 3.7pt;
    line-height: 1.28;
    color: #151a2e;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .rating-right strong {
    font-family: 'Silkscreen', monospace;
    font-size: 3.9pt;
    display: block;
    margin-bottom: 0.4mm;
  }
  .qr-card {
    width: 21mm;
    background: #ffffff;
    border: 0.5mm solid #151a2e;
    padding: 0.9mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .qr-card .qr-box {
    width: 16.5mm;
    height: 16.5mm;
  }
  .qr-card .qr-box svg {
    width: 100%; height: 100%; display: block;
  }
  .qr-card .qr-cap {
    font-family: 'Silkscreen', monospace;
    font-size: 3.2pt;
    color: #151a2e;
    text-align: center;
    margin-top: 0.45mm;
    line-height: 1.15;
    font-weight: 700;
  }
  .barcode-card {
    width: 25.5mm;
    background: #ffffff;
    border: 0.5mm solid #151a2e;
    padding: 1.1mm 1.2mm 0.8mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex-shrink: 0;
  }
  .barcode-card .bc-svg {
    height: 11.5mm;
    width: 100%;
  }
  .barcode-card .bc-txt {
    font-family: 'Space Mono', monospace;
    font-size: 3.55pt;
    font-weight: 700;
    color: #151a2e;
    text-align: center;
    letter-spacing: 0.15px;
  }
  .barcode-card .bc-ser {
    font-family: 'Silkscreen', monospace;
    font-size: 3.3pt;
    color: #c81d25;
    text-align: center;
    border-top: 0.25mm solid #ccc;
    padding-top: 0.4mm;
  }
  .legal-line {
    font-size: 3.15pt;
    color: #9ba5c4;
    text-align: center;
    margin-top: 0.9mm;
    letter-spacing: 0.05px;
    white-space: nowrap;
  }

  /* SPINE PANEL */
  .outer-spine {
    position: absolute;
    left: ${BLEED + BACK_W}mm;
    top: 0;
    width: ${SPINE_W}mm;
    height: ${TOTAL_H}mm;
    background: #c81d25;
    border-left: 0.25mm solid #8c0c14;
    border-right: 0.25mm solid #8c0c14;
    overflow: hidden;
  }
  .spine-inner {
    position: absolute;
    top: ${BLEED}mm;
    bottom: ${BLEED}mm;
    left: 0; right: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 4.5mm 0 5mm;
  }
  .spine-top-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.5mm;
  }
  .spine-badge {
    background: #151a2e;
    color: #ffe082;
    font-family: 'Silkscreen', monospace;
    font-size: 3.6pt;
    font-weight: 700;
    padding: 0.8mm 0.4mm;
    border: 0.3mm solid #ffe082;
    text-align: center;
    width: 8.4mm;
    white-space: nowrap;
    letter-spacing: -0.1px;
  }
  .spine-mini-bar {
    width: 6.5mm;
    height: 0.55mm;
    background: rgba(255,224,130,0.65);
  }
  .spine-title-wrap {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
  }
  .spine-title {
    writing-mode: vertical-rl;
    text-orientation: mixed;
    font-family: 'Silkscreen', monospace;
    font-weight: 700;
    font-size: 7.1pt;
    letter-spacing: 1.1px;
    color: #fff8ea;
    text-shadow: 0.3mm 0.3mm 0 #66070d;
    white-space: nowrap;
  }
  .spine-bottom {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.3mm;
  }
  .spine-emblem {
    width: 7.4mm;
    height: 7.4mm;
    background: #151a2e;
    border: 0.35mm solid #ffe082;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.6mm;
  }
  .spine-emblem img {
    width: 100%; height: 100%;
    object-fit: contain;
    image-rendering: pixelated;
  }
  .spine-code {
    font-family: 'Space Mono', monospace;
    font-size: 3.4pt;
    font-weight: 700;
    color: #ffe082;
    letter-spacing: 0.2px;
  }

  /* FRONT PANEL spans x=BLEED+BACK_W+SPINE_W .. TOTAL_W (includes top, bottom, right bleed) */
  .outer-front {
    position: absolute;
    left: ${BLEED + BACK_W + SPINE_W}mm;
    top: 0;
    width: ${FRONT_W + BLEED}mm;
    height: ${TOTAL_H}mm;
    overflow: hidden;
    background: #10162c;
  }
  .outer-front img.cover-blur-bg {
    position: absolute;
    inset: -6mm;
    width: calc(100% + 12mm);
    height: calc(100% + 12mm);
    object-fit: cover;
    filter: blur(10px) brightness(0.42) saturate(1.1);
  }
  .outer-front img.cover-full {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    padding: ${BLEED}mm ${BLEED + 0.3}mm ${BLEED}mm 0.3mm;
    object-fit: contain;
    object-position: center;
    image-rendering: auto;
    filter: drop-shadow(0 0 6mm rgba(10,12,24,0.85));
  }
  .outer-front .cover-exact {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
  }

  /* ==================== PAGE 2: INSIDE REVERSE ART ==================== */
  /* Duplex short-edge flip: LEFT = FRONT-inside (clips & NFC card, 99.0mm), MIDDLE = SPINE (10.5mm), RIGHT = BACK-inside (cart bay, 98.5mm) */
  .in-left {
    position: absolute;
    left: 0; top: 0;
    width: ${BLEED + FRONT_W}mm;
    height: ${TOTAL_H}mm;
    overflow: hidden;
    background: #191d32;
  }
  .in-spine {
    position: absolute;
    left: ${BLEED + FRONT_W}mm;
    top: 0;
    width: ${SPINE_W}mm;
    height: ${TOTAL_H}mm;
    background: #151a2e;
    border-left: 0.25mm dashed rgba(255,224,130,0.28);
    border-right: 0.25mm dashed rgba(255,224,130,0.28);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .in-spine-txt {
    writing-mode: vertical-rl;
    font-family: 'Silkscreen', monospace;
    font-size: 4.5pt;
    letter-spacing: 2px;
    color: rgba(255,224,130,0.45);
  }
  .in-right {
    position: absolute;
    left: ${BLEED + FRONT_W + SPINE_W}mm;
    top: 0;
    width: ${BACK_W + BLEED}mm;
    height: ${TOTAL_H}mm;
    overflow: hidden;
    background: #191d32;
  }
  .in-bg-shack {
    position: absolute; inset: 0;
    background: url('${ASSETS.bgShack}') center/cover no-repeat;
    opacity: 0.26;
    image-rendering: pixelated;
  }
  .in-bg-night {
    position: absolute; inset: 0;
    background: url('${ASSETS.bgDrop}') center/cover no-repeat;
    opacity: 0.22;
    image-rendering: pixelated;
  }
  .in-tint {
    position: absolute; inset: 0;
    background: radial-gradient(circle at center, rgba(21,26,46,0.42) 0%, rgba(16,20,38,0.82) 100%);
  }
  .in-left-safe {
    position: absolute;
    left: ${BLEED + 6}mm;
    right: 6mm;
    top: ${BLEED + 8}mm;
    bottom: ${BLEED + 8}mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
  }
  .in-heading {
    font-family: 'Press Start 2P', monospace;
    font-size: 7pt;
    color: #ffe082;
    letter-spacing: 0.5px;
    text-align: center;
    text-shadow: 0.3mm 0.3mm 0 #090c18;
  }
  .in-steps {
    width: 100%;
    background: rgba(15, 20, 38, 0.78);
    border: 0.45mm solid rgba(244,180,26,0.55);
    padding: 3mm 3.5mm;
    font-size: 5.8pt;
    line-height: 1.55;
    color: #f7efe1;
  }
  .in-steps .snum {
    color: #ffe082;
    font-family: 'Silkscreen', monospace;
    font-weight: 700;
  }
  /* Dashed exact NFC card resting outline: 85.6 x 54 mm */
  .nfc-slot-guide {
    width: 85.6mm;
    height: 54mm;
    border: 0.55mm dashed rgba(255,224,130,0.68);
    border-radius: 3.18mm;
    background: rgba(255,255,255,0.04);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2mm;
    text-align: center;
  }
  .nfc-slot-guide .lbl {
    font-family: 'Silkscreen', monospace;
    font-size: 6pt;
    color: #ffe082;
    letter-spacing: 0.4px;
  }
  .nfc-slot-guide .sub {
    font-size: 4.8pt;
    color: #cfd8eb;
  }
  .in-left-foot {
    font-size: 4.8pt;
    color: rgba(247,239,225,0.72);
    text-align: center;
    line-height: 1.35;
  }

  /* Right panel easter egg (cartridge bay side) */
  .in-right-safe {
    position: absolute;
    left: 6mm;
    right: ${BLEED + 6}mm;
    top: ${BLEED + 8}mm;
    bottom: ${BLEED + 8}mm;
    border: 0.8mm double rgba(244,180,26,0.58);
    padding: 4.5mm 4mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    text-align: center;
    background: rgba(15, 20, 38, 0.45);
  }
  .egg-badge {
    background: #c81d25;
    color: #fff6dc;
    font-family: 'Silkscreen', monospace;
    font-size: 5pt;
    padding: 1mm 2.6mm;
    border: 0.4mm solid #ffe082;
    letter-spacing: 0.6px;
  }
  .egg-title {
    font-family: 'Press Start 2P', monospace;
    font-size: 10pt;
    line-height: 1.45;
    color: #ffe082;
    text-shadow: 0.45mm 0.45mm 0 #661900;
  }
  .egg-charm {
    font-family: 'Silkscreen', monospace;
    font-size: 8.5pt;
    font-weight: 700;
    color: #49e6c7;
    background: rgba(15,20,38,0.85);
    border: 0.4mm solid #49e6c7;
    padding: 1.3mm 3.5mm;
  }
  .egg-duo {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 5mm;
    padding: 2mm 0;
  }
  .egg-duo img {
    height: 22mm;
    image-rendering: pixelated;
    filter: drop-shadow(0.6mm 0.8mm 0 rgba(0,0,0,0.65));
  }
  .egg-quote {
    background: rgba(12, 16, 30, 0.82);
    border-left: 1mm solid #ff6b6b;
    padding: 2.2mm 2.8mm;
    font-size: 5.5pt;
    line-height: 1.4;
    color: #f7efe1;
    font-style: italic;
    width: 100%;
  }
  .egg-quote .who {
    display: block;
    margin-top: 1mm;
    font-style: normal;
    font-family: 'Silkscreen', monospace;
    font-size: 4.5pt;
    color: #ffe082;
  }
  .cart-box-outline {
    width: 31mm;
    height: 36mm;
    border: 0.4mm dashed rgba(255,255,255,0.28);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 4.1pt;
    color: rgba(255,255,255,0.45);
    font-family: 'Silkscreen', monospace;
    text-align: center;
    padding: 1.5mm;
  }
  .egg-collage-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3mm;
    opacity: 0.9;
  }
  .egg-collage-row img {
    height: 9mm;
    image-rendering: pixelated;
  }
</style>
</head>
<body>

<!-- ==================== PAGE 1: OUTER WRAP ==================== -->
<div class="sheet">
  <div class="outer-back art-boost">
    <div class="back-bg-tint"></div>
    <div class="back-inner">

      <div class="back-head">
        <span class="back-kicker">GOKARNA &bull; BANGALORE &bull; 100% REAL EVENTS</span>
        <div class="back-tagline">ONE RIVER. ZERO DRY TOWELS.<br/>EXACTLY ONE GOOD DECISION.</div>
        <div class="back-blurb">
          Experience the gloriously chaotic origin story—from betraying a passenger on the Kali River rapids to getting utterly humbled at Carrom after three beers. Survive a 2-bottle beach shower, outsmart your own brain one bus stop early, and win the finest plastic blaster in the mall!
        </div>
      </div>

      <div class="shots-grid">
        <div class="shot">
          <img class="bg-img" src="${ASSETS.bgDrop}" />
          <img class="sprite-overlay" src="${ASSETS.raftDrop}" style="width:17mm;left:50%;top:46%;transform:translate(-50%,-50%) rotate(-9deg);" />
          <div class="shot-label">CH.1 &bull; &ldquo;SIT IN FRONT &amp; CHILL!&rdquo;</div>
        </div>
        <div class="shot">
          <img class="bg-img" src="${ASSETS.bgCarrom}" style="object-position:center 55%;" />
          <img class="sprite-overlay" src="${ASSETS.striker}" style="width:6.5mm;left:7mm;bottom:6mm;" />
          <img class="sprite-overlay" src="${ASSETS.coinQueen}" style="width:5.5mm;left:50%;top:44%;transform:translate(-50%,-50%);" />
          <img class="sprite-overlay" src="${ASSETS.beerMug}" style="width:6.8mm;right:3mm;bottom:5.5mm;" />
          <div class="shot-label">CH.2 &bull; CARROM SHARK ENGINE</div>
        </div>
        <div class="shot">
          <img class="bg-img" src="${ASSETS.bgShack}" />
          <img class="sprite-overlay" src="${ASSETS.meFlexPose}" style="height:13mm;left:6mm;bottom:5mm;" />
          <img class="sprite-overlay" src="${ASSETS.gfWalkIdle}" style="height:12.5mm;right:7mm;bottom:5mm;" />
          <div class="shot-label">CH.3 &bull; PEAK FITNESS VS. NO GLASSES</div>
        </div>
        <div class="shot">
          <img class="bg-img" src="${ASSETS.bgArcade}" />
          <img class="sprite-overlay" src="${ASSETS.meWalkArcade}" style="height:12.5mm;left:9mm;bottom:5mm;" />
          <img class="sprite-overlay" src="${ASSETS.gfWalkArcade}" style="height:12.5mm;left:18mm;bottom:5mm;" />
          <img class="sprite-overlay" src="${ASSETS.monsterGold}" style="width:7.2mm;right:4mm;top:2.5mm;" />
          <div class="shot-label">CH.5 &bull; ARCADE TICKET HUSTLE</div>
        </div>
      </div>

      <div class="reviews-box">
        <div class="reviews-title">&#9733; CRITICAL REVIEWS &amp; UNVERIFIED QUOTES &#9733;</div>
        <div class="rev"><span class="stars">10/10</span> &mdash; &ldquo;I literally told him not to steer into the waterfall.&rdquo; <span class="src">&mdash; Her</span></div>
        <div class="rev"><span class="stars">9/10</span> &mdash; &ldquo;Is that a wave or a very blurry coconut tree?&rdquo; <span class="src">&mdash; Her Eyes Without Glasses</span></div>
        <div class="rev"><span class="stars">5/5</span> &mdash; &ldquo;Best two drinking bottles I&rsquo;ve ever showered with.&rdquo; <span class="src">&mdash; Gokarna Beach Shack Monthly</span></div>
      </div>

      <div class="specs-grid">
        <div class="spec-item"><span class="spec-dot"></span>1&ndash;2 Players (2P Carrom)</div>
        <div class="spec-item"><span class="spec-dot" style="background:#f4b41a;"></span>Handheld Android PWA</div>
        <div class="spec-item"><span class="spec-dot" style="background:#ff6b6b;"></span>Zero Dry Towels Mode</div>
        <div class="spec-item"><span class="spec-dot" style="background:#8b5cf6;"></span>Beer Drift Engine v1.0</div>
      </div>

      <div>
        <div class="back-bottom">
          <div class="rating-card">
            <div class="rating-left">
              <div class="code">${config.meta.ratingBadge}</div>
              <div class="mini">RATED<br/>COZY</div>
            </div>
            <div class="rating-right">
              <strong>${config.meta.ratingTitle}</strong>
              ${config.meta.ratingDescriptors.join(' &bull; ')}
            </div>
          </div>

          <div class="qr-card">
            <div class="qr-box">${qrSvg}</div>
            <div class="qr-cap">TAP NFC CARD<br/>OR SCAN</div>
          </div>

          <div class="barcode-card">
            <div class="bc-svg">${barcodeSvg}</div>
            <div class="bc-txt">${config.meta.barcodeText}</div>
            <div class="bc-ser">${config.meta.serialCode}</div>
          </div>
        </div>
        <div class="legal-line">
          &copy; 2026 OriginStory Scrapbook Labs &bull; System Req: 1 Android Phone + Round Glasses + 0 Swimming Ability &bull; Save Slot 01
        </div>
      </div>

    </div>
  </div>

  <!-- SPINE -->
  <div class="outer-spine art-boost">
    <div class="spine-inner">
      <div class="spine-top-block">
        <div class="spine-badge">${config.meta.spineBadge}</div>
        <div class="spine-mini-bar"></div>
      </div>

      <div class="spine-title-wrap">
        <div class="spine-title">GOKARNA &amp; THE FIRST DATE</div>
      </div>

      <div class="spine-bottom">
        <div class="spine-emblem">
          <img src="${ASSETS.raftDrop}" alt="raft" />
        </div>
        <div class="spine-code">GOK-01</div>
      </div>
    </div>
  </div>

  <!-- FRONT COVER -->
  <div class="outer-front art-boost">
    ${coverFitMode === 'contain'
      ? `<img class="cover-blur-bg" src="${frontCoverUrl}" alt="" />
         <img class="cover-full" src="${frontCoverUrl}" alt="Front Cover" />
         <div style="position:absolute;top:0;left:0;right:0;height:14mm;background:linear-gradient(180deg,#111a34 0%,rgba(17,26,52,0) 100%);z-index:1;"></div>`
      : `<img class="cover-exact" src="${frontCoverUrl}" alt="Front Cover" />`}
  </div>

  ${buildCropMarksSvg(false, showGuide)}
</div>

${includePage2 ? `
<!-- ==================== PAGE 2: INSIDE REVERSE ART ==================== -->
<div class="sheet">
  <!-- LEFT (behind FRONT cover = Switch case clips & NFC card!) -->
  <div class="in-left art-boost">
    <div class="in-bg-shack"></div>
    <div class="in-tint"></div>
    <div class="in-left-safe">
      <div class="in-heading">QUICK LAUNCH GUIDE</div>

      <div class="in-steps">
        <div><span class="snum">1.</span> Unlock your Android phone (landscape ready!).</div>
        <div><span class="snum">2.</span> Tap the <strong>NFC Game Key Card</strong> to top edge.</div>
        <div><span class="snum">3.</span> Tap <strong>&ldquo;Add to Home Screen&rdquo;</strong> for offline saves &amp; fullscreen mode.</div>
      </div>

      <div class="nfc-slot-guide">
        <div class="lbl">[ NFC GAME KEY CARD ]</div>
        <div class="sub">85.6 &times; 54 mm &bull; SLIDES UNDER CLIPS HERE</div>
        <div class="sub" style="color:#ff8e8e;">No NFC? Scan the QR code on the back!</div>
      </div>

      <div class="in-left-foot">
        GOKARNA &amp; THE FIRST DATE &bull; ${config.meta.serialCode}<br/>
        Save data persists locally on your device. Gyroscope toggleable in-game.
      </div>
    </div>
  </div>

  <!-- INNER SPINE -->
  <div class="in-spine">
    <div class="in-spine-txt">VOL. 1 &bull; ORIGIN STORY</div>
  </div>

  <!-- RIGHT (behind BACK cover = cartridge bay easter egg!) -->
  <div class="in-right art-boost">
    <div class="in-bg-night"></div>
    <div class="in-tint"></div>
    <div class="in-right-safe">
      <span class="egg-badge">&#9733; SECRET ACHIEVEMENT &#9733;</span>

      <div>
        <div class="egg-title">YOU OPENED<br/>THE CASE!</div>
        <div style="margin-top:2.5mm;"><span class="egg-charm">+10 CHARM POINTS</span></div>
      </div>

      <div class="egg-duo">
        <img src="${ASSETS.gfWalkIdle}" />
        <img src="${ASSETS.meWalkShirtless}" />
        <img src="${ASSETS.gfWalkArcade}" />
        <img src="${ASSETS.meWalkArcade}" />
      </div>

      <div class="cart-box-outline">
        CARTRIDGE BAY<br/>(Optional Dummy<br/>Cartridge Sticker!)
      </div>

      <div class="egg-quote">
        &ldquo;You looked me dead in the eyes and said &lsquo;sit in front and chill&rsquo; before steering into EVERY rapid.&rdquo;
        <span class="who">&mdash; CHAPTER 3, SUNSET SHACK</span>
      </div>

      <div class="egg-collage-row">
        <img src="${ASSETS.raftTop}" />
        <img src="${ASSETS.striker}" />
        <img src="${ASSETS.coinQueen}" />
        <img src="${ASSETS.beerMug}" />
        <img src="${ASSETS.bus}" />
      </div>
    </div>
  </div>

  ${buildCropMarksSvg(true, showGuide)}
</div>
` : ''}

</body>
</html>`;
}

async function main() {
  console.log('1) Generating alternate cover box_front_2.png (1806x2958 — exact Switch front aspect ratio!)...');
  const bf2HtmlPath = path.join(PRINTABLES_DIR, 'templates', '_box_front_2.html');
  fs.writeFileSync(bf2HtmlPath, buildBoxFront2Html(), 'utf-8');
  const bf2OutPath = path.join(PRINTABLES_DIR, 'raw', 'box_front_2.png');
  await renderHtmlToPng({
    htmlPath: bf2HtmlPath,
    pngPath: bf2OutPath,
    widthPx: 1806,
    heightPx: 2958,
    config
  });
  console.log('   Saved:', bf2OutPath);

  console.log('2) Generating vector QR code and barcode SVGs...');
  const qrSvg = await generateQrSvg(config.urls.gameUrl, { ecl: 'M', margin: 1 });
  const barcodeSvg = generateBarcodeSvg(config.meta.barcodeText, { height: 32 });

  console.log('3) Writing printables/templates/case_wrap.html...');
  const caseWrapPath = path.join(PRINTABLES_DIR, 'templates', 'case_wrap.html');
  const htmlMain = buildCaseWrapHtml({
    frontCoverUrl: ASSETS.cover1,
    qrSvg,
    barcodeSvg,
    showGuide: false,
    includePage2: true
  });
  fs.writeFileSync(caseWrapPath, htmlMain, 'utf-8');

  console.log('4) Rendering 01_switch_case_wrap.pdf (box_front_1.png, watermark-cleaned)...');
  const res1 = await renderHtmlToPdf({
    htmlPath: caseWrapPath,
    pdfPath: path.join(OUT_DIR, '01_switch_case_wrap.pdf'),
    previewPrefix: '01_case_wrap',
    previewDpi: 150,
    config
  });
  console.log('   PDF:', res1.pdfPath, `(${res1.pages} pp, ${res1.pageSize})`);
  console.log('   Previews:', res1.previewFiles.join(', '));

  console.log('5) Rendering 01_switch_case_wrap_cover2.pdf (box_front_2.png comparison)...');
  const caseWrap2Path = path.join(PRINTABLES_DIR, 'templates', 'case_wrap_cover2.html');
  fs.writeFileSync(
    caseWrap2Path,
    buildCaseWrapHtml({
      frontCoverUrl: toFileUrl(bf2OutPath),
      coverFitMode: 'exact',
      qrSvg,
      barcodeSvg,
      showGuide: false,
      includePage2: true
    }),
    'utf-8'
  );
  const res2 = await renderHtmlToPdf({
    htmlPath: caseWrap2Path,
    pdfPath: path.join(OUT_DIR, '01_switch_case_wrap_cover2.pdf'),
    previewPrefix: '01_case_wrap_cover2',
    previewDpi: 150,
    config
  });
  console.log('   PDF:', res2.pdfPath, `(${res2.pages} pp, ${res2.pageSize})`);

  console.log('6) Rendering fold-guide overlay previews (01_case_wrap_guide.png)...');
  const guideHtmlPath = path.join(PRINTABLES_DIR, 'templates', '_case_wrap_guide.html');
  fs.writeFileSync(
    guideHtmlPath,
    buildCaseWrapHtml({
      frontCoverUrl: ASSETS.cover1,
      qrSvg,
      barcodeSvg,
      showGuide: true,
      includePage2: true
    }),
    'utf-8'
  );
  const resGuide = await renderHtmlToPdf({
    htmlPath: guideHtmlPath,
    pdfPath: path.join(PREVIEW_DIR, '_01_case_wrap_guide.pdf'),
    previewPrefix: '01_case_wrap_guide',
    previewDpi: 150,
    config
  });
  // Rename -1 / -2 cleanly so guide path matches prompt expectation
  if (fs.existsSync(path.join(PREVIEW_DIR, '01_case_wrap_guide-1.png'))) {
    fs.copyFileSync(
      path.join(PREVIEW_DIR, '01_case_wrap_guide-1.png'),
      path.join(PREVIEW_DIR, '01_case_wrap_guide.png')
    );
  }
  console.log('   Guides:', resGuide.previewFiles.join(', '));
  console.log('PHASE 1 COMPLETE!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
