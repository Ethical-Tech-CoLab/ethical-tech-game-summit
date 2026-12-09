import { closeSync, openSync, writeSync } from 'node:fs';

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const bpm = 140, rate = 48000, beat = 60 / bpm, bar = 4 * beat, tau = 2 * Math.PI;
export const music = { id: 'lantern-circuit-v1', title: 'Lantern Circuit', bpm, rate, pulseHz: 2 / beat, carrierHz: hz(28) };
const sin = Math.sin, exp = Math.exp, clamp = x => Math.max(0, Math.min(1, x));
const parts = [
  ['lanterns', 'Lanterns', 0], ['footsteps', 'Market footsteps', 0.06],
  ['switches', 'Switchyard', 0.25], ['pressure', 'Pressure gates', 0.50],
  ['air', 'Open air', 0.67], ['lift', 'Signal lift', 0.78], ['home', 'Home signal', 0.93]
];
const chords = [
  { bass: 28, notes: [52, 55, 59, 66] }, { bass: 26, notes: [50, 54, 57, 59] },
  { bass: 33, notes: [52, 55, 57, 61] }, { bass: 35, notes: [50, 54, 59, 64] }
];
const phrases = [
  [[0, 0], [1.5, 2], [2.75, 1]], [[0.75, 1], [1.75, 3], [3.25, 2]],
  [[0, 0], [1.25, 1], [2.5, 3]], [[0.5, 2], [2, 1], [3.5, 0]]
];

export function arrangement(samples) {
  if (!Number.isSafeInteger(samples) || samples < 4 * rate) throw new Error('The scored master needs at least four seconds. Use render for a shorter silent cut.');
  const bars = Math.ceil(samples / (rate * bar)), cues = [];
  for (const [id, label, share] of parts) {
    const first = Math.round(bars * share);
    if (first < bars && (!cues.length || first > cues.at(-1).bar)) {
      cues.push({ id, label, bar: first, sample: Math.round(first * bar * rate) });
    }
  }
  return cues;
}

// Write one bar at a time; delayed notes ring into the next bar, never back to its start.
export function writeScore(file, samples, cues = arrangement(samples)) {
  const bars = Math.ceil(samples / (bar * rate)), tail = rate * 2;
  const fd = openSync(file, 'wx');
  let carryL = new Float32Array(tail), carryR = new Float32Array(tail), seed = 0x52495652;
  const noise = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 2147483648 - 1; };
  try {
    for (let m = 0; m < bars; m++) {
      const start = Math.round(m * bar * rate), end = Math.min(samples, Math.round((m + 1) * bar * rate));
      const count = end - start, l = new Float32Array(count + tail), r = new Float32Array(count + tail);
      l.set(carryL); r.set(carryR);
      const cue = cues.findLast(c => c.bar <= m), section = cue.id, intro = section === 'lanterns', space = section === 'air';
      const heavy = section === 'pressure' || section === 'lift', lift = section === 'lift', home = section === 'home';
      const ending = m >= bars - 2, color = cue.color ?? 0, shift = cue.transpose ?? 0, phrase = (m + color) % 4;
      const harmony = ending ? chords[0] : chords[(Math.floor(m / 2) + (space ? 2 : 0) + color) % 4];

      function voice(atBeat, seconds, gain, pan, wave) {
        const from = Math.round(atBeat * beat * rate), n = Math.min(Math.ceil(seconds * rate), l.length - from);
        const gl = gain * Math.sqrt((1 - pan) / 2), gr = gain * Math.sqrt((1 + pan) / 2);
        for (let j = 0; j < n; j++) {
          const v = wave(j / rate); l[from + j] += gl * v; r[from + j] += gr * v;
        }
      }
      function kick(at, gain) {
        voice(at, 0.36, gain, 0, t => Math.min(1, t * 850) *
          (sin(tau * (46 * t + 3.8 * (1 - exp(-t * 29)))) * exp(-t * 13) + 0.12 * noise() * exp(-t * 180)));
      }
      function snare(at, gain) {
        let fast = 0, slow = 0;
        voice(at, 0.30, gain, 0.04, t => {
          fast += 0.53 * (noise() - fast); slow += 0.09 * (fast - slow);
          const clap = exp(-t * 19) + (t > 0.016 ? 0.45 * exp(-(t - 0.016) * 32) : 0);
          return Math.min(1, t * 780) * (1.5 * (fast - slow) * clap + 0.36 * sin(tau * (177 * t + 0.45 * (1 - exp(-t * 45)))) * exp(-t * 32));
        });
      }
      function hat(at, open, gain, pan) {
        let prev = 0;
        voice(at, open ? 0.22 : 0.075, gain, pan, t => {
          const v = noise(), high = v - prev; prev = v;
          return Math.min(1, t * 950) * exp(-t * (open ? 24 : 76)) * (0.53 * high + 0.22 * sin(tau * 6701 * t));
        });
      }
      function wobble(at, length, note, speed) {
        const f = hz(note), seconds = length * beat;
        voice(at, seconds, heavy ? 0.33 : 0.23, 0, t => {
          const a = tau * f * t, sweep = (1 - Math.cos(tau * speed * t / beat)) / 2;
          const mid = sin(2 * a + (0.18 + (heavy ? 2.4 : 1.1) * sweep) * sin(2 * a));
          return clamp(t / 0.019) * clamp((seconds - t) / 0.045) *
            (0.56 * sin(a) + 0.47 * mid + sweep * 0.15 * sin(5 * a));
        });
      }
      function mallet(at, note, gain, pan) {
        const f = hz(note);
        const ring = t => Math.min(1, t / 0.007) * exp(-t * 5.8) *
          (sin(tau * f * t + 0.58 * exp(-t * 9) * sin(tau * 2.01 * f * t)) + 0.18 * exp(-t * 7) * sin(tau * 3 * f * t));
        voice(at, 1.05, gain, pan, ring);
        voice(at + 0.75, 0.7, gain * 0.20, -pan, ring);
      }

      for (const [i, note] of harmony.notes.entries()) {
        const f = hz(note + shift), seconds = bar + 0.18;
        voice(0, seconds, space ? 0.077 : intro || home ? 0.060 : 0.041, [-0.48, 0.30, -0.22, 0.52][i], t => {
          const e = clamp(t / 0.18) * clamp((seconds - t) / 0.26);
          return e * (0.61 * sin(tau * f * t) + 0.39 * sin(tau * (f * 1.0021) * t + 0.6));
        });
      }
      if (!ending && !space && (!intro || m >= 2)) {
        kick(0, 0.70);
        const extra = heavy ? [[1.5, 3.25], [0.75, 3.5], [1.75, 3], [1.5, 3.75]][phrase] :
          m % 2 ? [3.25] : [1.5];
        for (const at of extra) kick(at, heavy ? 0.55 : 0.43);
        snare(2, heavy ? 0.65 : 0.46);
        if (m % 4 === 3) snare(3.75, 0.14);
        if (heavy && m % 8 === 7) snare(3.5, 0.25);
        for (let h = 0; h < 8; h++) {
          if ((intro || home) && h % 2 === 0) continue;
          hat(h / 2 + (h % 2 ? 0.032 : 0), h === 7 && m % 2 === 0, h % 2 ? 0.093 : 0.054, h % 2 ? 0.38 : -0.30);
          if (heavy && h % 4 === 3 && m % 2) hat(h / 2 + 0.25, false, 0.049, -0.42);
        }
        if (!intro && !home) {
          const riff = heavy ? [[0, 0.85, 0], [1.25, 0.52, 0], [2.5, 0.64, phrase % 2 ? 7 : 12], [3.25, 0.55, 0]] :
            [[0, 1.3, 0], [2.5, 0.9, phrase % 2 ? 7 : 0]];
          for (const [at, len, step] of riff) wobble(at, len, harmony.bass + step + shift, [1, 2, 1.5, 3][phrase]);
        }
      } else if (space && m % 2 === 0) {
        kick(0, 0.34); hat(2.5, true, 0.064, 0.45);
      }
      const melody = ending ? (m === bars - 2 ? [[0, 2], [2, 1]] : [[0, 0]]) :
        intro || space || home ? phrases[phrase].slice(0, 2) : phrases[phrase];
      for (const [j, [at, degree]] of melody.entries()) {
        mallet(at, harmony.notes[degree] + shift + (lift || space ? 24 : 12), lift ? 0.15 : 0.13, j % 2 ? 0.35 : -0.28);
      }
      if (lift && m % 2) mallet(3, harmony.notes[1] + shift + 12, 0.085, -0.40);

      const pcm = Buffer.allocUnsafe(count * 8);
      for (let j = 0; j < count; j++) {
        const t = (start + j) / rate, phase = (t / (beat / 2)) % 1;
        const gate = phase < 0.64 ? sin(Math.PI * phase / 0.64) ** 2 : 0;
        const a = tau * music.carrierHz * t, pulse = 0.135 * gate * (sin(a) + 0.22 * sin(2 * a));
        const fade = clamp(t / 0.18) * clamp((samples - 1 - start - j) / (rate * 0.85));
        pcm.writeFloatLE((l[j] + pulse) * fade, 8 * j);
        pcm.writeFloatLE((r[j] + pulse) * fade, 8 * j + 4);
      }
      for (let n = 0; n < pcm.length;) n += writeSync(fd, pcm, n, pcm.length - n);
      carryL = l.slice(count); carryR = r.slice(count);
    }
  } finally { closeSync(fd); }
  return cues;
}
