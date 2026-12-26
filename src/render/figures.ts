import { PALETTE } from './palette';

/**
 * A hauler seen from the side, in world units drawn by the caller's transform
 * (metres, y up, origin at his feet). `lean` tilts him forward (radians),
 * `phase` animates his stride, `facing` is +1 for walking right.
 */
export function drawHauler(
  ctx: CanvasRenderingContext2D,
  lean: number,
  phase: number,
  facing: 1 | -1,
  shade = 1,
): void {
  const leg = 0.85;
  const torso = 0.6;
  const swing = Math.sin(phase) * 0.45;
  ctx.save();
  ctx.scale(facing, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const hipX = 0;
  const hipY = leg * Math.cos(Math.abs(swing) * 0.5);
  // Legs
  ctx.strokeStyle = shadeColor(PALETTE.skin, shade);
  ctx.lineWidth = 0.11;
  for (const s of [swing, -swing]) {
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    const kneeX = hipX + Math.sin(s) * leg * 0.5 + 0.04;
    const kneeY = hipY - Math.cos(s) * leg * 0.5;
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(hipX + Math.sin(s) * leg - 0.02, Math.max(0, hipY - Math.cos(s) * leg));
    ctx.stroke();
  }
  // Torso, leaning forward into the rope
  const shX = hipX + Math.sin(lean) * torso;
  const shY = hipY + Math.cos(lean) * torso;
  ctx.lineWidth = 0.16;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(shX, shY);
  ctx.stroke();
  // Kilt
  ctx.fillStyle = shadeColor(PALETTE.kilt, shade);
  ctx.beginPath();
  ctx.moveTo(hipX - 0.12, hipY + 0.08);
  ctx.lineTo(hipX + 0.14, hipY + 0.08);
  ctx.lineTo(hipX + 0.18, hipY - 0.28);
  ctx.lineTo(hipX - 0.16, hipY - 0.28);
  ctx.closePath();
  ctx.fill();
  // Head
  ctx.fillStyle = shadeColor(PALETTE.skin, shade);
  ctx.beginPath();
  ctx.arc(shX + Math.sin(lean) * 0.14, shY + Math.cos(lean) * 0.14, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // Arms reach back to the rope at about hip height
  ctx.strokeStyle = shadeColor(PALETTE.skin, shade);
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.moveTo(shX, shY - 0.05);
  ctx.lineTo(hipX - 0.25, hipY + 0.1);
  ctx.stroke();
  ctx.restore();
}

/** Darken a #rrggbb colour by a factor (1 = unchanged). */
export function shadeColor(hex: string, factor: number): string {
  if (factor === 1) return hex;
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `rgb(${r}, ${g}, ${b})`;
}

/** A sledge with a block on it, origin at the middle of the runners' bottom, length along +x. */
export function drawSledgeAndBlock(
  ctx: CanvasRenderingContext2D,
  blockLength: number,
  blockHeight: number,
  blockFill: string,
  blockLine: string,
  granite: boolean,
): void {
  const runner = blockLength + 0.5;
  const rh = 0.16;
  ctx.save();
  // Runners with an upturned front
  ctx.fillStyle = PALETTE.timber;
  ctx.beginPath();
  ctx.moveTo(-runner / 2, 0);
  ctx.lineTo(runner / 2 - 0.25, 0);
  ctx.quadraticCurveTo(runner / 2 + 0.05, 0.02, runner / 2 + 0.08, rh + 0.14);
  ctx.lineTo(runner / 2 - 0.05, rh + 0.14);
  ctx.quadraticCurveTo(runner / 2 - 0.1, rh, runner / 2 - 0.3, rh);
  ctx.lineTo(-runner / 2, rh);
  ctx.closePath();
  ctx.fill();
  // Cross-bearers
  ctx.fillStyle = PALETTE.timberLight;
  for (let x = -runner / 2 + 0.2; x < runner / 2 - 0.3; x += 0.45) ctx.fillRect(x, rh, 0.12, 0.07);
  // Block
  const y0 = rh + 0.07;
  ctx.fillStyle = blockFill;
  ctx.fillRect(-blockLength / 2, y0, blockLength, blockHeight);
  if (granite) {
    ctx.fillStyle = PALETTE.graniteFleck;
    let seed = 7;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const flecks = Math.round(blockLength * blockHeight * 40);
    for (let i = 0; i < flecks; i++) {
      ctx.fillRect(-blockLength / 2 + rnd() * blockLength, y0 + rnd() * blockHeight, 0.04, 0.04);
    }
  }
  ctx.strokeStyle = blockLine;
  ctx.lineWidth = 0.03;
  ctx.strokeRect(-blockLength / 2, y0, blockLength, blockHeight);
  // Lashing ropes
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 0.035;
  for (const f of [-0.3, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(blockLength * f, rh);
    ctx.lineTo(blockLength * f, y0 + blockHeight);
    ctx.stroke();
  }
  ctx.restore();
}

/** The man on the front of the sledge pouring water, as in the Djehutihotep painting. */
export function drawPourer(ctx: CanvasRenderingContext2D, pouring: boolean, t: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.skin;
  ctx.lineWidth = 0.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0.02, 0.8);
  ctx.lineTo(0.06, 1.35);
  ctx.stroke();
  ctx.fillStyle = PALETTE.kilt;
  ctx.fillRect(-0.12, 0.55, 0.28, 0.3);
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.arc(0.08, 1.5, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // Arms holding a jar tipped forward
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.moveTo(0.06, 1.3);
  ctx.lineTo(0.38, 1.05);
  ctx.stroke();
  ctx.fillStyle = PALETTE.brick;
  ctx.beginPath();
  ctx.ellipse(0.48, 1.02, 0.16, 0.11, -0.9, 0, Math.PI * 2);
  ctx.fill();
  if (pouring) {
    ctx.strokeStyle = PALETTE.water;
    ctx.lineWidth = 0.04;
    ctx.setLineDash([0.08, 0.08]);
    ctx.lineDashOffset = -t * 2;
    ctx.beginPath();
    ctx.moveTo(0.62, 0.92);
    ctx.quadraticCurveTo(0.85, 0.6, 0.9, -0.2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
