import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import desk from '../editor/decisions.js';
import { encode, hashFile, probe, run, runCut } from './cut.mjs';
import { arrangement, music, writeScore } from './score.mjs';

const check = (ok, message) => { if (!ok) throw new Error(message); };
const { rate } = music;
const recipe = fileURLToPath(new URL('./score.mjs', import.meta.url));
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const title = 'reel.mp4', silent = 'picture-lock.mp4', stem = 'lantern-circuit.wav', decisions = 'approved.review.json';
const samplesIn = stream => Number(stream.duration_ts) * Number(stream.time_base.split('/')[0]) * rate / Number(stream.time_base.split('/')[1]);

export function measure(input) {
  const log = run('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', ...input, '-map', '0:a:0', '-vn',
    '-af', 'loudnorm=I=-16.5:TP=-2:LRA=11:print_format=json', '-f', 'null', '-'], true);
  const block = log.match(/\{[^{}]*"input_i"[^{}]*\}/);
  check(block, 'FFmpeg returned no audio measurement.');
  const data = JSON.parse(block[0]);
  const lufs = Number(data.input_i), truePeakDbtp = Number(data.input_tp);
  check(Number.isFinite(lufs) && Number.isFinite(truePeakDbtp), 'Cannot master silent or unmeasurable audio.');
  return { lufs, truePeakDbtp };
}

function decodedPicture(file) {
  const result = run('ffmpeg', ['-nostdin', '-v', 'error', '-xerror', '-threads', '3', '-i', file, '-map', '0:v:0',
    '-an', '-fps_mode', 'passthrough', '-c:v', 'rawvideo', '-pix_fmt', 'yuv420p', '-threads:v', '2', '-f', 'hash', '-hash', 'sha256', 'pipe:1']);
  const match = /^SHA256=([a-f0-9]{64})$/.exec(result.trim());
  check(match, 'Cannot fingerprint decoded video frames.');
  return match[1];
}

function checkWav(file, samples) {
  const { streams } = probe(file), [s] = streams;
  check(streams.length === 1 && s.codec_name === 'pcm_s24le' && Number(s.sample_rate) === rate && s.channels === 2 &&
    samplesIn(s) === samples, `Wrong PCM format or sample count: ${basename(file)}`);
}

function sampleWindows(cues, samples) {
  const size = Math.min(12 * rate, Math.floor(samples / 3));
  return [
    ['footsteps', 'Market footsteps'], ['pressure', 'Pressure gates'], ['lift', 'Signal lift']
  ].map(([id, label], i) => {
    const lo = Math.floor(samples * i / 3), hi = Math.floor(samples * (i + 1) / 3) - size;
    const cue = cues.find(c => c.id === id);
    const startSample = Math.max(lo, Math.min(hi, cue?.sample ?? lo));
    return { file: `sample-0${i + 1}-${id}.wav`, label: cue ? label : ['Opening','Middle','Closing'][i],
      startSample, samples: size, startSeconds: startSample / rate, seconds: size / rate };
  });
}

function screening(receipt) {
  const { samples, output, mix } = receipt;
  const links = samples.map(s => `<section><h3>${s.label}</h3><p>${s.startSeconds.toFixed(2)} s into the film &middot; ${s.seconds.toFixed(1)} s excerpt</p>
    <audio controls preload="none" aria-label="${s.label}" src="${s.file}"></audio> <a href="${s.file}" download>Download WAV</a></section>`).join('\n');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; media-src 'self' file:; base-uri 'none'">
<title>Cutting Room | Master screening</title><style>
:root{color-scheme:dark}body{max-width:64rem;margin:auto;padding:1.5rem;background:#120c1a;color:#f3eefb;font:1rem/1.5 system-ui,sans-serif}
h1,h2,h3,p{margin:.5rem 0}a{color:#c8f04b}header{border-top:4px solid #c8f04b;padding-top:.7rem}video{display:block;width:100%;background:#000}
audio{max-width:100%;vertical-align:middle}section{padding:1rem;background:#201630;margin:.6rem 0}small{font-family:monospace}
</style><header><small>ETHICAL TECH COLAB | CUTTING ROOM v${version}</small><h1>Master screening</h1></header>
<p>${output.seconds} seconds &middot; ${output.frames} frames &middot; approved picture + original score. Local review, not publication clearance.</p>
<video controls playsinline preload="metadata" aria-label="Scored master" src="${title}"></video>
<p><a href="${title}" download>Scored MP4</a> &middot; <a href="${silent}" download>Silent picture lock</a> &middot; <a href="${stem}" download>Full music WAV</a></p>
<h2>${music.title}</h2><p>A half-time backbeat under a 140 BPM grid. A soft, evenly pulsed low E keeps the walkers moving; the wobbling bass answers a plucked tune rather than covering the game. The arrangement opens up before the final return. No classroom sound, vocals or borrowed samples.</p>
<p>Listen across the three sections before judging the bass level. These are excerpts of the delivered music, not different tracks.</p>${links}
<p>Measured on the encoded master: ${mix.lufs} LUFS integrated, ${mix.truePeakDbtp} dBTP.</p>
<p><a href="review.html">Reopen the approved cut desk</a> (requires local source) &middot; <a href="${title}.receipt.json">Master receipt</a></p></html>`;
}

export async function master([video, review, folder, ...extra]) {
  check(video && review && folder && !extra.length, 'Usage: npm run master -- ORIGINAL_VIDEO APPROVED_DECISIONS.json NEW_FOLDER');
  const dest = resolve(folder), parent = dirname(dest), input = resolve(video);
  check(!existsSync(dest), `Will not overwrite an existing destination: ${dest}`);
  mkdirSync(parent, { recursive: true });
  const tmp = mkdtempSync(join(parent, '.cut-master-')), at = name => join(tmp, name);
  try {
    copyFileSync(review, at(decisions));
    const plan = JSON.parse(readFileSync(at(decisions), 'utf8').replace(/^\uFEFF/, ''));
    const frames = desk.sequence(desk.forOutput(plan, 'render')).length, samples = frames * rate / desk.fps;
    arrangement(samples); // Fail on unsupported lengths before encoding the picture.
    await runCut(['render', input, at(decisions), at(silent)]);
    const lock = JSON.parse(readFileSync(at(`${silent}.receipt.json`), 'utf8'));
    check(lock.mode === 'render' && lock.output.frames === frames && lock.output.audio === 'none', 'Expected the approved silent picture lock.');
    await runCut(['desk', input, at('review.html'), at(decisions)]);

    console.log(`Composing ${music.title} for ${frames} frames ...`);
    const raw = at('synthesis.f32'), rawInput = ['-f', 'f32le', '-ar', String(rate), '-ac', '2', '-i', raw];
    const cues = writeScore(raw, samples);
    check(statSync(raw).size === samples * 8, 'Incomplete stereo synthesis.');
    const before = measure(rawInput);
    const gainDb = Number((-16.5 - before.lufs).toFixed(2));
    encode([...rawInput, '-af', `volume=${gainDb}dB,alimiter=limit=0.78:attack=4:release=90:level=0:latency=1`,
      '-ar', String(rate), '-c:a', 'pcm_s24le', '-rf64', 'auto', at(stem)]);
    checkWav(at(stem), samples);
    unlinkSync(raw);

    encode(['-i', at(silent), '-i', at(stem), '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '-1', '-map_chapters', '-1',
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', String(rate), '-ac', '2', '-metadata:s:a:0', `title=${music.title}`,
      '-movflags', '+faststart', at(title)]);
    const info = probe(at(title), true), [v, a] = info.streams;
    check(info.streams.length === 2 && v.codec_name === 'h264' && v.pix_fmt === 'yuv420p' &&
      v.width === lock.output.width && v.height === lock.output.height && v.avg_frame_rate === `${desk.fps}/1` &&
      Number(v.nb_read_frames) === frames && Number(v.start_time) === 0 && Math.abs(Number(v.duration) - frames / desk.fps) < 0.001 &&
      a?.codec_name === 'aac' && a.channels === 2 && Number(a.sample_rate) === rate && Number(a.start_time) === 0 &&
      Math.abs(samplesIn(a) - samples) <= 1 && Math.abs(Number(info.format.duration) - frames / desk.fps) < 0.001,
      'Master picture or audio presentation timing differs from the approved edit.');
    const pictureHash = decodedPicture(at(silent));
    check(decodedPicture(at(title)) === pictureHash, 'Decoded master picture differs from picture lock.');
    const mix = measure(['-i', at(title)]);
    check(mix.lufs >= -18 && mix.lufs <= -14 && mix.truePeakDbtp <= -1,
      `Encoded mix outside mastering limits: ${mix.lufs} LUFS / ${mix.truePeakDbtp} dBTP.`);

    const excerpts = sampleWindows(cues, samples);
    for (const s of excerpts) {
      encode(['-i', at(stem), '-map', '0:a:0', '-af', `atrim=start_sample=${s.startSample}:end_sample=${s.startSample + s.samples},asetpts=PTS-STARTPTS`,
        '-c:a', 'pcm_s24le', at(s.file)]);
      checkWav(at(s.file), s.samples);
      s.sha256 = await hashFile(at(s.file));
    }
    const receipt = {
      mode: 'scored-master', toolVersion: version,
      approvals: { file: decisions, sha256: await hashFile(at(decisions)), sourceSha256: lock.source.sha256,
        planSha256: lock.planSha256, picture: 'approved', music: 'for audition', publication: 'not granted by this build' },
      pictureLock: { file: silent, sha256: lock.output.sha256, receipt: `${silent}.receipt.json`, decodedSha256: pictureHash },
      output: { file: title, width: v.width, height: v.height, fps: desk.fps, frames, seconds: frames / desk.fps,
        audio: 'stereo AAC, original music only', sha256: await hashFile(at(title)) },
      score: { ...music, file: stem, samplesPerChannel: samples, sha256: await hashFile(at(stem)),
        generatorSha256: await hashFile(recipe),
        origin: 'Original synthesized instruments and seeded percussion; no recordings or third-party loops.',
        cues: cues.map(c => ({ ...c, seconds: c.sample / rate })) },
      mix: { ...mix, gainDb, measuredOn: title }, samples: excerpts
    };
    writeFileSync(at(`${title}.receipt.json`), JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' });
    writeFileSync(at('screening.html'), screening(receipt), { flag: 'wx' });
    check(!existsSync(dest), `Destination appeared during build: ${dest}`);
    renameSync(tmp, dest);
    console.log(`Verified ${receipt.output.seconds} s, ${frames} unchanged pictures, ${mix.lufs} LUFS / ${mix.truePeakDbtp} dBTP.\n${join(dest, title)}\n${join(dest, 'screening.html')}`);
    return receipt;
  } finally { if (existsSync(tmp)) rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  master(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
