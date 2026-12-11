// 16-bit PCM WAV encoding, to save/share the clip around a decision.
export function encodeWav(samples, fs) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + 2 * n);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + 2 * n, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, fs, true); v.setUint32(28, fs * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, 2 * n, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
  return new Uint8Array(buf);
}

export function decodeWav(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fs = v.getUint32(24, true), bits = v.getUint16(34, true), ch = v.getUint16(22, true);
  if (bits !== 16) throw new Error('only 16-bit WAV');
  // find the data chunk
  let o = 12;
  while (o < bytes.length - 8) {
    const id = String.fromCharCode(...bytes.subarray(o, o + 4)), size = v.getUint32(o + 4, true);
    if (id === 'data') {
      const n = Math.floor(size / 2 / ch);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = v.getInt16(o + 8 + 2 * i * ch, true) / 0x7fff;
      return { samples: out, fs };
    }
    o += 8 + size + (size & 1);
  }
  throw new Error('no data chunk');
}
