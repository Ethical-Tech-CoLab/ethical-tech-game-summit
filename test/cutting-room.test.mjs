import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import M from '../editor/decisions.js';
import { binary } from '../tools/cut.mjs';

const source = { name: 'fixture.mp4', sha256: 'a'.repeat(64), width: 320, height: 180, duration: 3 };
const cut = (id, start, end) => ({ id, label: id, start, end, treatment: M.cleanFrame(), review: null });
const plan = (...clips) => ({ version: 1, fps: 25, audio: 'silent', source, clips });

test('only resolved cuts reach production; approval belongs to this source, trim and treatment', () => {
  const p = plan(cut('later', 2, 2.4), cut('earlier', 0, 0.4), cut('omit', 1, 1.4));
  p.clips[2] = M.decide(p, p.clips[2], 'rejected');
  assert.deepEqual(M.forOutput(p, 'proof').map(c => c.id), ['earlier', 'later']);
  assert.throws(() => M.forOutput(p, 'render'), /approve or reject/);
  for (const i of [0, 1]) p.clips[i] = M.decide(p, p.clips[i], 'approved');
  assert.deepEqual(M.forOutput(p, 'render').map(c => c.id), ['earlier', 'later']);
  for (const change of [q => { q.clips[0].start = 2.04; }, q => { q.clips[0].treatment.method = 'matte'; },
    q => { q.source.sha256 = 'b'.repeat(64); }]) {
    const q = structuredClone(p); change(q);
    assert.throws(() => M.forOutput(q, 'render'), /stale or invalid review/);
  }
  p.clips = p.clips.map(c => M.decide(p, c, 'rejected'));
  assert.throws(() => M.forOutput(p, 'render'), /No included cuts/);
});

test('batch approval signs only pending timings and treatments and never revives a rejection', () => {
  const p = plan(cut('kept', 0, 0.4), cut('room', 1, 1.4), cut('reframed', 2, 2.4));
  p.clips[0] = M.decide(p, p.clips[0], 'approved');
  p.clips[1] = M.decide(p, p.clips[1], 'rejected');
  p.clips[2].treatment.top = 24;
  const next = M.approvePending(p);
  assert.equal(p.clips[2].review, null);
  assert.deepEqual(next.clips.slice(0, 2), p.clips.slice(0, 2));
  assert.deepEqual(M.forOutput(next, 'render').map(c => c.id), ['kept', 'reframed']);
  assert.throws(() => M.approvePending(next), /No pending/);
  const stale = structuredClone(next);
  stale.clips[2].treatment.top = 22;
  assert.throws(() => M.approvePending(stale), /stale or invalid review/);
});

test('rejects unsafe geometry and out-of-source or overlapping intervals', () => {
  const c = cut('one', 0, 1);
  for (const bad of [{ start: 0.01 }, { end: 3.04 }, { start: 1 }, { treatment: { ...c.treatment, top: 180 } },
    { treatment: { ...c.treatment, cameraWidth: 40 } }]) assert.throws(() => M.validate(plan({ ...c, ...bad })));
  assert.throws(() => M.validate(plan(c, cut('two', 0.96, 2))), /overlap/);
  const tile = { ...c.treatment, cameraWidth: 50, cameraHeight: 40, right: 12, top: 8 };
  const b = M.badge(source, tile);
  assert.deepEqual([b.x, b.y, b.w, b.h], [270, 0, 38, 32]);
  assert.equal(M.badge(source, { ...tile, top: 40 }), null);
});

test('matching a legacy edit changes only visible, included covers and never promotes a rejection', () => {
  const p = plan(cut('room', 0, 0.4), cut('visible', 0.4, 1), cut('cropped', 1, 2), cut('untiled', 2, 3));
  for (const c of p.clips.slice(0, 3)) Object.assign(c.treatment, { cameraWidth: 50, cameraHeight: 40 });
  p.clips[2].treatment.top = 40;
  p.clips = p.clips.map(c => M.decide(p, c, c.id === 'room' ? 'rejected' : 'approved'));
  const next = M.matchPlates(p);
  assert.deepEqual(next.clips.map(c => [c.start, c.end, c.review?.decision ?? 'pending']),
    [[0, 0.4, 'rejected'], [0.4, 1, 'pending'], [1, 2, 'approved'], [2, 3, 'approved']]);
  assert.equal(next.clips[1].treatment.plate, 'match');
  assert.equal(M.forOutput(p, 'render').length, 3);
  assert.throws(() => M.forOutput(next, 'render'), /Production blocked/);
  next.clips[1].review = p.clips[1].review;
  assert.throws(() => M.validate(next), /stale or invalid review/);
});

test('source and cuts clocks agree at joins, empty gaps and the last single frame', () => {
  const p = plan(cut('last', 2, 2.04), cut('first', 0.2, 0.4), cut('omit', 1, 1.4));
  p.clips[2] = M.decide(p, p.clips[2], 'rejected');
  const seq = M.sequence(p.clips);
  assert.equal(seq.length, 6);
  const reconstructed = Array.from({ length: seq.length }, (_, i) => {
    const s = M.onCuts(seq, i), f = s.start + i - s.at;
    const inverse = M.onSource(seq, f); assert.equal(inverse.at + f - inverse.start, i);
    return f;
  });
  assert.deepEqual(reconstructed, [5, 6, 7, 8, 9, 50]);
  for (const f of [0, 10, 25, 51]) assert.equal(M.onSource(seq, f), undefined);
  assert.equal(M.onCuts(seq, 6), undefined); assert.equal(M.sequence([]).length, 0);
});

test('a different video goes from blank desk to approved, silent, pixel-checked movie', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cutting-room-test-'));
  const cli = fileURLToPath(new URL('../tools/cut.mjs', import.meta.url));
  const command = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  const file = join(dir, 'source with spaces.mp4'), html = join(dir, 'desk.html');
  const edits = join(dir, 'fixture.review.json'), out = join(dir, 'movie.mp4');
  const ff = binary('ffmpeg');
  try {
    // Yellow stands in for browser chrome, red for the private inset, pink for a rejected scene.
    const picture = "color=blue:s=320x180:r=25:d=3,drawbox=0:0:iw:ih:lime:fill:enable='gte(t,2)'," +
      "drawbox=0:0:iw:24:yellow:fill,drawbox=264:0:56:40:red:fill,drawbox=0:0:iw:ih:magenta:fill:enable='between(t,1,1.96)'";
    execFileSync(ff, ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', picture, '-f', 'lavfi', '-i', 'sine=duration=3',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-threads', '1', '-c:a', 'aac', file]);
    command('desk', file, html);
    const p = JSON.parse(readFileSync(html, 'utf8').match(/id="session" type="application\/json">([^<]+)</)[1]).plan;
    assert.deepEqual(p.clips, []);
    p.clips = [cut('crop', 2, 2.4), cut('matte', 0, 0.4), cut('room', 1, 1.4)];
    p.clips[0].treatment.top = 40;
    Object.assign(p.clips[1].treatment, { method: 'matte', top: 24, cameraWidth: 56, cameraHeight: 40 });
    writeFileSync(edits, JSON.stringify(p));
    const blocked = spawnSync(process.execPath, [cli, 'render', file, edits, out], { encoding: 'utf8' });
    assert.notEqual(blocked.status, 0); assert.match(blocked.stderr, /Production blocked/); assert.ok(!existsSync(out));
    p.clips = p.clips.map(c => M.decide(p, c, c.id === 'room' ? 'rejected' : 'approved'));
    writeFileSync(edits, JSON.stringify(p));
    command('render', file, edits, out);
    const receipt = JSON.parse(readFileSync(out + '.receipt.json', 'utf8'));
    assert.deepEqual(receipt.timeline.map(c => [c.id, c.outputIn, c.outputOut]), [['matte', 0, 0.4], ['crop', 0.4, 0.8]]);
    assert.equal(receipt.output.frames, 20); assert.equal(receipt.output.audio, 'none');
    const rgb = execFileSync(ff, ['-nostdin', '-v', 'error', '-i', out, '-vf', 'scale=320:180',
      '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { maxBuffer: 8 * 1024 * 1024 });
    assert.equal(rgb.length, 20 * 320 * 180 * 3);
    const at = (i, x, y, channel) => rgb[((i * 180 + y) * 320 + x) * 3 + channel];
    for (let i = 0; i < 10; i++) {
      assert.ok([0, 1, 2].every(k => at(i, 100, 12, k) < 10), 'banner must be opaque black');
      assert.ok(at(i, 100, 60, 2) > 200, 'game below banner must remain blue');
      let mark = 0;
      for (let y = 1; y < 39; y++) for (let x = 265; x < 319; x++) {
        const r = at(i, x, y, 0), g = at(i, x, y, 1), b = at(i, x, y, 2);
        assert.ok(!(r > 200 && g < 55 && b < 55), 'red camera underneath must never show');
        if (r > 100 && b > r && b > g + 15) mark++;
      }
      assert.ok(mark > 100, 'the purple CoLab mark, not just an empty mask, must be visible');
    }
    for (let i = 10; i < 20; i++) assert.ok(at(i, 100, 80, 1) > 200 && at(i, 100, 80, 0) < 30, 'only the later green take follows');
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), p.source.sha256);
    const overwrite = spawnSync(process.execPath, [cli, 'render', file, edits, out], { encoding: 'utf8' });
    assert.notEqual(overwrite.status, 0); assert.match(overwrite.stderr, /not overwrite/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the rendered plate follows light and dark surroundings under a portable, transparent wide logo', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cut-cover-test-'));
  const cli = fileURLToPath(new URL('../tools/cut.mjs', import.meta.url)), ff = binary('ffmpeg');
  const input = join(dir, 'colors.mp4'), logo = join(dir, 'stripe.png'), edits = join(dir, 'edit.json'), movie = join(dir, 'out.mp4');
  const digest = b => createHash('sha256').update(b).digest('hex');
  try {
    const bg = "color=c=0xe6e1d8:s=320x180:r=25:d=1,drawbox=0:0:iw:ih:0x233d57:fill:enable='gte(t,0.4)',drawbox=256:0:64:48:red:fill";
    execFileSync(ff, ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', bg, '-c:v', 'libx264', '-threads', '1', input]);
    execFileSync(ff, ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i',
      'color=black@0:s=64x16,format=rgba,drawbox=0:0:24:ih:lime:fill:replace=1', '-frames:v', '1', '-threads', '1', logo]);
    const bytes = readFileSync(logo), hash = digest(bytes), p = plan(cut('covered', 0, 0.8));
    p.version = 2; p.source = { ...source, name: 'colors.mp4', duration: 1, sha256: digest(readFileSync(input)) };
    p.logos = [{ name: 'Stripe', sha256: hash, png: bytes.toString('base64') }];
    Object.assign(p.clips[0].treatment, { cameraWidth: 64, cameraHeight: 48, logo: hash, plate: 'match' });
    p.clips[0] = M.decide(p, p.clips[0], 'approved'); writeFileSync(edits, JSON.stringify(p));
    execFileSync(process.execPath, [cli, 'render', input, edits, movie]);
    const receipt = JSON.parse(readFileSync(movie + '.receipt.json'));
    assert.equal(receipt.timeline[0].logoSha256, hash);
    const rgb = execFileSync(ff, ['-v', 'error', '-i', movie, '-vf', 'scale=320:180', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { maxBuffer: 8 * 1024 * 1024 });
    const at = (i, x, y) => [...rgb.subarray(((i * 180 + y) * 320 + x) * 3, ((i * 180 + y) * 320 + x) * 3 + 3)];
    for (let i = 0; i < 20; i++) {
      const neighbor = at(i, 245, 24);
      assert.equal(neighbor[0] > 170, i < 10, 'fixture changes from light to dark at frame 10');
      for (const [x, y] of [[265, 8], [295, 24], [315, 43]]) {
        assert.ok(at(i, x, y).every((v, k) => Math.abs(neighbor[k] - v) < 14), `frame ${i}: plate should match at ${x},${y}`);
      }
      const [r, g, b] = at(i, 265, 24);
      assert.ok(g > 180 && r < 65 && b < 65, 'wide logo remains centered and undistorted');
    }
    const changed = structuredClone(p); delete changed.clips[0].treatment.logo;
    assert.throws(() => M.validate(changed), /stale or invalid review/);
    p.logos[0].png = Buffer.from('not the selected image').toString('base64'); writeFileSync(edits, JSON.stringify(p));
    const bad = spawnSync(process.execPath, [cli, 'proof', input, edits, join(dir, 'bad.mp4')], { encoding: 'utf8' });
    assert.notEqual(bad.status, 0); assert.match(bad.stderr, /checksum mismatch/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
