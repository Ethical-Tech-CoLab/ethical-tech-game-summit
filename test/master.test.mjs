import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import desk from '../editor/decisions.js';
import { binary } from '../tools/cut.mjs';
import { master } from '../tools/master.mjs';
import { music, writeScore } from '../tools/score.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const scratch = t => {
  const dir = mkdtempSync(join(tmpdir(), 'cutting-room-master-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('score has an audible regular sub pulse, contrasting sections and a reproducible ending', t => {
  const dir = scratch(t), n = music.rate * 24;
  const sound = join(dir, 'a.f32'), repeat = join(dir, 'b.f32'), cues = writeScore(sound, n);
  const bytes = readFileSync(sound), pcm = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  assert.equal(pcm.length, n * 2);
  let low = 0, smoother = 0, on = 0, off = 0, nOn = 0, nOff = 0;
  for (let i = 0; i < music.rate * 1.65; i++) {
    const time = i / music.rate, phase = time * music.pulseHz % 1;
    low += 0.011 * ((pcm[2 * i] + pcm[2 * i + 1]) / 2 - low);
    smoother += 0.011 * (low - smoother);
    if (time < 0.22) continue;
    if (phase > 0.23 && phase < 0.48) { on += smoother ** 2; nOn++; }
    if (phase > 0.75 && phase < 0.95) { off += smoother ** 2; nOff++; }
  }
  assert.ok(on / nOn > 6 * off / nOff, 'bass should repeatedly sound and release, not drone');
  const highEnergy = start => {
    let e = 0;
    for (let i = start + 1; i < start + music.rate; i++) e += (pcm[i * 2] - pcm[(i - 1) * 2]) ** 2;
    return e;
  };
  assert.ok(highEnergy(cues.find(c => c.id === 'pressure').sample) > 2 * highEnergy(0), 'the drop should add percussion to the opening texture');
  assert.ok(Math.abs(pcm.at(-1)) < 0.00001 && Math.abs(pcm.at(-2)) < 0.00001);
  writeScore(repeat, n);
  assert.equal(digest(readFileSync(repeat)), digest(bytes));
});

test('only approved picture becomes a scored package; WAV auditions are exact slices and AAC contains that music', async t => {
  const dir = scratch(t), ff = binary('ffmpeg'), video = join(dir, 'original.mp4'), edit = join(dir, 'decisions.json');
  const out = join(dir, 'screening kit'), file = name => join(out, name);
  execFileSync(ff, ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=25:d=12',
    '-f', 'lavfi', '-i', 'sine=frequency=9500:duration=12', '-c:v', 'libx264', '-threads', '1', '-c:a', 'aac', video]);
  const p = { version: 2, audio: 'silent', fps: 25, source: { name: 'original.mp4', sha256: digest(readFileSync(video)),
    width: 320, height: 180, duration: 12 }, clips: [] };
  for (const [id, start, end, decision] of [['one', 0.2, 3.8, 'pending'], ['room', 4, 5, 'rejected'], ['two', 6.08, 10.72, 'approved']]) {
    p.clips.push(desk.decide(p, { id, label: id, start, end, treatment: desk.cleanFrame(), review: null }, decision));
  }
  const save = () => writeFileSync(edit, '\uFEFF' + JSON.stringify(p, null, 2).replaceAll('\n', '\r\n'));
  save();
  await assert.rejects(master([video, edit, out]), /Production blocked/);
  assert.ok(!existsSync(out));
  p.clips[0] = desk.decide(p, p.clips[0], 'approved');
  p.clips[0].treatment.left = 2; save();
  await assert.rejects(master([video, edit, out]), /stale or invalid review/);
  p.clips[0].treatment.left = 0; save();
  const r = await master([video, edit, out]);
  assert.deepEqual(readFileSync(file(r.approvals.file)), readFileSync(edit), 'preserve the actual supplied bytes');
  assert.deepEqual(JSON.parse(readFileSync(file(r.pictureLock.receipt))).timeline.map(c => c.id), ['one', 'two']);
  assert.equal(r.output.frames, 206); assert.equal(r.output.seconds, 8.24);
  assert.equal(r.output.sha256, digest(readFileSync(file(r.output.file))));
  const pcm = (name, args) => execFileSync(ff, ['-nostdin', '-v', 'error', '-i', file(name), '-map', '0:a:0', ...args, 'pipe:1'], { maxBuffer: 8 * 1024 * 1024 });
  const original = pcm(r.score.file, ['-c:a', 'copy', '-f', 's24le']);
  assert.equal(original.length, 206 * 1920 * 6);
  assert.equal(r.samples.length, 3);
  for (const [i, s] of r.samples.entries()) {
    if (i) assert.ok(s.startSample >= r.samples[i - 1].startSample + r.samples[i - 1].samples);
    assert.deepEqual(pcm(s.file, ['-c:a', 'copy', '-f', 's24le']), original.subarray(s.startSample * 6, (s.startSample + s.samples) * 6));
  }
  const decoded = pcm(r.output.file, ['-f', 's16le']);
  let energy = 0, error = 0;
  for (let i = 0; i < r.score.samplesPerChannel; i += 17) {
    const stem = original.readIntLE(i * 6, 3) / 256, audio = decoded.readInt16LE(i * 4);
    energy += stem ** 2; error += (audio - stem) ** 2;
  }
  assert.ok(energy > 0 && error / energy < 0.03, 'AAC should follow the score at the same sample, not the source audio');
  assert.ok(r.mix.lufs >= -18 && r.mix.lufs <= -14 && r.mix.truePeakDbtp <= -1);
  await assert.rejects(master([video, edit, out]), /not overwrite/);
  assert.ok(!readdirSync(dir).some(n => n.startsWith('.cut-master-')));
});
