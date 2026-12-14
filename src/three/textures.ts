import * as THREE from 'three';
import { DryerState, TouchButtonId } from '../types/dryer';

function setupColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 16);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Upper front branding decal ("KRISBOW®" and "JET HAND DRYER")
 */
export function createFrontBrandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // KRISBOW® italic brushed silver-gray logo (upper-left)
  ctx.save();
  ctx.translate(155, 170);
  ctx.transform(1, 0, -0.22, 1, 0, 0);
  ctx.font = '800 54px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#8d9299';
  ctx.letterSpacing = '1px';
  ctx.fillText('KRISBOW', 0, 0);
  ctx.restore();

  // ® mark
  ctx.font = '600 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#8d9299';
  ctx.fillText('®', 416, 146);

  // Crisp underline under KRISBOW
  ctx.fillStyle = '#9aa0a7';
  ctx.fillRect(148, 179, 258, 3.5);

  // "JET HAND DRYER" subtle light gray label (mid-right)
  ctx.font = '500 32px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#9ca1a8';
  ctx.textAlign = 'right';
  ctx.fillText('JET HAND DRYER', 895, 290);

  return setupColorTexture(canvas, maxAnisotropy);
}

/**
 * Lower front safety warning & water flow instruction decal
 */
export function createFrontWarningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle translucent matte sticker backing
  ctx.fillStyle = 'rgba(241, 242, 244, 0.92)';
  roundRect(ctx, 24, 16, 976, 736, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 185, 192, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header
  ctx.fillStyle = '#62676e';
  ctx.font = '600 32px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Please read carefully before using', 512, 72);

  // Left top box: WARNING
  ctx.strokeStyle = '#aeb3ba';
  ctx.lineWidth = 2;
  roundRect(ctx, 58, 102, 434, 212, 8);
  ctx.stroke();

  // Header tab
  ctx.fillStyle = '#e7e9ec';
  roundRect(ctx, 118, 90, 314, 34, 6);
  ctx.fill();
  ctx.strokeStyle = '#aeb3ba';
  ctx.stroke();

  ctx.fillStyle = '#5f646b';
  ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲  WARNING', 275, 114);

  ctx.fillStyle = '#686d74';
  ctx.font = '400 17px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  const leftWarn1 = [
    '• Insert both hands gently into drying bay.',
    '• Do not insert fingers or objects into jet nozzles.',
    '• Disconnect main power supply before cleaning',
    '  or performing internal filter maintenance.',
    '• Keep unit mounted securely on dry wall surface.',
  ];
  leftWarn1.forEach((line, i) => ctx.fillText(line, 74, 154 + i * 29));

  // Left middle box: CAUTION
  roundRect(ctx, 58, 336, 434, 246, 8);
  ctx.strokeStyle = '#aeb3ba';
  ctx.stroke();

  ctx.fillStyle = '#e7e9ec';
  roundRect(ctx, 118, 324, 314, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5f646b';
  ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲  CAUTION', 275, 348);

  ctx.fillStyle = '#686d74';
  ctx.font = '400 17px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  const leftWarn2 = [
    '• Clean HEPA air filter every 30 days of use.',
    '• Do not spray water directly into air intakes.',
    '• Wipe exterior shell with soft neutral cloth.',
    '• Empty drain tray before water reaches max.',
    '• Ensure sensor lens remains clean & unobstructed.',
    '• Rated IPX4 splash protection for washrooms.',
  ];
  leftWarn2.forEach((line, i) => ctx.fillText(line, 74, 386 + i * 29));

  // Right tall box: WARNING
  roundRect(ctx, 526, 102, 440, 480, 8);
  ctx.strokeStyle = '#aeb3ba';
  ctx.stroke();

  ctx.fillStyle = '#e7e9ec';
  roundRect(ctx, 586, 90, 320, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5f646b';
  ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WARNING', 746, 114);

  ctx.fillStyle = '#686d74';
  ctx.font = '400 16.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'left';
  const rightLines = [
    'Read all operating instructions carefully before',
    'installing or servicing this jet hand dryer.',
    'Automatic infrared sensor activates airflow',
    'within 0.2 seconds when hands enter chamber.',
    '',
    'Thermal safety cutoff automatically protects',
    'heating element if airflow is obstructed.',
    'Touch panel adjusts air temperature (25-55°C)',
    'and high-speed brushless motor velocity.',
    '',
    'Do not disassemble electrical enclosure.',
    'Service must be performed by qualified',
    'technicians using genuine Krisbow parts.',
    'Voltage: 220-240V~ 50/60Hz | Power: 1650W.',
  ];
  rightLines.forEach((line, i) => ctx.fillText(line, 544, 152 + i * 29));

  // Bottom callout 1: WATER FLOW
  ctx.fillStyle = '#757a82';
  roundRect(ctx, 58, 608, 94, 96, 8);
  ctx.fill();
  drawDownArrow(ctx, 105, 656, 26, '#f4f6f8');

  ctx.strokeStyle = '#aeb3ba';
  roundRect(ctx, 158, 608, 334, 96, 8);
  ctx.stroke();
  ctx.fillStyle = '#5c6168';
  ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WATER FLOW', 325, 649);
  ctx.font = '400 16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#72777e';
  ctx.fillText('Excess water drains down to base tray', 325, 680);

  // Bottom callout 2: WATER TRAY
  ctx.fillStyle = '#757a82';
  roundRect(ctx, 526, 608, 94, 96, 8);
  ctx.fill();
  drawDownArrow(ctx, 573, 656, 26, '#f4f6f8');

  ctx.strokeStyle = '#aeb3ba';
  roundRect(ctx, 626, 608, 340, 96, 8);
  ctx.stroke();
  ctx.fillStyle = '#5c6168';
  ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WATER TRAY', 796, 649);
  ctx.font = '400 16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#72777e';
  ctx.fillText('Slide tray forward to empty and rinse', 796, 680);

  return setupColorTexture(canvas, maxAnisotropy);
}

/**
 * Rear brushed metallic specification plate (Image 1)
 */
export function createBackSpecTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d')!;

  // Brushed silver gradient base
  const grad = ctx.createLinearGradient(0, 0, 640, 480);
  grad.addColorStop(0, '#cfd4da');
  grad.addColorStop(0.5, '#dde1e6');
  grad.addColorStop(1, '#c3c8cf');
  ctx.fillStyle = grad;
  roundRect(ctx, 8, 8, 624, 464, 18);
  ctx.fill();

  // Fine horizontal brushed metal grain
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  for (let y = 16; y < 464; y += 3) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(624, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#9aa1aa';
  ctx.lineWidth = 3;
  roundRect(ctx, 8, 8, 624, 464, 18);
  ctx.stroke();

  // KRISBOW®
  ctx.save();
  ctx.translate(46, 98);
  ctx.transform(1, 0, -0.22, 1, 0, 0);
  ctx.font = '800 54px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#1b1f24';
  ctx.fillText('KRISBOW', 0, 0);
  ctx.restore();

  ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#1b1f24';
  ctx.fillText('®', 306, 74);
  ctx.fillRect(42, 106, 258, 3.5);

  ctx.font = '700 27px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#20242a';
  ctx.fillText('JET HAND DRYER', 44, 152);

  ctx.font = '500 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#2b3038';
  ctx.fillText('MODEL: KW18-620', 44, 198);
  ctx.fillText('VOLTAGE: 220-240V ~ 50/60Hz', 44, 238);
  ctx.fillText('RATED POWER: 1650W', 44, 278);
  ctx.fillText('WATERPROOF: IPX4', 44, 318);

  // Bottom compliance strip
  ctx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#313740';
  ctx.fillText('MADE IN CHINA', 44, 424);

  // CE mark
  ctx.font = '700 44px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#1d2127';
  ctx.fillText('CE', 356, 426);

  // RoHS checkmark
  ctx.strokeStyle = '#1d2127';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(454, 400);
  ctx.lineTo(468, 416);
  ctx.lineTo(498, 382);
  ctx.stroke();
  ctx.font = '700 16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('RoHS', 452, 434);

  // Crossed-out WEEE bin icon
  ctx.strokeStyle = '#1d2127';
  ctx.lineWidth = 3;
  ctx.strokeRect(540, 382, 34, 40);
  ctx.beginPath();
  ctx.moveTo(532, 376);
  ctx.lineTo(582, 428);
  ctx.moveTo(582, 376);
  ctx.lineTo(532, 428);
  ctx.stroke();
  ctx.fillRect(538, 428, 38, 5);

  return setupColorTexture(canvas, maxAnisotropy);
}

/**
 * Embossed "DRIP WATER TRAY" label on smoked tray front
 */
export function createDripTrayTextTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  ctx.strokeStyle = 'rgba(235, 240, 245, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 64);
  ctx.lineTo(132, 64);
  ctx.moveTo(380, 64);
  ctx.lineTo(470, 64);
  ctx.stroke();

  ctx.fillStyle = 'rgba(242, 245, 248, 0.85)';
  ctx.font = '500 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DRIP WATER TRAY', 256, 65);

  return setupColorTexture(canvas, maxAnisotropy);
}

/**
 * Soft radial studio contact shadow texture
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 240);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
  grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dynamic High-DPI Digital LCD & Capacitive Touch Control Display
 * Renders crisp temperature (°C), wind speed (m/s), drying countdown,
 * and 4 responsive touch buttons directly on the device's dark glass brow.
 */
export interface LCDButtonRegion {
  id: Exclude<TouchButtonId, null>;
  uMin: number;
  uMax: number;
  label: string;
}

export const LCD_TOUCH_REGIONS: LCDButtonRegion[] = [
  { id: 'power', uMin: 0.60, uMax: 0.695, label: 'PWR' },
  { id: 'led', uMin: 0.695, uMax: 0.79, label: 'LED' },
  { id: 'temp', uMin: 0.79, uMax: 0.885, label: 'SUHU' },
  { id: 'speed', uMin: 0.885, uMax: 0.98, label: 'ANGIN' },
];

export class LCDDisplayController {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastHash = '';

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = setupColorTexture(this.canvas, maxAnisotropy);
  }

  public update(
    state: DryerState,
    hoveredBtn: TouchButtonId,
    pressedBtn: TouchButtonId,
    animPhase: number
  ): void {
    // Quantize phase for minimal redraws while staying crisp
    const phaseStep = state.isDrying ? Math.floor(animPhase * 10) % 10 : 0;
    const hash = [
      state.powerOn,
      state.ledOn,
      state.isDrying,
      Math.ceil(state.dryingTimer),
      Math.round(state.currentTemp),
      state.targetTemp,
      Math.round(state.windSpeed),
      state.windPreset,
      hoveredBtn ?? '',
      pressedBtn ?? '',
      phaseStep,
    ].join('|');

    if (hash === this.lastHash) return;
    this.lastHash = hash;

    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;

    // Deep glossy OLED glass backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#090d14');
    bgGrad.addColorStop(0.5, '#05080d');
    bgGrad.addColorStop(1, '#0b1019');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle top specular glass reflection band
    const glassGrad = ctx.createLinearGradient(0, 0, 0, H * 0.36);
    glassGrad.addColorStop(0, 'rgba(255,255,255,0.09)');
    glassGrad.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(0, 0, W, H * 0.36);

    // Inner thin bezel frame
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 3;
    roundRect(ctx, 10, 10, W - 20, H - 20, 34);
    ctx.stroke();

    if (!state.powerOn) {
      // Standby display
      ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
      ctx.font = '600 32px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('STANDBY', 56, 108);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('SENTUH TOMBOL DAYA UNTUK MENGAKTIFKAN', 56, 158);
    } else {
      const isWarm = state.targetTemp >= 35;
      const tempColor = isWarm ? '#fb923c' : '#38bdf8';
      const windColor = state.isDrying ? '#38bdf8' : '#7dd3fc';

      // --- ZONE 1: DIGITAL TEMPERATURE ---
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('SUHU UDARA', 46, 58);

      // Large crisp digital temp
      ctx.fillStyle = tempColor;
      ctx.font = '700 84px "JetBrains Mono", monospace';
      const tempNum = `${Math.round(state.currentTemp)}`;
      ctx.fillText(tempNum, 44, 152);
      const numWidth = ctx.measureText(tempNum).width;
      ctx.font = '600 36px "JetBrains Mono", monospace';
      ctx.fillText('°C', 46 + numWidth + 4, 118);

      // Thermal mode & bar
      ctx.fillStyle = isWarm ? 'rgba(251, 146, 60, 0.9)' : 'rgba(56, 189, 248, 0.9)';
      ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(isWarm ? 'MODE HANGAT' : 'MODE DINGIN', 46, 206);

      // Divider 1
      ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.fillRect(256, 38, 2, 180);

      // --- ZONE 2: DIGITAL WIND SPEED ---
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('KECEPATAN ANGIN', 284, 58);

      ctx.fillStyle = windColor;
      ctx.font = '700 76px "JetBrains Mono", monospace';
      const speedStr = `${Math.round(state.windSpeed)}`;
      ctx.fillText(speedStr, 282, 146);
      const spdW = ctx.measureText(speedStr).width;
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.fillText('m/s', 286 + spdW + 4, 142);

      // Animated segmented airflow strength bars
      const totalBars = 8;
      const activeBars = Math.max(
        1,
        Math.round(((state.windSpeed - 55) / 45) * totalBars)
      );
      for (let i = 0; i < totalBars; i++) {
        const bx = 284 + i * 24;
        const bh = 14 + i * 2.2;
        const by = 212 - bh;
        const isLit = i < activeBars;
        const waveBoost =
          state.isDrying && isLit && i === phaseStep % activeBars ? 1 : 0;
        ctx.fillStyle = isLit
          ? waveBoost
            ? '#ffffff'
            : isWarm
            ? '#fb923c'
            : '#38bdf8'
          : 'rgba(148, 163, 184, 0.16)';
        roundRect(ctx, bx, by, 17, bh, 3);
        ctx.fill();
      }

      // Status pill text right above bars
      ctx.fillStyle = state.isDrying ? '#34d399' : 'rgba(148, 163, 184, 0.85)';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      const statusText = state.isDrying
        ? `AKTIF ${String(Math.ceil(state.dryingTimer)).padStart(2, '0')}s`
        : state.windPreset.toUpperCase();
      ctx.fillText(statusText, 488, 146);

      // Divider 2 before touch zone
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.fillRect(598, 34, 2, 188);
    }

    // --- ZONE 3: 4 RESPONSIVE CAPACITIVE TOUCH BUTTONS ---
    LCD_TOUCH_REGIONS.forEach((btn) => {
      const x1 = btn.uMin * W;
      const x2 = btn.uMax * W;
      const cx = (x1 + x2) * 0.5;
      const bw = x2 - x1 - 12;
      const bh = 176;
      const bx = cx - bw * 0.5;
      const by = (H - bh) * 0.5;

      const isHovered = hoveredBtn === btn.id;
      const isPressed = pressedBtn === btn.id;
      const isActive =
        (btn.id === 'power' && state.powerOn) ||
        (btn.id === 'led' && state.powerOn && state.ledOn) ||
        (btn.id === 'temp' && state.powerOn && state.targetTemp >= 35) ||
        (btn.id === 'speed' && state.powerOn && state.isDrying);

      // Touch key capacitive glass pad
      if (isPressed) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      } else if (isHovered) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      } else if (isActive) {
        ctx.fillStyle =
          btn.id === 'led'
            ? 'rgba(59, 130, 246, 0.18)'
            : btn.id === 'temp'
            ? 'rgba(249, 115, 22, 0.18)'
            : 'rgba(56, 189, 248, 0.14)';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      }

      roundRect(ctx, bx, by, bw, bh, 18);
      ctx.fill();

      ctx.strokeStyle = isPressed
        ? '#ffffff'
        : isHovered
        ? 'rgba(255, 255, 255, 0.65)'
        : isActive
        ? btn.id === 'led'
          ? 'rgba(96, 165, 250, 0.7)'
          : btn.id === 'temp'
          ? 'rgba(251, 146, 60, 0.7)'
          : 'rgba(56, 189, 248, 0.55)'
        : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = isPressed || isHovered ? 3 : 2;
      ctx.stroke();

      // Icon color
      let iconColor = 'rgba(148, 163, 184, 0.55)';
      if (btn.id === 'power') {
        iconColor = state.powerOn ? '#34d399' : '#f59e0b';
      } else if (state.powerOn) {
        if (btn.id === 'led') iconColor = state.ledOn ? '#60a5fa' : '#94a3b8';
        if (btn.id === 'temp') iconColor = state.targetTemp >= 35 ? '#fb923c' : '#38bdf8';
        if (btn.id === 'speed') iconColor = '#38bdf8';
      }

      drawTouchIcon(ctx, btn.id, cx, H * 0.43, iconColor);

      ctx.fillStyle =
        btn.id === 'power' || state.powerOn
          ? 'rgba(226, 232, 240, 0.92)'
          : 'rgba(148, 163, 184, 0.42)';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, cx, H * 0.72);
    });

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}

function drawTouchIcon(
  ctx: CanvasRenderingContext2D,
  id: Exclude<TouchButtonId, null>,
  cx: number,
  cy: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (id === 'power') {
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 18, -Math.PI * 0.25, Math.PI * 1.25, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.lineTo(cx, cy + 1);
    ctx.stroke();
  } else if (id === 'led') {
    // Bulb / rays
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 13, 0, Math.PI * 2);
    ctx.stroke();
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 19, cy - 2 + Math.sin(ang) * 19);
      ctx.lineTo(cx + Math.cos(ang) * 24, cy - 2 + Math.sin(ang) * 24);
      ctx.stroke();
    }
  } else if (id === 'temp') {
    // Thermometer
    ctx.beginPath();
    ctx.moveTo(cx, cy - 18);
    ctx.lineTo(cx, cy + 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 12, 9, 0, Math.PI * 2);
    ctx.fill();
    // Little degree dot
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 15, cy - 12, 4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (id === 'speed') {
    // Triple wind lines
    for (let i = -1; i <= 1; i++) {
      const y = cy + i * 11;
      const len = i === 0 ? 22 : 16;
      ctx.beginPath();
      ctx.moveTo(cx - 18, y);
      ctx.lineTo(cx - 18 + len, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 11, 5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 12, cy + 11, 5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawDownArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx, cy + size * 0.85);
  ctx.moveTo(cx - size * 0.65, cy + size * 0.2);
  ctx.lineTo(cx, cy + size * 0.9);
  ctx.lineTo(cx + size * 0.65, cy + size * 0.2);
  ctx.stroke();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
