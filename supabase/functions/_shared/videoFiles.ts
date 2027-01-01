// Joins clips, cuts them to shape and swaps the soundtrack without re-encoding,
// so it is fast and loses no quality. Works from disk to keep memory low.
import {
  ALL_FORMATS, CustomSource, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink, EncodedVideoPacketSource, Input, Mp4OutputFormat, Output, StreamTarget,
} from "npm:mediabunny@1.66.8";

type Bytes = Uint8Array<ArrayBuffer>;

// The edge runtime has no Deno.SeekMode, only its numbers.
const FROM_START = 0 as Deno.SeekMode;

function openInput(path: string) {
  return new Input({
    formats: ALL_FORMATS,
    source: new CustomSource({
      getSize: async () => (await Deno.stat(path)).size,
      read: async (start, end) => {
        using file = await Deno.open(path, { read: true });
        await file.seek(start, FROM_START);
        const out = new Uint8Array(end - start);
        for (let at = 0; at < out.length;) {
          const n = await file.read(out.subarray(at));
          if (n === null) return out.subarray(0, at);
          at += n;
        }
        return out;
      },
    }),
  });
}

// ── Cropping: H.264 stores the visible window in its header ──

class Bits {
  at = 0;
  constructor(public b: number[] = []) {}
  static from(bytes: Uint8Array) {
    const b: number[] = [];
    for (const byte of bytes) for (let i = 7; i >= 0; i--) b.push(byte >> i & 1);
    return new Bits(b);
  }
  u(n: number) { let v = 0; while (n--) v = v * 2 + this.b[this.at++]; return v; }
  ue() { let z = 0; while (this.b[this.at++] === 0) z++; return 2 ** z - 1 + this.u(z); }
  se() { const v = this.ue(); return v & 1 ? (v + 1) / 2 : -v / 2; }
  putUe(v: number) {
    const s = (v + 1).toString(2);
    for (let i = 1; i < s.length; i++) this.b.push(0);
    for (const c of s) this.b.push(Number(c));
  }
}

function skipScalingList(r: Bits, size: number) {
  let last = 8, next = 8;
  for (let i = 0; i < size; i++) {
    if (next) next = (last + r.se() + 256) % 256;
    last = next || last;
  }
}

/** Narrows the visible window of an H.264 sequence header to `cut` (width : height), centred. */
export function cropSps(sps: Uint8Array, cut: [number, number]): { sps: Bytes; width: number; height: number } {
  const raw: number[] = [];
  for (let i = 0; i < sps.length; i++) if (!(i > 2 && sps[i] === 3 && sps[i - 1] === 0 && sps[i - 2] === 0)) raw.push(sps[i]);
  const r = Bits.from(Uint8Array.from(raw));
  r.u(8);
  const profile = r.u(8); r.u(16); r.ue();
  let chroma = 1;
  if ([100, 110, 122, 244, 44, 83, 86, 118, 128].includes(profile)) {
    chroma = r.ue();
    if (chroma === 3) r.u(1);
    r.ue(); r.ue(); r.u(1);
    if (r.u(1)) for (let i = 0; i < (chroma === 3 ? 12 : 8); i++) if (r.u(1)) skipScalingList(r, i < 6 ? 16 : 64);
  }
  r.ue();
  const poc = r.ue();
  if (poc === 0) r.ue();
  else if (poc === 1) { r.u(1); r.se(); r.se(); for (let n = r.ue(); n > 0; n--) r.se(); }
  r.ue(); r.u(1);
  const mbW = r.ue() + 1, mapH = r.ue() + 1, frameOnly = r.u(1);
  if (!frameOnly) r.u(1);
  r.u(1);
  const cropAt = r.at;
  const old = r.u(1) ? [r.ue(), r.ue(), r.ue(), r.ue()] : [0, 0, 0, 0];
  const restAt = r.at;
  const unitX = chroma === 1 || chroma === 2 ? 2 : 1;
  const unitY = (chroma === 1 ? 2 : 1) * (2 - frameOnly);
  const w = mbW * 16 - (old[0] + old[1]) * unitX, h = mapH * 16 * (2 - frameOnly) - (old[2] + old[3]) * unitY;
  const width = Math.min(w, Math.round(h * cut[0] / cut[1] / 2) * 2), height = Math.min(h, Math.round(w * cut[1] / cut[0] / 2) * 2);
  const dx = Math.floor((w - width) / unitX), dy = Math.floor((h - height) / unitY);

  const out = new Bits(r.b.slice(0, cropAt));
  out.b.push(1);
  out.putUe(old[0] + (dx >> 1)); out.putUe(old[1] + dx - (dx >> 1));
  out.putUe(old[2] + (dy >> 1)); out.putUe(old[3] + dy - (dy >> 1));
  out.b.push(...r.b.slice(restAt, r.b.lastIndexOf(1) + 1));
  while (out.b.length % 8) out.b.push(0);
  const bytes: number[] = [];
  for (let i = 0; i < out.b.length; i += 8) {
    const byte = parseInt(out.b.slice(i, i + 8).join(""), 2);
    const n = bytes.length;
    if (byte <= 3 && n > 1 && bytes[n - 1] === 0 && bytes[n - 2] === 0) bytes.push(3);
    bytes.push(byte);
  }
  return { sps: Uint8Array.from(bytes), width, height };
}

/** Rewrites the header inside an MP4 decoder description (avcC). */
function cropDescription(desc: Uint8Array, cut: [number, number]) {
  const len = desc[6] << 8 | desc[7];
  const c = cropSps(desc.subarray(8, 8 + len), cut);
  const out = new Uint8Array(desc.length - len + c.sps.length);
  out.set(desc.subarray(0, 6));
  out[6] = c.sps.length >> 8; out[7] = c.sps.length & 255;
  out.set(c.sps, 8);
  out.set(desc.subarray(8 + len), 8 + c.sps.length);
  return { description: out, width: c.width, height: c.height };
}

/** Rewrites headers repeated inside a key frame, when the encoder added them. */
function cropFrame(data: Uint8Array, cut: [number, number]): Uint8Array {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const parts: Uint8Array[] = [];
  let changed = false;
  for (let at = 0; at + 4 <= data.length;) {
    const len = view.getUint32(at);
    let nal: Uint8Array = data.subarray(at + 4, at + 4 + len);
    if ((nal[0] & 31) === 7) { nal = cropSps(nal, cut).sps; changed = true; }
    const head = new Uint8Array(4);
    new DataView(head.buffer).setUint32(0, nal.length);
    parts.push(head, nal);
    at += 4 + len;
  }
  if (!changed) return data;
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

const bytesOf = (d: AllowSharedBufferSource | undefined) =>
  !d ? new Uint8Array() : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer as ArrayBuffer, d.byteOffset, d.byteLength) : new Uint8Array(d as ArrayBuffer);

/** Joins `clips` in order into `out`; `soundtrack` replaces the clips' own sound. Returns length and size. */
export async function buildVideo(o: { clips: string[]; out: string; cut?: [number, number] | null; soundtrack?: string | null }) {
  const inputs = o.clips.map(openInput);
  const sound = o.soundtrack ? openInput(o.soundtrack) : null;
  const file = await Deno.open(o.out, { write: true, create: true, truncate: true });
  try {
    const target = new StreamTarget(new WritableStream({
      write: async ({ data, position }) => {
        await file.seek(position, FROM_START);
        for (let at = 0; at < data.length;) at += await file.write(data.subarray(at));
      },
    }), { chunked: true, chunkSize: 4 * 1024 * 1024 });
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "reserve" }), target });
    const video = new EncodedVideoPacketSource("avc");
    output.addVideoTrack(video, { maximumPacketCount: 60 * 200 });

    const first = await (sound ?? inputs[0]).getPrimaryAudioTrack();
    const codec = first && await first.getCodec();
    const audio = codec ? new EncodedAudioPacketSource(codec) : null;
    if (audio) output.addAudioTrack(audio, { maximumPacketCount: 60 * 200 });
    await output.start();

    let offset = 0, reference = "", size = { width: 0, height: 0 };
    const lengths: number[] = [];
    for (const input of inputs) {
      const track = await input.getPrimaryVideoTrack();
      const config = await track?.getDecoderConfig();
      if (!track || !config || await track.getCodec() !== "avc") throw new Error("Clip is not H.264 video");
      const key = bytesOf(config.description).join();
      if (reference && key !== reference) throw new Error("Clips were encoded differently and cannot be joined");
      reference = key;
      const cropped = o.cut ? cropDescription(bytesOf(config.description), o.cut) : null;
      size = { width: cropped?.width ?? config.codedWidth!, height: cropped?.height ?? config.codedHeight! };
      const meta = { decoderConfig: { ...config, ...(cropped && { description: cropped.description, codedWidth: cropped.width, codedHeight: cropped.height, displayAspectWidth: cropped.width, displayAspectHeight: cropped.height }) } };
      const length = await track.computeDuration();
      for await (const p of new EncodedPacketSink(track).packets()) {
        const data = o.cut && p.type === "key" ? cropFrame(p.data, o.cut) : p.data;
        await video.add(new EncodedPacket(data, p.type, p.timestamp + offset, p.duration), meta);
      }
      const own = audio && !sound ? await input.getPrimaryAudioTrack() : null;
      const ownConfig = await own?.getDecoderConfig();
      if (own && ownConfig) {
        for await (const p of new EncodedPacketSink(own).packets()) {
          if (p.timestamp >= 0 && p.timestamp < length) await audio!.add(p.clone({ timestamp: p.timestamp + offset }), { decoderConfig: ownConfig });
        }
      }
      lengths.push(length);
      offset += length;
    }
    if (sound && audio && first) {
      const config = await first.getDecoderConfig();
      for await (const p of new EncodedPacketSink(first).packets()) {
        if (p.timestamp >= offset) break;
        if (p.timestamp >= 0) await audio.add(p, { decoderConfig: config! });
      }
    }
    await output.finalize();
    return { seconds: offset, lengths, ...size };
  } finally {
    file.close();
    for (const i of [...inputs, ...(sound ? [sound] : [])]) i.dispose();
  }
}
