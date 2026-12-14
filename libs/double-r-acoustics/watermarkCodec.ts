// Siloed Sub-Channel Machine-State Watermark Codec
// Encodes live deterministic machine state (active Tesla terminals, cube moves, kernel ID)
// into a compact 24-bit FSK frame with CRC-5 verification for transmission on an
// isolated ultrasonic / sub-channel carrier separate from main audible speakers.

export interface MachineStatePayload {
  terminalMask: number; // 12 bits (T01..T12)
  moveCount: number; // 4 bits (mod 16 current state)
  kernelCode: number; // 3 bits (0..7)
}

export interface EncodedWatermarkFrame {
  bits: Uint8Array; // 24 bits: [12 terminalMask][4 moveCount][3 kernelCode][5 CRC5]
  hex: string;
  binaryString: string;
  crc5: number;
  valid: boolean;
}

export type WatermarkBandMode = 'ultrasonic-silo' | 'audible-monitor';

export function getCarrierFrequencies(mode: WatermarkBandMode): {
  spaceHz: number;
  markHz: number;
  highpassHz: number;
} {
  if (mode === 'audible-monitor') {
    return { spaceHz: 2420, markHz: 2860, highpassHz: 1800 };
  }
  // Isolated ultrasonic sub-channel band well above normal speech/music fundamentals
  return { spaceHz: 18450, markHz: 19150, highpassHz: 17600 };
}

function computeCrc5(data19: number): number {
  let crc = 0x1f;
  for (let i = 18; i >= 0; i--) {
    const bit = (data19 >> i) & 1;
    const msb = (crc >> 4) & 1;
    crc = ((crc << 1) & 0x1f) ^ (bit ^ msb ? 0x05 : 0);
  }
  return crc & 0x1f;
}

export function encodeStateWatermark(
  payload: MachineStatePayload
): EncodedWatermarkFrame {
  const mask12 = payload.terminalMask & 0xfff;
  const move4 = payload.moveCount & 0xf;
  const kern3 = payload.kernelCode & 0x7;

  const data19 = (mask12 << 7) | (move4 << 3) | kern3;
  const crc5 = computeCrc5(data19);
  const full24 = ((data19 << 5) | crc5) >>> 0;

  const bits = new Uint8Array(24);
  let bin = '';
  for (let i = 23; i >= 0; i--) {
    const b = (full24 >>> i) & 1;
    bits[23 - i] = b;
    bin += b ? '1' : '0';
  }

  return {
    bits,
    hex: '0x' + full24.toString(16).toUpperCase().padStart(6, '0'),
    binaryString: bin,
    crc5,
    valid: true,
  };
}

export function decodeStateWatermark(
  bits: Uint8Array
): (MachineStatePayload & { crc5: number; valid: boolean }) {
  let full24 = 0;
  for (let i = 0; i < 24 && i < bits.length; i++) {
    full24 = (full24 << 1) | (bits[i] ? 1 : 0);
  }
  const data19 = full24 >>> 5;
  const rxCrc = full24 & 0x1f;
  const expectedCrc = computeCrc5(data19);

  return {
    terminalMask: (data19 >>> 7) & 0xfff,
    moveCount: (data19 >>> 3) & 0xf,
    kernelCode: data19 & 0x7,
    crc5: rxCrc,
    valid: rxCrc === expectedCrc,
  };
}
