import {
  axisRotMat3,
  getMoveRotationParams,
  isCubieInMove,
  LOCAL_FACE_NORMALS,
  LOCAL_FACE_UV,
  LUSCHER_FACE_OPTICS,
  mulMat3,
  RubiksEngineState,
  TESLA_SPHERE_RADIUS,
  transformVec3,
} from './rubiksMath';

export interface RenderOptions {
  yaw: number;
  pitch: number;
  cursorX: number;
  cursorY: number;
  bifocalEnabled: boolean;
  chromostereopsis: number;
  seeThroughAlpha: number;
  bayerDither: boolean;
  lowComputeMode: boolean;
  showLabBackdrop: boolean;
  labBackdropOpacity: number;
  labImage: HTMLImageElement | null;
  hoveredTerminalId: number;
  dynamicOcclusion: boolean;
  maxHoloLayers: number;
  showOcclusionGrid: boolean;
  slackVectorExpand: boolean;
  tickBudgetMs: number;
}

export interface ScreenTerminalHit {
  id: number;
  x: number;
  y: number;
  depth: number;
  isNearLens: boolean;
}

export interface RenderTelemetry {
  frameMs: number;
  coreMs: number;
  slackUsedMs: number;
  tickBudgetMs: number;
  expansionTier: string;
  drawnFaces: number;
  occludedFaces: number;
  occludedPct: number;
  renderedDownFaces: number;
  skippedCubieMath: number;
  activeCells: number;
  coherence: number;
  bifocalDiopter: string;
  puckTempMk: number;
  bridgeCount: number;
  bridgeSummary: string;
}

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16 - 0.5);

const OCC_COLS = 16;
const OCC_ROWS = 12;
const occTileLayers = new Uint8Array(OCC_COLS * OCC_ROWS);

interface ProjectedFace {
  cubieIdx: number;
  faceIdx: number;
  depth: number;
  isOuter: boolean;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  p3x: number;
  p3y: number;
  ndotv: number;
  stereoShift: number;
  rgb: [number, number, number];
  areaPx: number;
  occluded: boolean;
  renderDown: boolean;
}

const faceScratch: ProjectedFace[] = [];
const terminalProjX = new Float32Array(12);
const terminalProjY = new Float32Array(12);
const terminalProjDepth = new Float32Array(12);
const terminalWorldX = new Float32Array(12);
const terminalWorldY = new Float32Array(12);
const terminalWorldZ = new Float32Array(12);
const latestTerminalHits: ScreenTerminalHit[] = [];

let ditherCanvas: HTMLCanvasElement | null = null;
let ditherCtx: CanvasRenderingContext2D | null = null;

export function pickTerminalAtPoint(x: number, y: number, radiusPx = 22): number {
  let bestId = -1;
  let bestDistSq = radiusPx * radiusPx;
  for (let i = 0; i < latestTerminalHits.length; i++) {
    const h = latestTerminalHits[i];
    const dx = h.x - x;
    const dy = h.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestId = h.id;
    }
  }
  return bestId;
}

function easeOutCubic(x: number): number {
  const inv = 1 - Math.max(0, Math.min(1, x));
  return 1 - inv * inv * inv;
}

function projectPoint(
  wx: number,
  wy: number,
  wz: number,
  cx: number,
  cy: number,
  focal: number,
  camDist: number,
  stereoPx: number
): [number, number, number] {
  const zDepth = camDist - wz;
  const scale = focal / Math.max(1.2, zDepth);
  return [cx + wx * scale + stereoPx, cy - wy * scale, zDepth];
}

function quadAreaPx(
  x0: number, y0: number,
  x1: number, y1: number,
  x2: number, y2: number,
  x3: number, y3: number
): number {
  const s =
    x0 * y1 - y0 * x1 +
    x1 * y2 - y1 * x2 +
    x2 * y3 - y2 * x3 +
    x3 * y0 - y3 * x0;
  return Math.abs(s) * 0.5;
}

function drawTeslaArc3D(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  focal: number,
  camDist: number,
  time: number,
  seed: number,
  conductance: number,
  shatterAmount: number,
  bridgePulse: number,
  archToSphere: boolean,
  lowComputeMode: boolean,
  stereoPx: number
): void {
  const segs = lowComputeMode ? 6 : 10;
  const jitterAmp = (0.08 + bridgePulse * 0.07 + shatterAmount * 0.06) * (0.6 + conductance * 0.5);
  const tPhase = time * 14.5 + seed * 1.37;

  const passes = lowComputeMode ? 1 : 2;
  for (let pass = 0; pass < passes; pass++) {
    ctx.beginPath();
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      let wx = ax + (bx - ax) * f;
      let wy = ay + (by - ay) * f;
      let wz = az + (bz - az) * f;

      if (archToSphere && s > 0 && s < segs) {
        const len = Math.hypot(wx, wy, wz) || 1;
        const targetR = TESLA_SPHERE_RADIUS * (0.94 + Math.sin(f * Math.PI) * 0.06);
        wx = (wx / len) * targetR;
        wy = (wy / len) * targetR;
        wz = (wz / len) * targetR;
      }

      if (s > 0 && s < segs) {
        const env = Math.sin(f * Math.PI);
        const h1 = Math.sin(s * 2.9 + tPhase) * Math.cos(s * 1.7 - tPhase * 0.7);
        const h2 = Math.cos(s * 3.4 - tPhase * 1.1) * Math.sin(s * 2.1 + seed);
        wx += h1 * jitterAmp * env;
        wy += h2 * jitterAmp * env;
        wz += (h1 - h2) * 0.5 * jitterAmp * env;
      }

      const [px, py] = projectPoint(
        wx,
        wy,
        wz,
        cx,
        cy,
        focal,
        camDist,
        pass === 0 ? stereoPx : 0
      );
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }

    const alphaBase = Math.min(0.98, 0.42 + conductance * 0.45 + bridgePulse * 0.25);
    if (pass === 0 && !lowComputeMode) {
      ctx.strokeStyle =
        shatterAmount > 0.3
          ? `rgba(244, 63, 94, ${(alphaBase * 0.42).toFixed(2)})`
          : `rgba(56, 189, 248, ${(alphaBase * 0.38).toFixed(2)})`;
      ctx.lineWidth = 3.2;
      ctx.stroke();
    } else {
      ctx.strokeStyle =
        shatterAmount > 0.3
          ? `rgba(254, 205, 211, ${alphaBase.toFixed(2)})`
          : `rgba(224, 242, 254, ${alphaBase.toFixed(2)})`;
      ctx.lineWidth = lowComputeMode ? 1.35 : 1.2;
      ctx.stroke();
    }
  }
}

function drawSlackDipoleFieldVectors(
  ctx: CanvasRenderingContext2D,
  state: RubiksEngineState,
  viewMat: ReturnType<typeof mulMat3>,
  cx: number,
  cy: number,
  focal: number,
  camDist: number,
  isNearLens: boolean
): void {
  const lobes = 6;
  const segs = 22;
  const maxR =
    TESLA_SPHERE_RADIUS *
    (0.86 + state.puckExcitation * 0.12 + state.acousticInput.lowBand * 0.14);
  const spin = state.time * 0.32;

  ctx.save();
  ctx.lineWidth = isNearLens ? 1.0 : 0.75;

  for (let l = 0; l < lobes; l++) {
    const phi = (l / lobes) * Math.PI * 2 + spin;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    const phasePulse = 0.5 + 0.5 * Math.sin(state.time * 2.8 + l * 1.1);

    ctx.strokeStyle =
      state.shatterAmount > 0.3
        ? `rgba(251, 113, 133, ${(0.12 + phasePulse * 0.14).toFixed(3)})`
        : `rgba(56, 189, 248, ${(0.12 + phasePulse * 0.16).toFixed(3)})`;
    ctx.beginPath();

    for (let s = 1; s < segs; s++) {
      const theta = (s / segs) * Math.PI;
      const sinT = Math.sin(theta);
      const r = maxR * sinT * sinT;
      const lx = r * sinT * cPhi;
      const ly = r * Math.cos(theta);
      const lz = r * sinT * sPhi;
      const [vx, vy, vz] = transformVec3(viewMat, lx, ly, lz);
      const [px, py] = projectPoint(vx, vy, vz, cx, cy, focal, camDist, 0);
      if (s === 1) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSlackHarmonicBranches(
  ctx: CanvasRenderingContext2D,
  state: RubiksEngineState,
  cx: number,
  cy: number,
  focal: number,
  camDist: number
): void {
  if (!state.teslaEnabled || state.bridges.length === 0) return;

  ctx.save();
  ctx.strokeStyle =
    state.shatterAmount > 0.3
      ? 'rgba(244, 63, 94, 0.42)'
      : 'rgba(125, 211, 252, 0.38)';
  ctx.lineWidth = 0.85;

  const limit = Math.min(state.bridges.length, 6);
  for (let b = 0; b < limit; b++) {
    const br = state.bridges[b];
    const ax = terminalWorldX[br.fromTerminal];
    const ay = terminalWorldY[br.fromTerminal];
    const az = terminalWorldZ[br.fromTerminal];
    const bx = br.toTerminal >= 0 ? terminalWorldX[br.toTerminal] : 0;
    const by = br.toTerminal >= 0 ? terminalWorldY[br.toTerminal] : 0;
    const bz = br.toTerminal >= 0 ? terminalWorldZ[br.toTerminal] : 0;

    for (let side = -1; side <= 1; side += 2) {
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const mz = (az + bz) * 0.5;
      const ph = state.time * 11 + br.seed + side * 1.9;
      const ox = mx + Math.sin(ph) * 0.34 * side;
      const oy = my + Math.cos(ph * 0.8) * 0.34;
      const oz = mz + Math.sin(ph * 1.3) * 0.28;

      const [p0x, p0y] = projectPoint(mx, my, mz, cx, cy, focal, camDist, 0);
      const [p1x, p1y] = projectPoint(
        (mx + ox) * 0.5 + Math.cos(ph * 2) * 0.08,
        (my + oy) * 0.5 + Math.sin(ph * 2) * 0.08,
        (mz + oz) * 0.5,
        cx,
        cy,
        focal,
        camDist,
        0
      );
      const [p2x, p2y] = projectPoint(ox, oy, oz, cx, cy, focal, camDist, 0);

      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSlackEquationIsolines(
  ctx: CanvasRenderingContext2D,
  state: RubiksEngineState,
  viewMat: ReturnType<typeof mulMat3>,
  cx: number,
  cy: number,
  focal: number,
  camDist: number
): void {
  const t = state.time;
  const kernel = state.kernel;
  const segs = 44;
  const acAmp = 1 + state.acousticInput.midBand * 0.35;

  ctx.save();
  ctx.lineWidth = 1.05;
  ctx.strokeStyle =
    kernel === 'roadrunner'
      ? 'rgba(251, 191, 36, 0.42)'
      : kernel === 'joker'
      ? 'rgba(192, 132, 252, 0.42)'
      : 'rgba(34, 211, 238, 0.32)';

  ctx.beginPath();
  for (let s = 0; s <= segs; s++) {
    const u = (s / segs) * Math.PI * 2;
    let lx = 0;
    let ly = 0;
    let lz = 0;

    if (kernel === 'roadrunner') {
      const p = (s / segs) * 2 - 1;
      lx = p * 2.15;
      ly = (0.75 - 1.45 * p * p) * 1.4 * acAmp + Math.sin(t * 5 + p * 6) * 0.06;
      lz = Math.sin(p * Math.PI + t * 1.2) * 1.1;
    } else if (kernel === 'joker') {
      lx = Math.sin(u * 2 + t * 1.4) * 1.95 * acAmp;
      ly = Math.sin(u * 3 - t * 2.1) * 1.35 * acAmp;
      lz = Math.cos(u * 2 + t * 0.9) * 1.65;
    } else if (kernel === 'pacific') {
      lx = Math.cos(u * 2 + t * 0.7) * 2.05;
      ly = Math.sin(u * 4 - t * 1.3) * 0.48 * acAmp + ((s / segs) - 0.5) * 2.2;
      lz = Math.sin(u * 2 + t * 0.7) * 2.05;
    } else {
      const R = 1.85;
      const r = 0.38 * acAmp * Math.sin(u * 3 - t * 2.2);
      lx = (R + r) * Math.cos(u + t * 0.35);
      ly = 0.65 * acAmp * Math.sin(u * 3 + t * 1.6);
      lz = (R + r) * Math.sin(u + t * 0.35);
    }

    const [vx, vy, vz] = transformVec3(viewMat, lx, ly, lz);
    const [px, py] = projectPoint(vx, vy, vz, cx, cy, focal, camDist, 0);
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawFrozenSuperstatePuck(
  ctx: CanvasRenderingContext2D,
  state: RubiksEngineState,
  viewMat: ReturnType<typeof mulMat3>,
  cx: number,
  cy: number,
  focal: number,
  camDist: number,
  isNearLens: boolean
): void {
  const puckR = 0.42;
  const puckH = 0.095;
  const segs = 18;
  const spin = state.time * 0.9;
  const excite = Math.min(1, state.puckExcitation + state.acousticInput.watermarkCarrier * 0.35);

  for (let layer = -1; layer <= 1; layer += 2) {
    const yOff = layer * puckH;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2 + spin;
      const lx = Math.cos(a) * puckR;
      const lz = Math.sin(a) * puckR;
      const [vx, vy, vz] = transformVec3(viewMat, lx, yOff, lz);
      const [px, py] = projectPoint(vx, vy, vz, cx, cy, focal, camDist, 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (layer === 1) {
      ctx.fillStyle = `rgba(14, 116, 144, ${(0.22 + excite * 0.25).toFixed(2)})`;
      ctx.fill();
    }
    ctx.strokeStyle =
      state.shatterAmount > 0.35
        ? `rgba(251, 113, 133, ${(0.58 + excite * 0.35).toFixed(2)})`
        : `rgba(103, 232, 249, ${(0.55 + excite * 0.4).toFixed(2)})`;
    ctx.lineWidth = isNearLens ? 1.4 : 1.1;
    ctx.stroke();
  }

  const [botX, botY] = projectPoint(
    ...transformVec3(viewMat, 0, -puckH * 2.2, 0),
    cx,
    cy,
    focal,
    camDist,
    0
  );
  const [topX, topY] = projectPoint(
    ...transformVec3(viewMat, 0, puckH * 3.1, 0),
    cx,
    cy,
    focal,
    camDist,
    0
  );
  ctx.strokeStyle = `rgba(224, 242, 254, ${(0.65 + excite * 0.35).toFixed(2)})`;
  ctx.lineWidth = isNearLens ? 1.8 : 1.3;
  ctx.beginPath();
  ctx.moveTo(botX, botY);
  ctx.lineTo(topX, topY);
  ctx.stroke();

  const haloR = (focal / camDist) * (0.28 + excite * 0.12 + state.bridgePulse * 0.14);
  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, haloR);
  grad.addColorStop(0, `rgba(224, 242, 254, ${(0.45 + excite * 0.35).toFixed(2)})`);
  grad.addColorStop(0.45, `rgba(6, 182, 212, ${(0.2 + excite * 0.2).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(7, 9, 14, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
  ctx.fill();
}

function drawTeslaSphereShell(
  ctx: CanvasRenderingContext2D,
  viewMat: ReturnType<typeof mulMat3>,
  cx: number,
  cy: number,
  focal: number,
  camDist: number,
  lowComputeMode: boolean,
  excite: number
): void {
  const R = TESLA_SPHERE_RADIUS;
  const segs = lowComputeMode ? 22 : 34;

  const silhouetteR = (focal / camDist) * R * 1.015;
  ctx.save();
  ctx.strokeStyle = `rgba(56, 189, 248, ${(0.16 + excite * 0.12).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, silhouetteR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
  ctx.lineWidth = 0.75;
  for (let plane = 0; plane < 3; plane++) {
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a) * R;
      const sa = Math.sin(a) * R;
      const lx = plane === 0 ? ca : plane === 1 ? ca : 0;
      const ly = plane === 0 ? sa : plane === 1 ? 0 : ca;
      const lz = plane === 0 ? 0 : plane === 1 ? sa : sa;
      const [vx, vy, vz] = transformVec3(viewMat, lx, ly, lz);
      const [px, py] = projectPoint(vx, vy, vz, cx, cy, focal, camDist, 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

interface PassMetrics {
  drawn: number;
  occluded: number;
  candidates: number;
  renderedDown: number;
  viewMat: ReturnType<typeof mulMat3>;
  cx: number;
  cy: number;
  baseScale: number;
  camDist: number;
}

function renderPass(
  ctx: CanvasRenderingContext2D,
  state: RubiksEngineState,
  opts: RenderOptions,
  w: number,
  h: number,
  isNearLens: boolean,
  clipMinY: number,
  clipMaxY: number,
  updateVisibilityMask: boolean
): PassMetrics {
  const cx = w * 0.5 + opts.cursorX * (isNearLens ? 22 : -10);
  const cy = h * 0.5 + opts.cursorY * (isNearLens ? 14 : -8);

  const baseScale = Math.min(w, h) * (isNearLens ? 0.57 : 0.47);
  const camDist = isNearLens ? 6.25 : 6.85;

  const effYaw = opts.yaw + opts.cursorX * (isNearLens ? 0.24 : 0.1);
  const effPitch = opts.pitch + opts.cursorY * (isNearLens ? -0.2 : -0.09);

  const viewMat = mulMat3(
    axisRotMat3('x', effPitch),
    axisRotMat3('y', effYaw)
  );

  if (state.teslaEnabled) {
    drawTeslaSphereShell(
      ctx,
      viewMat,
      cx,
      cy,
      baseScale,
      camDist,
      opts.lowComputeMode,
      state.puckExcitation
    );

    const sphereR = TESLA_SPHERE_RADIUS;
    for (let i = 0; i < state.terminals.length; i++) {
      const term = state.terminals[i];
      const [vx, vy, vz] = transformVec3(
        viewMat,
        term.ux * sphereR,
        term.uy * sphereR,
        term.uz * sphereR
      );
      terminalWorldX[i] = vx;
      terminalWorldY[i] = vy;
      terminalWorldZ[i] = vz;
      const [px, py, d] = projectPoint(vx, vy, vz, cx, cy, baseScale, camDist, 0);
      terminalProjX[i] = px;
      terminalProjY[i] = py;
      terminalProjDepth[i] = d;

      if (py >= clipMinY && py <= clipMaxY) {
        latestTerminalHits.push({
          id: i,
          x: px,
          y: py,
          depth: d,
          isNearLens,
        });
      }
    }
  }

  let moveMat = null as ReturnType<typeof axisRotMat3> | null;
  if (state.activeMove) {
    const { rotAxis, sign } = getMoveRotationParams(
      state.activeMove.axis,
      state.activeMove.dir
    );
    const angle = (Math.PI / 2) * sign * easeOutCubic(state.activeMove.progress);
    moveMat = axisRotMat3(rotAxis, angle);
  }

  const corePulse = state.pulseEnergy + state.acousticInput.rmsEnergy * 0.25;
  const ringCount = opts.lowComputeMode ? 2 : 3;
  ctx.save();
  for (let r = 0; r < ringCount; r++) {
    const radiusPhase = (state.time * 0.55 + r / ringCount) % 1;
    const rad =
      (isNearLens ? 0.42 : 0.34) *
      Math.min(w, h) *
      (0.18 + radiusPhase * 0.72 + corePulse * 0.22);
    const alpha = (1 - radiusPhase) * (0.12 + Math.min(0.6, corePulse * 0.42));
    ctx.strokeStyle =
      state.shatterAmount > 0.35
        ? `rgba(244, 63, 94, ${alpha.toFixed(3)})`
        : `rgba(6, 182, 212, ${alpha.toFixed(3)})`;
    ctx.lineWidth = isNearLens ? 1.2 : 0.9;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      rad,
      rad * (0.52 + Math.abs(Math.sin(effPitch)) * 0.38),
      effYaw * 0.15,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }
  ctx.restore();

  faceScratch.length = 0;

  const spacing = 1.07 + state.shatterAmount * 0.52;
  const halfSize = 0.455 - state.shatterAmount * 0.035;
  const shatterFreq = state.shatterHz * 0.065;

  for (let i = 0; i < state.cubies.length; i++) {
    const c = state.cubies[i];
    let bx = c.gx * spacing;
    let by = c.gy * spacing;
    let bz = c.gz * spacing;
    let cRot = c.rot;

    if (state.shatterAmount > 0.004) {
      const vib =
        Math.sin(state.time * shatterFreq + c.shatterPhase) *
        0.13 *
        state.shatterAmount;
      const radialBurst = (0.38 + vib) * state.shatterAmount;
      bx += c.shatterDir[0] * radialBurst;
      by += c.shatterDir[1] * radialBurst;
      bz += c.shatterDir[2] * radialBurst;

      const tumble = 0.24 * state.shatterAmount * Math.sin(state.time * 2.1 + c.shatterPhase);
      cRot = mulMat3(axisRotMat3('y', tumble), cRot);
      cRot = mulMat3(axisRotMat3('x', tumble * 0.7), cRot);
    }

    if (moveMat && state.activeMove && isCubieInMove(c, state.activeMove.axis)) {
      const [rx, ry, rz] = transformVec3(moveMat, bx, by, bz);
      bx = rx;
      by = ry;
      bz = rz;
      cRot = mulMat3(moveMat, cRot);
    }

    const totalRot = mulMat3(viewMat, cRot);
    const [vx, vy, vz] = transformVec3(viewMat, bx, by, bz);

    for (let f = 0; f < 6; f++) {
      const isOuter = c.outerFaces[f];
      if (!isOuter && (opts.lowComputeMode || opts.dynamicOcclusion) && state.shatterAmount < 0.15) {
        continue;
      }

      const ln = LOCAL_FACE_NORMALS[f];
      const [nx, ny, nz] = transformVec3(totalRot, ln[0], ln[1], ln[2]);

      if (!isOuter && nz < -0.1) continue;
      if (opts.lowComputeMode && nz < -0.22) continue;

      const basis = LOCAL_FACE_UV[f];
      const [ux, uy, uz] = transformVec3(
        totalRot,
        basis.u[0] * halfSize,
        basis.u[1] * halfSize,
        basis.u[2] * halfSize
      );
      const [vux, vuy, vuz] = transformVec3(
        totalRot,
        basis.v[0] * halfSize,
        basis.v[1] * halfSize,
        basis.v[2] * halfSize
      );

      const fcx = vx + nx * halfSize;
      const fcy = vy + ny * halfSize;
      const fcz = vz + nz * halfSize;

      const optics = LUSCHER_FACE_OPTICS[f];
      const stereoShift =
        optics.stereoDepth *
        opts.chromostereopsis *
        (isNearLens ? 7.5 : 4.2) *
        (nz >= 0 ? 1 : -0.45);

      const [p0x, p0y, d0] = projectPoint(
        fcx - ux - vux,
        fcy - uy - vuy,
        fcz - uz - vuz,
        cx,
        cy,
        baseScale,
        camDist,
        stereoShift
      );
      const [p1x, p1y, d1] = projectPoint(
        fcx + ux - vux,
        fcy + uy - vuy,
        fcz + uz - vuz,
        cx,
        cy,
        baseScale,
        camDist,
        stereoShift
      );
      const [p2x, p2y, d2] = projectPoint(
        fcx + ux + vux,
        fcy + uy + vuy,
        fcz + uz + vuz,
        cx,
        cy,
        baseScale,
        camDist,
        stereoShift
      );
      const [p3x, p3y, d3] = projectPoint(
        fcx - ux + vux,
        fcy - uy + vuy,
        fcz - uz + vuz,
        cx,
        cy,
        baseScale,
        camDist,
        stereoShift
      );

      const minY = Math.min(p0y, p1y, p2y, p3y);
      const maxY = Math.max(p0y, p1y, p2y, p3y);
      if (maxY < clipMinY - 4 || minY > clipMaxY + 4) continue;

      const areaPx = quadAreaPx(p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y);

      faceScratch.push({
        cubieIdx: i,
        faceIdx: f,
        depth: (d0 + d1 + d2 + d3) * 0.25,
        isOuter,
        p0x,
        p0y,
        p1x,
        p1y,
        p2x,
        p2y,
        p3x,
        p3y,
        ndotv: nz,
        stereoShift,
        rgb: optics.rgb,
        areaPx,
        occluded: false,
        renderDown: false,
      });
    }
  }

  const totalCandidates = faceScratch.length;
  let occludedCount = 0;
  let renderedDownCount = 0;

  if (updateVisibilityMask) {
    state.cubieVisibleMask.fill(0);
  }

  if (opts.dynamicOcclusion) {
    occTileLayers.fill(0);
    faceScratch.sort((a, b) => a.depth - b.depth);

    const invTileW = OCC_COLS / Math.max(1, w);
    const invTileH = OCC_ROWS / Math.max(1, h);
    const maxLayers = opts.lowComputeMode
      ? Math.max(1, opts.maxHoloLayers - 1)
      : opts.maxHoloLayers;

    for (let i = 0; i < faceScratch.length; i++) {
      const f = faceScratch[i];
      const minX = Math.min(f.p0x, f.p1x, f.p2x, f.p3x);
      const maxX = Math.max(f.p0x, f.p1x, f.p2x, f.p3x);
      const minY = Math.min(f.p0y, f.p1y, f.p2y, f.p3y);
      const maxY = Math.max(f.p0y, f.p1y, f.p2y, f.p3y);

      const tx0 = Math.max(0, Math.min(OCC_COLS - 1, Math.floor(minX * invTileW)));
      const tx1 = Math.max(0, Math.min(OCC_COLS - 1, Math.floor(maxX * invTileW)));
      const ty0 = Math.max(0, Math.min(OCC_ROWS - 1, Math.floor(minY * invTileH)));
      const ty1 = Math.max(0, Math.min(OCC_ROWS - 1, Math.floor(maxY * invTileH)));

      let hasUnoccludedTile = false;
      for (let ty = ty0; ty <= ty1; ty++) {
        const rowOff = ty * OCC_COLS;
        for (let tx = tx0; tx <= tx1; tx++) {
          if (occTileLayers[rowOff + tx] < maxLayers) {
            hasUnoccludedTile = true;
          }
        }
      }

      if (!hasUnoccludedTile) {
        f.occluded = true;
        occludedCount++;
      } else {
        if (f.isOuter && f.ndotv > 0.05) {
          for (let ty = ty0; ty <= ty1; ty++) {
            const rowOff = ty * OCC_COLS;
            for (let tx = tx0; tx <= tx1; tx++) {
              if (occTileLayers[rowOff + tx] < 255) {
                occTileLayers[rowOff + tx]++;
              }
            }
          }
        }
        if (f.areaPx < 680 || f.ndotv < 0.28) {
          f.renderDown = true;
          renderedDownCount++;
        }
        if (updateVisibilityMask) {
          state.cubieVisibleMask[f.cubieIdx] = 1;
        }
      }
    }

    faceScratch.reverse();
  } else {
    faceScratch.sort((a, b) => b.depth - a.depth);
    if (updateVisibilityMask) {
      state.cubieVisibleMask.fill(1);
    }
  }

  if (opts.dynamicOcclusion && opts.showOcclusionGrid) {
    ctx.save();
    const tw = w / OCC_COLS;
    const th = h / OCC_ROWS;
    const maxL = opts.lowComputeMode ? Math.max(1, opts.maxHoloLayers - 1) : opts.maxHoloLayers;
    ctx.font = '500 9px "IBM Plex Mono", ui-monospace, monospace';
    for (let ty = 0; ty < OCC_ROWS; ty++) {
      const yPos = ty * th;
      if (yPos + th < clipMinY || yPos > clipMaxY) continue;
      for (let tx = 0; tx < OCC_COLS; tx++) {
        const count = occTileLayers[ty * OCC_COLS + tx];
        if (count === 0) continue;
        const xPos = tx * tw;
        const saturated = count >= maxL;
        ctx.fillStyle = saturated
          ? 'rgba(244, 63, 94, 0.09)'
          : 'rgba(6, 182, 212, 0.06)';
        ctx.strokeStyle = saturated
          ? 'rgba(244, 63, 94, 0.34)'
          : 'rgba(6, 182, 212, 0.22)';
        ctx.lineWidth = 0.75;
        ctx.fillRect(xPos + 1, yPos + 1, tw - 2, th - 2);
        ctx.strokeRect(xPos + 1, yPos + 1, tw - 2, th - 2);
        ctx.fillStyle = saturated ? 'rgba(253, 164, 175, 0.7)' : 'rgba(103, 232, 249, 0.55)';
        ctx.fillText(saturated ? `OCC:${count}` : `L${count}`, xPos + 4, yPos + 11);
      }
    }
    ctx.restore();
  }

  if (state.shatterAmount > 0.12) {
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${(state.shatterAmount * 0.28).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i < faceScratch.length; i += 4) {
      const f = faceScratch[i];
      if (f.occluded || !f.isOuter) continue;
      const mx = (f.p0x + f.p2x) * 0.5;
      const my = (f.p0y + f.p2y) * 0.5;
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
    }
    ctx.stroke();
    ctx.restore();
  }

  const cellStep = opts.lowComputeMode ? 4 : isNearLens ? 2 : 3;
  let coreDrawn = false;
  let drawnCount = 0;

  for (let i = 0; i < faceScratch.length; i++) {
    const f = faceScratch[i];
    if (f.occluded) continue;
    drawnCount++;

    if (state.teslaEnabled && !coreDrawn && f.depth < camDist) {
      drawFrozenSuperstatePuck(
        ctx,
        state,
        viewMat,
        cx,
        cy,
        baseScale,
        camDist,
        isNearLens
      );
      coreDrawn = true;
    }

    const [rBase, gBase, bBase] = f.rgb;
    const pulse = state.pulseEnergy;
    const sc = state.teslaEnabled ? state.cubies[f.cubieIdx].supercurrent : 0;

    const glowMix = Math.min(0.82, pulse * 0.72 + sc * 0.35);
    const r = Math.round(rBase * (1 - glowMix) + 56 * glowMix);
    const g = Math.round(gBase * (1 - glowMix * 0.4) + 210 * glowMix * 0.4);
    const b = Math.round(bBase * (1 - glowMix * 0.2) + 252 * glowMix * 0.2);

    const facingBoost = f.ndotv > 0 ? 0.55 + f.ndotv * 0.45 : 0.22;
    const fillAlpha = f.isOuter
      ? (opts.seeThroughAlpha + sc * 0.05) * facingBoost
      : opts.seeThroughAlpha * 0.16;

    ctx.beginPath();
    ctx.moveTo(f.p0x, f.p0y);
    ctx.lineTo(f.p1x, f.p1y);
    ctx.lineTo(f.p2x, f.p2y);
    ctx.lineTo(f.p3x, f.p3y);
    ctx.closePath();

    if (fillAlpha > 0.008) {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${fillAlpha.toFixed(3)})`;
      ctx.fill();
    }

    const strokeAlpha = f.isOuter
      ? (f.ndotv > 0 ? Math.min(0.95, 0.74 + sc * 0.22) : 0.2)
      : 0.11;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${strokeAlpha.toFixed(3)})`;
    ctx.lineWidth = f.isOuter ? (isNearLens ? 1.25 : 0.95) : 0.55;
    ctx.stroke();

    if (f.isOuter && f.ndotv > 0.12 && opts.chromostereopsis > 0.2 && !opts.lowComputeMode && !f.renderDown) {
      const ghostDx = -f.stereoShift * 0.65;
      ctx.strokeStyle =
        f.stereoShift > 0
          ? `rgba(37, 99, 235, ${(0.28 * opts.chromostereopsis).toFixed(3)})`
          : `rgba(244, 63, 94, ${(0.26 * opts.chromostereopsis).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(f.p0x + ghostDx, f.p0y);
      ctx.lineTo(f.p1x + ghostDx, f.p1y);
      ctx.lineTo(f.p2x + ghostDx, f.p2y);
      ctx.lineTo(f.p3x + ghostDx, f.p3y);
      ctx.closePath();
      ctx.stroke();
    }

    if (f.isOuter && f.ndotv > 0.16) {
      const grid = state.cubies[f.cubieIdx].systolic;

      if (f.renderDown) {
        const centerVal = grid[136];
        if (centerVal > 0.4) {
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(centerVal * 0.65).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo((f.p0x + f.p3x) * 0.5, (f.p0y + f.p3y) * 0.5);
          ctx.lineTo((f.p1x + f.p2x) * 0.5, (f.p1y + f.p2y) * 0.5);
          ctx.stroke();
        }
      } else {
        const dotSize = isNearLens ? 2.2 : 1.5;
        for (let gy = 0; gy < 16; gy += cellStep) {
          const vFrac = (gy + 0.5) / 16;
          const leftX = f.p0x + (f.p3x - f.p0x) * vFrac;
          const leftY = f.p0y + (f.p3y - f.p0y) * vFrac;
          const rightX = f.p1x + (f.p2x - f.p1x) * vFrac;
          const rightY = f.p1y + (f.p2y - f.p1y) * vFrac;
          const row = gy * 16;

          for (let gx = 0; gx < 16; gx += cellStep) {
            const val = grid[row + gx];
            if (val < 0.44) continue;
            const uFrac = (gx + 0.5) / 16;
            const px = leftX + (rightX - leftX) * uFrac;
            const py = leftY + (rightY - leftY) * uFrac;
            const alpha = Math.min(0.95, (val - 0.35) * 1.45 * facingBoost);

            ctx.fillStyle =
              val > 0.84
                ? `rgba(236, 254, 255, ${alpha.toFixed(2)})`
                : `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
            ctx.fillRect(px - dotSize * 0.5, py - dotSize * 0.5, dotSize, dotSize);
          }
        }
      }
    }
  }

  if (state.teslaEnabled && !coreDrawn) {
    drawFrozenSuperstatePuck(
      ctx,
      state,
      viewMat,
      cx,
      cy,
      baseScale,
      camDist,
      isNearLens
    );
  }

  if (state.teslaEnabled) {
    const stereoArcPx = opts.chromostereopsis * (isNearLens ? 3.5 : 2.0);
    for (let b = 0; b < state.bridges.length; b++) {
      const br = state.bridges[b];
      const ax = terminalWorldX[br.fromTerminal];
      const ay = terminalWorldY[br.fromTerminal];
      const az = terminalWorldZ[br.fromTerminal];
      const bx = br.toTerminal >= 0 ? terminalWorldX[br.toTerminal] : 0;
      const by = br.toTerminal >= 0 ? terminalWorldY[br.toTerminal] : 0;
      const bz = br.toTerminal >= 0 ? terminalWorldZ[br.toTerminal] : 0;

      drawTeslaArc3D(
        ctx,
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        cx,
        cy,
        baseScale,
        camDist,
        state.time,
        br.seed,
        br.conductance,
        state.shatterAmount,
        state.bridgePulse,
        !br.viaPuck,
        opts.lowComputeMode,
        stereoArcPx
      );
    }

    ctx.save();
    ctx.font = '600 10px "IBM Plex Mono", ui-monospace, monospace';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < state.terminals.length; i++) {
      const term = state.terminals[i];
      const px = terminalProjX[i];
      const py = terminalProjY[i];
      const depth = terminalProjDepth[i];
      const isFront = depth < camDist + 0.3;
      const isHovered = opts.hoveredTerminalId === i;

      const baseR = term.contacted
        ? isNearLens ? 6.5 : 5.2
        : term.induced > 0.2
        ? isNearLens ? 5.2 : 4.2
        : isNearLens ? 3.8 : 3.1;

      const alpha = isHovered ? 1 : isFront ? 0.92 : 0.42;

      if (term.contacted || term.induced > 0.2 || isHovered) {
        ctx.beginPath();
        ctx.arc(px, py, baseR + (isHovered ? 5.5 : 3.5), 0, Math.PI * 2);
        ctx.strokeStyle = term.contacted
          ? `rgba(34, 211, 238, ${(alpha * 0.9).toFixed(2)})`
          : isHovered
          ? 'rgba(248, 250, 252, 0.85)'
          : `rgba(244, 63, 94, ${(alpha * 0.72).toFixed(2)})`;
        ctx.lineWidth = isHovered ? 1.5 : 1.1;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(px, py, baseR, 0, Math.PI * 2);
      ctx.fillStyle = term.contacted
        ? `rgba(224, 242, 254, ${alpha.toFixed(2)})`
        : term.induced > 0.2
        ? `rgba(251, 113, 133, ${alpha.toFixed(2)})`
        : `rgba(148, 163, 184, ${(alpha * 0.65).toFixed(2)})`;
      ctx.fill();

      if (term.contacted || term.induced > 0.2 || isHovered) {
        ctx.fillStyle = term.contacted
          ? '#cffafe'
          : isHovered
          ? '#f8fafc'
          : '#fda4af';
        ctx.fillText(term.label, px + baseR + 6, py);
      }
    }
    ctx.restore();
  }

  if (state.pulseEnergy > 0.02) {
    const grad = ctx.createRadialGradient(
      cx,
      cy,
      Math.min(w, h) * 0.04,
      cx,
      cy,
      Math.min(w, h) * (0.28 + state.pulseRadius * 0.32)
    );
    grad.addColorStop(0, `rgba(186, 230, 253, ${(state.pulseEnergy * 0.55).toFixed(3)})`);
    grad.addColorStop(0.42, `rgba(14, 165, 233, ${(state.pulseEnergy * 0.28).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(7, 9, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  return {
    drawn: drawnCount,
    occluded: occludedCount,
    candidates: totalCandidates,
    renderedDown: renderedDownCount,
    viewMat,
    cx,
    cy,
    baseScale,
    camDist,
  };
}

function applyBayerDitherPass(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lowComputeMode: boolean
): void {
  const scale = lowComputeMode ? 3 : 2;
  const dw = Math.max(64, Math.floor(w / scale));
  const dh = Math.max(64, Math.floor(h / scale));

  if (!ditherCanvas) {
    ditherCanvas = document.createElement('canvas');
    ditherCtx = ditherCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!ditherCanvas || !ditherCtx) return;

  if (ditherCanvas.width !== dw || ditherCanvas.height !== dh) {
    ditherCanvas.width = dw;
    ditherCanvas.height = dh;
  }

  ditherCtx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, dw, dh);
  const imgData = ditherCtx.getImageData(0, 0, dw, dh);
  const data = imgData.data;

  const spread = 88;
  for (let y = 0; y < dh; y++) {
    const bRow = (y & 3) * 4;
    const rowIdx = y * dw * 4;
    for (let x = 0; x < dw; x++) {
      const idx = rowIdx + x * 4;
      const threshold = BAYER_4X4[bRow + (x & 3)] * spread;

      const r = data[idx] + threshold;
      const g = data[idx + 1] + threshold;
      const b = data[idx + 2] + threshold;

      data[idx] = r < 64 ? 7 : r < 168 ? 140 : 255;
      data[idx + 1] = g < 64 ? 9 : g < 168 ? 148 : 255;
      data[idx + 2] = b < 64 ? 14 : b < 168 ? 172 : 255;
    }
  }

  ditherCtx.putImageData(imgData, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(ditherCanvas, 0, 0, dw, dh, 0, 0, w, h);
  ctx.restore();
}

export function renderRefractalScene(
  ctx: CanvasRenderingContext2D,
  state: RubiksEngineState,
  opts: RenderOptions,
  width: number,
  height: number
): RenderTelemetry {
  const t0 = performance.now();
  latestTerminalHits.length = 0;

  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, width, height);

  if (opts.showLabBackdrop && opts.labImage && opts.labImage.complete && opts.labImage.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = opts.labBackdropOpacity;
    const imgRatio = opts.labImage.naturalWidth / opts.labImage.naturalHeight;
    const viewRatio = width / height;
    let drawW = width;
    let drawH = height;
    let ox = 0;
    let oy = 0;
    if (viewRatio > imgRatio) {
      drawH = width / imgRatio;
      oy = (height - drawH) * 0.5;
    } else {
      drawW = height * imgRatio;
      ox = (width - drawW) * 0.5;
    }
    ctx.drawImage(opts.labImage, ox, oy, drawW, drawH);
    const scrim = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.14,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.65
    );
    scrim.addColorStop(0, 'rgba(7, 9, 14, 0.35)');
    scrim.addColorStop(1, 'rgba(7, 9, 14, 0.88)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
  ctx.lineWidth = 1;
  const gridStep = 64;
  ctx.beginPath();
  for (let x = (width * 0.5) % gridStep; x < width; x += gridStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = (height * 0.5) % gridStep; y < height; y += gridStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.restore();

  let totalDrawn = 0;
  let totalOccluded = 0;
  let totalCandidates = 0;
  let totalRenderedDown = 0;
  let primaryPass: PassMetrics;
  let nearPass: PassMetrics | null = null;
  let splitY = height;

  if (opts.bifocalEnabled) {
    splitY = Math.round(height * (0.58 + opts.cursorY * 0.14));

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, splitY);
    ctx.clip();
    primaryPass = renderPass(ctx, state, opts, width, height, false, 0, splitY, true);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, splitY, width, height - splitY);
    ctx.clip();
    ctx.fillStyle = 'rgba(6, 182, 212, 0.025)';
    ctx.fillRect(0, splitY, width, height - splitY);
    nearPass = renderPass(ctx, state, opts, width, height, true, splitY, height, false);
    ctx.restore();

    totalDrawn = primaryPass.drawn + nearPass.drawn;
    totalOccluded = primaryPass.occluded + nearPass.occluded;
    totalCandidates = primaryPass.candidates + nearPass.candidates;
    totalRenderedDown = primaryPass.renderedDown + nearPass.renderedDown;

    ctx.save();
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, splitY);
    ctx.lineTo(width, splitY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 63, 94, 0.18)';
    ctx.beginPath();
    ctx.moveTo(0, splitY + 1.5);
    ctx.lineTo(width, splitY + 1.5);
    ctx.stroke();
    ctx.restore();
  } else {
    primaryPass = renderPass(ctx, state, opts, width, height, false, 0, height, true);
    totalDrawn = primaryPass.drawn;
    totalOccluded = primaryPass.occluded;
    totalCandidates = primaryPass.candidates;
    totalRenderedDown = primaryPass.renderedDown;
  }

  const coreMs = performance.now() - t0;
  let expansionTier = opts.lowComputeMode ? 'TIER 0 · FLOOR' : 'TIER 1 · SYSTOLIC';
  const slackStart = performance.now();
  const deadline = t0 + opts.tickBudgetMs;

  if (opts.slackVectorExpand && !opts.lowComputeMode) {
    if (performance.now() < deadline - 1.4) {
      if (opts.bifocalEnabled && nearPass) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, splitY);
        ctx.clip();
        drawSlackDipoleFieldVectors(
          ctx,
          state,
          primaryPass.viewMat,
          primaryPass.cx,
          primaryPass.cy,
          primaryPass.baseScale,
          primaryPass.camDist,
          false
        );
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, splitY, width, height - splitY);
        ctx.clip();
        drawSlackDipoleFieldVectors(
          ctx,
          state,
          nearPass.viewMat,
          nearPass.cx,
          nearPass.cy,
          nearPass.baseScale,
          nearPass.camDist,
          true
        );
        ctx.restore();
      } else {
        drawSlackDipoleFieldVectors(
          ctx,
          state,
          primaryPass.viewMat,
          primaryPass.cx,
          primaryPass.cy,
          primaryPass.baseScale,
          primaryPass.camDist,
          false
        );
      }
      expansionTier = 'TIER 2A · DIPOLE';
    }

    if (performance.now() < deadline - 1.1) {
      drawSlackHarmonicBranches(
        ctx,
        state,
        primaryPass.cx,
        primaryPass.cy,
        primaryPass.baseScale,
        primaryPass.camDist
      );
      expansionTier = 'TIER 2B · BRANCHES';
    }

    if (performance.now() < deadline - 0.8) {
      if (opts.bifocalEnabled && nearPass) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, splitY);
        ctx.clip();
        drawSlackEquationIsolines(
          ctx,
          state,
          primaryPass.viewMat,
          primaryPass.cx,
          primaryPass.cy,
          primaryPass.baseScale,
          primaryPass.camDist
        );
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, splitY, width, height - splitY);
        ctx.clip();
        drawSlackEquationIsolines(
          ctx,
          state,
          nearPass.viewMat,
          nearPass.cx,
          nearPass.cy,
          nearPass.baseScale,
          nearPass.camDist
        );
        ctx.restore();
      } else {
        drawSlackEquationIsolines(
          ctx,
          state,
          primaryPass.viewMat,
          primaryPass.cx,
          primaryPass.cy,
          primaryPass.baseScale,
          primaryPass.camDist
        );
      }
      expansionTier = 'TIER 2C · ISOLINES';
    }
  }

  const slackUsedMs = Math.max(0, performance.now() - slackStart);

  if (opts.bayerDither) {
    applyBayerDitherPass(ctx, width, height, opts.lowComputeMode);
  }

  const frameMs = performance.now() - t0;
  const occludedPct =
    totalCandidates > 0 ? (totalOccluded / totalCandidates) * 100 : 0;

  return {
    frameMs,
    coreMs,
    slackUsedMs,
    tickBudgetMs: opts.tickBudgetMs,
    expansionTier,
    drawnFaces: totalDrawn,
    occludedFaces: totalOccluded,
    occludedPct,
    renderedDownFaces: totalRenderedDown,
    skippedCubieMath: state.skippedCubieMath,
    activeCells: state.activeCellSum,
    coherence: state.peakCoherence,
    bifocalDiopter: opts.bifocalEnabled
      ? `FAR 0.00D / NEAR +${(2.1 + Math.abs(opts.cursorY) * 0.45).toFixed(2)}D`
      : 'SINGLE FIELD 0.00D',
    puckTempMk: state.puckTempMk,
    bridgeCount: state.bridges.length,
    bridgeSummary: state.bridgeSummary,
  };
}
