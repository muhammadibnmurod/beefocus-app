// All sounds are synthesized with the Web Audio API, so the app ships no audio files.
import type { AmbientId, SoundId } from "./store";

let ctx: AudioContext | null = null;

function ac(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, vol: number, type: OscillatorType = "sine") {
  const c = ac();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

export function playSound(id: SoundId, volume: number) {
  if (id === "none" || volume <= 0) return;
  const t = ac().currentTime + 0.02;
  const v = Math.min(1, volume) * 0.5;
  switch (id) {
    case "bell":
      // fundamental + inharmonic partials give a bell-like timbre
      [1, 2.76, 5.4].forEach((m, i) => tone(660 * m, t, 2.2 - i * 0.5, v / (i + 1)));
      tone(660, t + 1.2, 2, v * 0.6);
      break;
    case "chime":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.16, 1.4, v * 0.8));
      break;
    case "digital":
      for (let r = 0; r < 3; r++) {
        tone(1200, t + r * 0.5, 0.12, v * 0.5, "square");
        tone(1200, t + r * 0.5 + 0.18, 0.12, v * 0.5, "square");
      }
      break;
    case "soft":
      tone(392, t, 2.5, v * 0.9);
      tone(587.33, t + 0.4, 2.5, v * 0.6);
      break;
  }
}

// ---------- ambient noise ----------
let ambientSrc: AudioBufferSourceNode | null = null;
let ambientGain: GainNode | null = null;
let ambientId: AmbientId = "none";

function noiseBuffer(kind: Exclude<AmbientId, "none">): AudioBuffer {
  const c = ac();
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === "white") d[i] = w * 0.5;
    else if (kind === "pink") {
      // Paul Kellet's refined pink noise filter
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    } else {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    }
  }
  return buf;
}

export function setAmbient(id: AmbientId, volume: number) {
  if (id === "none") {
    stopAmbient();
    return;
  }
  const c = ac();
  if (id !== ambientId || !ambientSrc) {
    stopAmbient();
    ambientGain = c.createGain();
    ambientGain.connect(c.destination);
    ambientSrc = c.createBufferSource();
    ambientSrc.buffer = noiseBuffer(id);
    ambientSrc.loop = true;
    ambientSrc.connect(ambientGain);
    ambientSrc.start();
    ambientId = id;
  }
  ambientGain!.gain.setTargetAtTime(volume * 0.6, c.currentTime, 0.1);
}

export function stopAmbient() {
  ambientSrc?.stop();
  ambientSrc?.disconnect();
  ambientGain?.disconnect();
  ambientSrc = null;
  ambientGain = null;
  ambientId = "none";
}
