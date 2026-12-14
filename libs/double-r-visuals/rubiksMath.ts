export type MoveAxis = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type KernelMode =
  | 'tesla'
  | 'refractal'
  | 'anechoic'
  | 'joker'
  | 'pacific'
  | 'roadrunner';

export type BridgeRoutingMode = 'auto' | 'point-to-point';

export interface KernelMetadata {
  id: KernelMode;
  name: string;
  station: string;
  formula: string;
  description: string;
  defaultHz: number;
}

export const KERNEL_MODES: KernelMetadata[] = [
  {
    id: 'tesla',
    name: 'Superstate Tesla Bridge',
    station: 'Cryo-Puck · Spherical Coil Core',
    formula: 'Jₛ(A→B) = Φ₀ · cos(Δθ_cube) · e^(iωt)',
    description:
      'Deterministic supercurrent routing from spherical contact points through the 15 mK frozen puck core.',
    defaultHz: 144,
  },
  {
    id: 'refractal',
    name: 'Bifocal Refractal',
    station: 'Dual Refractive Crystals',
    formula: 'Δz = n₁ sin(θ₁) − n₂ sin(θ₂)',
    description:
      'Lüscher red/blue dual-depth chromostereopsis systolic wave propagation.',
    defaultHz: 128,
  },
  {
    id: 'anechoic',
    name: 'Anechoic Standing Wave',
    station: 'Anechoic Testing Chamber',
    formula: 'Ψ(r,t) = A · cos(kr) · cos(ωt) / r',
    description:
      'Spherical acoustic baffle interference radiating from the hollow optical core.',
    defaultHz: 174,
  },
  {
    id: 'joker',
    name: 'Joker Sonography',
    station: 'Dynamic Acoustic Console',
    formula: 'S(t) = ∑ aₙ sin(2πfₙt + φₙ) · env(HA)',
    description:
      'Harmonic burst-packet envelopes & porpoise click-train modulation mapped across the 26 systolic face arrays.',
    defaultHz: 242,
  },
  {
    id: 'pacific',
    name: 'Pacific C Hydrophone',
    station: 'Pacific Ocean Telemetry Bay',
    formula: 'H(x,z,t) = P₀ · e^(−αz) · sin(kₓx − ωt)',
    description:
      'Low-frequency bathymetric sonar ripples and deep-channel dispersion drift.',
    defaultHz: 64,
  },
  {
    id: 'roadrunner',
    name: 'Wiley Ballistic Phase',
    station: 'Looney Tunes Equations Board',
    formula: 'A = −EOT / V₀  ·  a = V₀√(Beep / αs)',
    description:
      'Parabolic trajectory phase-space impulses sweeping the systolic lattice.',
    defaultHz: 312,
  },
];

export type Mat3 = [
  number, number, number,
  number, number, number,
  number, number, number
];

export interface Cubie {
  id: number;
  gx: number;
  gy: number;
  gz: number;
  rot: Mat3;
  outerFaces: [boolean, boolean, boolean, boolean, boolean, boolean];
  shatterDir: [number, number, number];
  shatterPhase: number;
  systolic: Float32Array;
  supercurrent: number;
}

export interface TeslaTerminal {
  id: number;
  label: string;
  ux: number;
  uy: number;
  uz: number;
  contacted: boolean;
  induced: number;
  phase: number;
}

export interface TeslaBridge {
  fromTerminal: number;
  toTerminal: number;
  viaPuck: boolean;
  conductance: number;
  seed: number;
}

export interface ActiveMove {
  axis: MoveAxis;
  dir: 1 | -1;
  progress: number;
  duration: number;
}

export interface AcousticCouplingInput {
  rmsEnergy: number; // 0..1 overall acoustic amplitude
  lowBand: number; // 0..1 sub-bass / hydrophone band
  midBand: number; // 0..1 voice / harmonic sonography band
  highBand: number; // 0..1 click-train / porpoise sonar band
  watermarkCarrier: number; // 0..1 siloed sub-channel carrier activity
}

export interface RubiksEngineState {
  cubies: Cubie[];
  activeMove: ActiveMove | null;
  moveQueue: Array<{ axis: MoveAxis; dir: 1 | -1 }>;
  moveCount: number;
  time: number;
  pulseEnergy: number;
  pulseRadius: number;
  shatterActive: boolean;
  shatterAmount: number;
  shatterHz: number;
  kernel: KernelMode;
  waveformHistory: Float32Array;
  waveformHead: number;
  activeCellSum: number;
  peakCoherence: number;
  teslaEnabled: boolean;
  bridgeMode: BridgeRoutingMode;
  modulationDepth: number;
  puckTempMk: number;
  puckExcitation: number;
  bridgePulse: number;
  terminals: TeslaTerminal[];
  bridges: TeslaBridge[];
  bridgeSummary: string;
  frameIndex: number;
  dynamicOcclusion: boolean;
  cubieVisibleMask: Uint8Array;
  skippedCubieMath: number;
  // External acoustic coupling (populated by double-r-integrated when acoustics is active)
  acousticInput: AcousticCouplingInput;
}

export const LOCAL_FACE_NORMALS: ReadonlyArray<[number, number, number]> = [
  [0, 1, 0],
  [0, -1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export const LOCAL_FACE_UV: ReadonlyArray<{
  u: [number, number, number];
  v: [number, number, number];
}> = [
  { u: [1, 0, 0], v: [0, 0, -1] },
  { u: [1, 0, 0], v: [0, 0, 1] },
  { u: [0, 0, -1], v: [0, 1, 0] },
  { u: [0, 0, 1], v: [0, 1, 0] },
  { u: [1, 0, 0], v: [0, 1, 0] },
  { u: [-1, 0, 0], v: [0, 1, 0] },
];

export interface FaceOptics {
  label: string;
  rgb: [number, number, number];
  stereoDepth: number;
}

export const LUSCHER_FACE_OPTICS: ReadonlyArray<FaceOptics> = [
  { label: 'U · Cyan-Prism', rgb: [34, 211, 238], stereoDepth: -0.35 },
  { label: 'D · Deep Cobalt', rgb: [37, 99, 235], stereoDepth: -1.0 },
  { label: 'R · Lüscher Red', rgb: [244, 63, 94], stereoDepth: 1.0 },
  { label: 'L · Amber-Fire', rgb: [249, 115, 22], stereoDepth: 0.72 },
  { label: 'F · Royal Blue', rgb: [59, 130, 246], stereoDepth: -0.88 },
  { label: 'B · Signal Crimson', rgb: [239, 68, 68], stereoDepth: 0.92 },
];

const INV_SQRT2 = Math.SQRT1_2;
const SPHERE_TERMINAL_COORDS: ReadonlyArray<[number, number, number]> = [
  [INV_SQRT2, INV_SQRT2, 0],
  [-INV_SQRT2, INV_SQRT2, 0],
  [0, INV_SQRT2, INV_SQRT2],
  [0, INV_SQRT2, -INV_SQRT2],
  [INV_SQRT2, 0, INV_SQRT2],
  [-INV_SQRT2, 0, INV_SQRT2],
  [INV_SQRT2, 0, -INV_SQRT2],
  [-INV_SQRT2, 0, -INV_SQRT2],
  [INV_SQRT2, -INV_SQRT2, 0],
  [-INV_SQRT2, -INV_SQRT2, 0],
  [0, -INV_SQRT2, INV_SQRT2],
  [0, -INV_SQRT2, -INV_SQRT2],
];

export const TESLA_SPHERE_RADIUS = 2.42;

export function identityMat3(): Mat3 {
  return [1, 0, 0, 0, 1, 0, 0, 0, 1];
}

export function mulMat3(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],

    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],

    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

export function axisRotMat3(axis: 'x' | 'y' | 'z', angle: number): Mat3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (axis === 'x') {
    return [1, 0, 0, 0, c, -s, 0, s, c];
  }
  if (axis === 'y') {
    return [c, 0, s, 0, 1, 0, -s, 0, c];
  }
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

export function transformVec3(
  m: Mat3,
  x: number,
  y: number,
  z: number
): [number, number, number] {
  return [
    m[0] * x + m[1] * y + m[2] * z,
    m[3] * x + m[4] * y + m[5] * z,
    m[6] * x + m[7] * y + m[8] * z,
  ];
}

export function createInitialCubies(): Cubie[] {
  const cubies: Cubie[] = [];
  let id = 0;
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        if (x === 0 && y === 0 && z === 0) continue;
        const len = Math.hypot(x, y, z) || 1;
        const jx = Math.sin(id * 1.7) * 0.16;
        const jy = Math.cos(id * 2.3) * 0.16;
        const jz = Math.sin(id * 3.1) * 0.16;
        const nLen = Math.hypot(x / len + jx, y / len + jy, z / len + jz) || 1;

        cubies.push({
          id,
          gx: x,
          gy: y,
          gz: z,
          rot: identityMat3(),
          outerFaces: [
            y === 1,
            y === -1,
            x === 1,
            x === -1,
            z === 1,
            z === -1,
          ],
          shatterDir: [
            (x / len + jx) / nLen,
            (y / len + jy) / nLen,
            (z / len + jz) / nLen,
          ],
          shatterPhase: id * 0.47,
          systolic: new Float32Array(256),
          supercurrent: 0,
        });
        id++;
      }
    }
  }
  return cubies;
}

export function createInitialTerminals(): TeslaTerminal[] {
  return SPHERE_TERMINAL_COORDS.map(([ux, uy, uz], idx) => ({
    id: idx,
    label: `T${String(idx + 1).padStart(2, '0')}`,
    ux,
    uy,
    uz,
    contacted: idx === 0,
    induced: 0,
    phase: idx * 0.5236,
  }));
}

export function createEngineState(): RubiksEngineState {
  const state: RubiksEngineState = {
    cubies: createInitialCubies(),
    activeMove: null,
    moveQueue: [],
    moveCount: 0,
    time: 0,
    pulseEnergy: 0,
    pulseRadius: 0,
    shatterActive: false,
    shatterAmount: 0,
    shatterHz: 144,
    kernel: 'tesla',
    waveformHistory: new Float32Array(128),
    waveformHead: 0,
    activeCellSum: 0,
    peakCoherence: 0.96,
    teslaEnabled: true,
    bridgeMode: 'auto',
    modulationDepth: 0.82,
    puckTempMk: 15.0,
    puckExcitation: 0.72,
    bridgePulse: 0.35,
    terminals: createInitialTerminals(),
    bridges: [],
    bridgeSummary: 'T01 → PUCK → T10, T07',
    frameIndex: 0,
    dynamicOcclusion: true,
    cubieVisibleMask: new Uint8Array(26).fill(1),
    skippedCubieMath: 0,
    acousticInput: {
      rmsEnergy: 0,
      lowBand: 0,
      midBand: 0,
      highBand: 0,
      watermarkCarrier: 0,
    },
  };
  recomputeTeslaCircuit(state);
  updateSystolicMatrices(state, 0);
  return state;
}

// Compute compact deterministic state signature for acoustic sub-channel watermarking
export function getEngineStateSignature(state: RubiksEngineState): {
  terminalMask: number;
  moveCount: number;
  hz: number;
  kernelCode: number;
} {
  let terminalMask = 0;
  for (let i = 0; i < state.terminals.length; i++) {
    if (state.terminals[i].contacted) {
      terminalMask |= 1 << i;
    }
  }
  const kernelCode = Math.max(
    0,
    KERNEL_MODES.findIndex((k) => k.id === state.kernel)
  );
  return {
    terminalMask,
    moveCount: state.moveCount & 0xff,
    hz: Math.round(state.shatterHz) & 0x1ff,
    kernelCode,
  };
}

export function recomputeTeslaCircuit(state: RubiksEngineState): void {
  const terms = state.terminals;
  for (let i = 0; i < terms.length; i++) {
    terms[i].induced = terms[i].contacted ? 1 : 0;
  }
  for (let i = 0; i < state.cubies.length; i++) {
    state.cubies[i].supercurrent = 0;
  }

  state.bridges.length = 0;

  if (!state.teslaEnabled) {
    state.puckExcitation = 0;
    state.bridgeSummary = 'Circuit Disengaged';
    return;
  }

  const contactedIds: number[] = [];
  for (let i = 0; i < terms.length; i++) {
    if (terms[i].contacted) contactedIds.push(i);
  }

  if (contactedIds.length === 0) {
    state.puckExcitation = 0.14;
    state.bridgeSummary = 'Idle · Click any sphere node (T01–T12) to modulate';
    return;
  }

  let latticeHashX = 0;
  let latticeHashY = 0;
  let latticeHashZ = 0;
  for (let i = 0; i < state.cubies.length; i++) {
    const c = state.cubies[i];
    const align = c.rot[0] + c.rot[4] * 2 + c.rot[8] * 3;
    latticeHashX += c.gx * align;
    latticeHashY += c.gy * align;
    latticeHashZ += c.gz * align;
  }
  const freqBucket = Math.floor(state.shatterHz / 45);
  const exitLabels = new Set<string>();

  if (state.bridgeMode === 'point-to-point' && contactedIds.length >= 2) {
    for (let k = 0; k < contactedIds.length; k++) {
      const a = contactedIds[k];
      const b = contactedIds[(k + 1) % contactedIds.length];
      if (k === contactedIds.length - 1 && contactedIds.length === 2) break;
      const cond = 0.72 + state.modulationDepth * 0.28;
      state.bridges.push({
        fromTerminal: a,
        toTerminal: -1,
        viaPuck: true,
        conductance: cond,
        seed: a * 17 + 3,
      });
      state.bridges.push({
        fromTerminal: b,
        toTerminal: -1,
        viaPuck: true,
        conductance: cond,
        seed: b * 19 + 7,
      });
      state.bridges.push({
        fromTerminal: a,
        toTerminal: b,
        viaPuck: false,
        conductance: cond * 0.85,
        seed: a * 31 + b * 13,
      });
      terms[a].induced = 1;
      terms[b].induced = 1;
      exitLabels.add(terms[b].label);
    }
  } else {
    for (let k = 0; k < contactedIds.length; k++) {
      const srcIdx = contactedIds[k];
      const src = terms[srcIdx];

      state.bridges.push({
        fromTerminal: srcIdx,
        toTerminal: -1,
        viaPuck: true,
        conductance: 0.78 + state.modulationDepth * 0.22,
        seed: srcIdx * 23 + 11,
      });

      let best1 = -1;
      let best1Score = -999;
      let best2 = -1;
      let best2Score = -999;

      for (let j = 0; j < terms.length; j++) {
        if (j === srcIdx) continue;
        const dst = terms[j];
        const antipodal = -(src.ux * dst.ux + src.uy * dst.uy + src.uz * dst.uz);
        const permBias = Math.cos(
          (dst.ux * latticeHashX + dst.uy * latticeHashY + dst.uz * latticeHashZ) * 0.09 +
            (j + srcIdx + freqBucket) * 0.95
        );
        const score = antipodal * 0.62 + permBias * 0.55;

        if (score > best1Score) {
          best2 = best1;
          best2Score = best1Score;
          best1 = j;
          best1Score = score;
        } else if (score > best2Score) {
          best2 = j;
          best2Score = score;
        }
      }

      const targets = best2 >= 0 && state.modulationDepth > 0.38 ? [best1, best2] : [best1];
      for (let ti = 0; ti < targets.length; ti++) {
        const dstIdx = targets[ti];
        if (dstIdx < 0) continue;
        const cond = Math.max(0.35, Math.min(1, (ti === 0 ? 0.92 : 0.68) * (0.45 + state.modulationDepth * 0.55)));
        state.bridges.push({
          fromTerminal: dstIdx,
          toTerminal: -1,
          viaPuck: true,
          conductance: cond,
          seed: srcIdx * 41 + dstIdx * 17,
        });
        state.bridges.push({
          fromTerminal: srcIdx,
          toTerminal: dstIdx,
          viaPuck: false,
          conductance: cond * 0.78,
          seed: srcIdx * 29 + dstIdx * 37,
        });
        terms[dstIdx].induced = Math.max(terms[dstIdx].induced, cond);
        exitLabels.add(terms[dstIdx].label);
      }
    }
  }

  for (let b = 0; b < state.bridges.length; b++) {
    const br = state.bridges[b];
    const tA = terms[br.fromTerminal];
    const tB = br.toTerminal >= 0 ? terms[br.toTerminal] : null;

    for (let cIdx = 0; cIdx < state.cubies.length; cIdx++) {
      const c = state.cubies[cIdx];
      const clen = Math.hypot(c.gx, c.gy, c.gz) || 1;
      const cx = c.gx / clen;
      const cy = c.gy / clen;
      const cz = c.gz / clen;

      const alignA = cx * tA.ux + cy * tA.uy + cz * tA.uz;
      if (alignA > 0.62) {
        c.supercurrent = Math.min(1, c.supercurrent + (alignA - 0.55) * 1.9 * br.conductance);
      }
      if (tB) {
        const alignB = cx * tB.ux + cy * tB.uy + cz * tB.uz;
        if (alignB > 0.62) {
          c.supercurrent = Math.min(1, c.supercurrent + (alignB - 0.55) * 1.5 * br.conductance);
        }
      }
    }
  }

  state.puckExcitation = Math.min(
    1,
    0.38 + contactedIds.length * 0.16 + state.modulationDepth * 0.32
  );

  const entriesStr = contactedIds.map((id) => terms[id].label).join('+');
  const exitsStr = Array.from(exitLabels).slice(0, 4).join(', ');
  state.bridgeSummary = exitsStr
    ? `${entriesStr} → PUCK → ${exitsStr}`
    : `${entriesStr} → PUCK CORE`;
}

export function toggleTerminalContact(
  state: RubiksEngineState,
  terminalId: number
): boolean {
  const term = state.terminals[terminalId];
  if (!term) return false;
  term.contacted = !term.contacted;
  state.bridgePulse = 1.0;
  recomputeTeslaCircuit(state);
  return term.contacted;
}

export function clearTerminalContacts(state: RubiksEngineState): void {
  for (let i = 0; i < state.terminals.length; i++) {
    state.terminals[i].contacted = i === 0;
  }
  state.bridgePulse = 0.7;
  recomputeTeslaCircuit(state);
}

export function pulseTeslaBridge(state: RubiksEngineState): void {
  state.bridgePulse = 1.0;
  const anyContact = state.terminals.some((t) => t.contacted);
  if (!anyContact) {
    state.terminals[0].contacted = true;
  }
  recomputeTeslaCircuit(state);
}

export function isCubieInMove(cubie: Cubie, axis: MoveAxis): boolean {
  switch (axis) {
    case 'U':
      return cubie.gy === 1;
    case 'D':
      return cubie.gy === -1;
    case 'R':
      return cubie.gx === 1;
    case 'L':
      return cubie.gx === -1;
    case 'F':
      return cubie.gz === 1;
    case 'B':
      return cubie.gz === -1;
  }
}

export function getMoveRotationParams(
  axis: MoveAxis,
  dir: 1 | -1
): { rotAxis: 'x' | 'y' | 'z'; sign: number } {
  switch (axis) {
    case 'U':
      return { rotAxis: 'y', sign: -1 * dir };
    case 'D':
      return { rotAxis: 'y', sign: 1 * dir };
    case 'R':
      return { rotAxis: 'x', sign: -1 * dir };
    case 'L':
      return { rotAxis: 'x', sign: 1 * dir };
    case 'F':
      return { rotAxis: 'z', sign: -1 * dir };
    case 'B':
      return { rotAxis: 'z', sign: 1 * dir };
  }
}

export function enqueueMove(
  state: RubiksEngineState,
  axis: MoveAxis,
  dir: 1 | -1 = 1
): void {
  if (state.moveQueue.length > 24) return;
  state.moveQueue.push({ axis, dir });
}

export function enqueueScramble(state: RubiksEngineState, steps = 9): void {
  const axes: MoveAxis[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  let prev: MoveAxis | null = null;
  for (let i = 0; i < steps; i++) {
    let pick = axes[Math.floor(Math.random() * axes.length)];
    while (pick === prev) {
      pick = axes[Math.floor(Math.random() * axes.length)];
    }
    prev = pick;
    const dir: 1 | -1 = Math.random() > 0.35 ? 1 : -1;
    state.moveQueue.push({ axis: pick, dir });
  }
}

export function resetCubeState(state: RubiksEngineState): void {
  state.cubies = createInitialCubies();
  state.activeMove = null;
  state.moveQueue = [];
  state.moveCount = 0;
  state.shatterActive = false;
  state.pulseEnergy = 0.65;
  state.pulseRadius = 0;
  recomputeTeslaCircuit(state);
}

export function triggerBlueRayPulse(state: RubiksEngineState): void {
  state.pulseEnergy = 1.0;
  state.pulseRadius = 0.05;
  state.bridgePulse = 0.9;
  state.shatterActive = false;
}

function commitMove(state: RubiksEngineState, axis: MoveAxis, dir: 1 | -1): void {
  const { rotAxis, sign } = getMoveRotationParams(axis, dir);
  const angle = (Math.PI / 2) * sign;
  const rMat = axisRotMat3(rotAxis, angle);
  const snappedRot: Mat3 = [
    Math.round(rMat[0]), Math.round(rMat[1]), Math.round(rMat[2]),
    Math.round(rMat[3]), Math.round(rMat[4]), Math.round(rMat[5]),
    Math.round(rMat[6]), Math.round(rMat[7]), Math.round(rMat[8]),
  ];

  for (const c of state.cubies) {
    if (!isCubieInMove(c, axis)) continue;
    const [nx, ny, nz] = transformVec3(snappedRot, c.gx, c.gy, c.gz);
    c.gx = Math.round(nx);
    c.gy = Math.round(ny);
    c.gz = Math.round(nz);
    c.rot = mulMat3(snappedRot, c.rot);
  }
  state.moveCount += 1;
  recomputeTeslaCircuit(state);
}

const cachedCubieActive = new Uint16Array(26);
const cachedCubieEnergy = new Float32Array(26);

export function updateSystolicMatrices(
  state: RubiksEngineState,
  dt: number
): void {
  const t = state.time;
  const hzRatio = state.shatterHz / 120;
  const pulse = state.pulseEnergy;
  const shatter = state.shatterAmount;
  const kernel = state.kernel;
  const bPulse = state.bridgePulse;
  const frame = state.frameIndex;
  const ac = state.acousticInput;
  const useOcclusion = state.dynamicOcclusion && dt > 0 && pulse < 0.05;

  let activeCount = 0;
  let energyAccum = 0;
  let skipped = 0;

  for (let i = 0; i < state.cubies.length; i++) {
    const c = state.cubies[i];
    const scBoost = state.teslaEnabled ? c.supercurrent : 0;

    if (useOcclusion) {
      const visible = state.cubieVisibleMask[i] === 1;
      const shouldSkip =
        (!visible && scBoost < 0.15 && ((i + frame) & 3) !== 0) ||
        (visible && scBoost < 0.15 && ((i + frame) & 1) === 1);
      if (shouldSkip) {
        activeCount += cachedCubieActive[i];
        energyAccum += cachedCubieEnergy[i];
        skipped++;
        continue;
      }
    }

    const grid = c.systolic;
    const phaseBase = c.gx * 1.1 + c.gy * 1.3 + c.gz * 0.9;
    const radialDist = Math.hypot(c.gx, c.gy, c.gz);
    let cubieActive = 0;
    let cubieEnergy = 0;

    // Band-coupled acoustic injection from double-r-acoustics
    const acousticLift =
      ac.rmsEnergy * 0.3 +
      (c.gy < 0 ? ac.lowBand * 0.35 : c.gy > 0 ? ac.highBand * 0.35 : ac.midBand * 0.32);

    for (let y = 0; y < 16; y++) {
      const ny = (y - 7.5) * 0.133;
      const rowOffset = y * 16;
      for (let x = 0; x < 16; x++) {
        const nx = (x - 7.5) * 0.133;
        let val = 0;

        if (kernel === 'tesla') {
          const r = Math.hypot(nx, ny);
          const superFlux =
            0.42 +
            0.42 * Math.cos(r * 8.5 - t * 4.4 * hzRatio + phaseBase) *
              Math.cos((nx + ny) * 3.8 - t * 2.1);
          const conduit = Math.exp(-Math.abs(nx - ny * 0.6) * 5.2) * (0.35 + scBoost * 0.75);
          val = Math.min(1, superFlux * 0.55 + conduit + scBoost * 0.32 * (0.7 + 0.3 * Math.sin(t * 9 + r * 6)));
        } else if (kernel === 'refractal') {
          const r = Math.hypot(nx, ny);
          val =
            0.5 +
            0.5 *
              Math.sin(r * 7.2 - t * 3.1 * hzRatio + phaseBase) *
              Math.cos((nx - ny) * 4.5 + t * 1.8);
        } else if (kernel === 'anechoic') {
          const r = Math.hypot(nx + c.gx * 0.35, ny + c.gy * 0.35);
          val = 0.5 + 0.5 * Math.cos(r * 10.5 - t * 4.2 * hzRatio);
        } else if (kernel === 'joker') {
          const env = 0.5 + 0.5 * Math.sin(t * 5.2 + nx * 3.6 + c.id * 0.5);
          const wave = Math.sin(nx * 14.0 - t * 7.0 * hzRatio) * env;
          const band = Math.exp(-Math.pow((ny - wave * 0.65) * 4.2, 2));
          val = band;
        } else if (kernel === 'pacific') {
          const swell =
            Math.sin(nx * 4.5 + t * 1.4 + c.gz) * 0.5 +
            Math.sin(ny * 8.0 - t * 2.6 * hzRatio + c.gx) * 0.5;
          val = 0.5 + 0.5 * swell;
        } else {
          const para = 0.65 - 0.85 * Math.pow(nx + Math.sin(t * 1.5 + c.id) * 0.3, 2);
          const dist = Math.abs(ny - para);
          const beepPulse = 0.5 + 0.5 * Math.sin(t * 9.0 + radialDist * 4.0);
          val = Math.exp(-dist * 7.5) * (0.6 + 0.4 * beepPulse);
        }

        if (acousticLift > 0.02) {
          val = Math.min(1, val + acousticLift * (0.5 + 0.5 * Math.sin(x * 0.7 + t * 8)));
        }

        if (scBoost > 0.05 && kernel !== 'tesla') {
          val = Math.min(1, val + scBoost * (0.28 + bPulse * 0.35));
        }

        if (pulse > 0.01) {
          const ring = Math.exp(-Math.pow(radialDist - state.pulseRadius * 1.7, 2) * 3.5);
          val = Math.min(1, val * (1 - pulse * 0.5) + ring * pulse * 1.15);
        }

        if (shatter > 0.01) {
          const frac =
            0.5 +
            0.5 * Math.sin((x * 1.3 - y * 1.1) + t * state.shatterHz * 0.14 + c.shatterPhase);
          val = val * (1 - shatter * 0.55) + frac * shatter * 0.85;
        }

        grid[rowOffset + x] = val;
        if (val > 0.56) cubieActive++;
        cubieEnergy += val;
      }
    }

    cachedCubieActive[i] = cubieActive;
    cachedCubieEnergy[i] = cubieEnergy;
    activeCount += cubieActive;
    energyAccum += cubieEnergy;
  }

  state.skippedCubieMath = skipped;
  state.activeCellSum = activeCount;
  const meanEnergy = energyAccum / (26 * 256);
  state.puckTempMk = 14.8 + shatter * 24.5 + state.puckExcitation * 0.4;
  state.peakCoherence = Math.max(
    0.12,
    Math.min(
      0.999,
      0.88 + meanEnergy * 0.11 - shatter * 0.34 + pulse * 0.1 + (state.teslaEnabled ? 0.03 : 0)
    )
  );

  if (dt >= 0) {
    const bridgeHarmonic = state.teslaEnabled
      ? Math.sin(t * (state.shatterHz * 0.14)) * (0.14 + state.puckExcitation * 0.24 + bPulse * 0.32)
      : 0;
    const sample =
      (meanEnergy - 0.5) * 1.5 +
      bridgeHarmonic +
      ac.rmsEnergy * 0.55 * Math.sin(t * 22) +
      Math.sin(t * state.shatterHz * 0.09) * (0.14 + shatter * 0.45) +
      pulse * 0.42 * Math.cos(t * 28);
    state.waveformHistory[state.waveformHead] = Math.max(-1, Math.min(1, sample));
    state.waveformHead = (state.waveformHead + 1) % state.waveformHistory.length;
  }
}

export function stepEngine(state: RubiksEngineState, dt: number): void {
  const safeDt = Math.min(dt, 0.05);
  state.time += safeDt;
  state.frameIndex = (state.frameIndex + 1) | 0;

  if (!state.activeMove && state.moveQueue.length > 0) {
    const next = state.moveQueue.shift()!;
    const fast = state.moveQueue.length > 1;
    state.activeMove = {
      axis: next.axis,
      dir: next.dir,
      progress: 0,
      duration: fast ? 0.16 : 0.28,
    };
  }

  if (state.activeMove) {
    state.activeMove.progress += safeDt / state.activeMove.duration;
    if (state.activeMove.progress >= 1) {
      commitMove(state, state.activeMove.axis, state.activeMove.dir);
      state.activeMove = null;
    }
  }

  if (state.pulseEnergy > 0.001) {
    state.pulseEnergy = Math.max(0, state.pulseEnergy - safeDt * 0.92);
    state.pulseRadius += safeDt * 2.8;
  } else {
    state.pulseEnergy = 0;
  }

  if (state.bridgePulse > 0.002) {
    state.bridgePulse = Math.max(0, state.bridgePulse - safeDt * 1.45);
  } else {
    state.bridgePulse = 0;
  }

  const targetShatter = state.shatterActive ? 1 : 0;
  state.shatterAmount += (targetShatter - state.shatterAmount) * Math.min(1, safeDt * 6.5);
  if (Math.abs(targetShatter - state.shatterAmount) < 0.002) {
    state.shatterAmount = targetShatter;
  }

  updateSystolicMatrices(state, safeDt);
}
