import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { constants, copyFileSync, createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import desk from '../editor/decisions.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const logoFile = join(root, 'assets', 'etc-logo.png');
const width = 1920, height = 1080;
const digest = data => createHash('sha256').update(data).digest('hex');
const readPlan = file => desk.validate(JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
const json = obj => JSON.stringify(obj, null, 2) + '\n';

export function binary(name) {
  if (process.env[name.toUpperCase()]) return process.env[name.toUpperCase()];
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const winget = join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet');
    const exe = `${name}.exe`;
    const dirs = [...(process.env.PATH || '').split(';').filter(Boolean), join(winget, 'Links')];
    const pkg = join(winget, 'Packages', 'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe');
    if (existsSync(pkg)) {
      for (const dir of readdirSync(pkg, { withFileTypes: true })) {
        if (dir.isDirectory()) dirs.push(join(pkg, dir.name, 'bin'));
      }
    }
    for (const dir of dirs) { const file = join(dir, exe); if (existsSync(file)) return file; }
  }
  return name;
}

export function run(name, args, diagnostics = false) {
  const r = spawnSync(binary(name), args, { encoding: 'utf8', windowsHide: true });
  if (r.error?.code === 'ENOENT') throw new Error(`Cannot find ${name}. Put it on PATH or set ${name.toUpperCase()} to its executable.`);
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${name} failed: ${r.stderr.trim() || r.signal || r.status}`);
  return diagnostics ? r.stderr : r.stdout;
}

export const encode = args => run('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-xerror', '-n', ...args]);
export const probe = (file, count = false) => JSON.parse(run('ffprobe', ['-v', 'error', ...(count ? ['-threads', '2', '-count_frames'] : []),
  '-show_format', '-show_streams', '-of', 'json', file]));

export async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function identify(file) {
  const data = probe(file);
  const v = data.streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  if (!v) throw new Error('The input has no video stream.');
  if (![undefined, 'N/A', '1:1', '0:1'].includes(v.sample_aspect_ratio) ||
      v.side_data_list?.some(d => d.rotation) || Number(v.tags?.rotate || 0)) {
    throw new Error('This desk needs square pixels and no display rotation; normalize a separate copy first.');
  }
  const duration = Number(v.duration === undefined || v.duration === 'N/A' ? data.format.duration : v.duration);
  if (!Number.isFinite(duration) || duration < 1 / desk.fps) throw new Error('Cannot determine a usable video duration.');
  return { name: basename(file), sha256: await hashFile(file), width: v.width, height: v.height, duration };
}

function checkSource(plan, source) {
  if (['sha256', 'width', 'height', 'duration'].some(k => plan.source[k] !== source[k])) {
    throw new Error('Source mismatch: the cut list does not describe this exact recording.');
  }
}

function graph(source, clip, image, feature = false) {
  const t = clip.treatment, g = desk.geometry(source, t), b = desk.badge(source, t, image);
  let chain = `[0:V:0]fps=${desk.fps},crop=${g.w}:${g.h}:${g.x}:${g.y}:exact=1,setsar=1`;
  if (t.method === 'matte' && t.top) chain += `,drawbox=0:0:iw:${t.top}:black:t=fill`;
  if (b) {
    const sample = t.plate === 'match' && desk.swatch(g, b, t);
    const tileOnly = feature && sample && !sample.black && [b.x, b.y, b.w, b.h].every(n => n % 2 === 0);
    if (sample && !sample.black) {
      chain += `,split[base][sample];[sample]crop=${sample.w}:${sample.h}:${sample.x}:${sample.y}:exact=1,` +
        `scale=1:1:flags=area,scale=${b.w}:${b.h}:flags=neighbor,setsar=1[paint];`;
      // The visible tile is even-aligned in the feature edit. Composite the whole opaque
      // patch in 4:2:0 rather than upconverting every pixel of a two-hour recording.
      if (tileOnly) {
        chain += `[1:v]scale=${b.logoW}:${b.logoH}:flags=lanczos,format=rgba[logo];` +
          `[paint][logo]overlay=${b.logoX - b.x}:${b.logoY - b.y}:eof_action=repeat[covered];` +
          `[base][covered]overlay=${b.x}:${b.y}:format=yuv420`;
      } else {
        chain += `[base]drawbox=${b.x}:${b.y}:${b.w}:${b.h}:black:t=fill[view];[view][paint]overlay=${b.x}:${b.y}:format=yuv444[plate];`;
      }
    } else {
      chain += `,drawbox=${b.x}:${b.y}:${b.w}:${b.h}:${sample ? 'black' : t.plate ?? desk.plateColor}:t=fill[plate];`;
    }
    if (!tileOnly) {
      chain += `[1:v]scale=${b.logoW}:${b.logoH}:flags=lanczos,format=rgba[logo];` +
        `[plate][logo]overlay=${b.logoX}:${b.logoY}:eof_action=repeat`;
    }
  }
  return { addLogo: Boolean(b), filter: chain + `,scale=${width}:${height}:force_original_aspect_ratio=decrease:` +
    `force_divisible_by=2,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[out]` };
}

function relativeMediaURL(page, source) {
  const path = relative(dirname(page), source);
  return isAbsolute(path) ? pathToFileURL(source).href : path.split(sep).map(encodeURIComponent).join('/');
}

function makeDesk(source, file, plan, logo) {
  const asset = name => readFileSync(join(root, 'editor', name), 'utf8');
  const boot = JSON.stringify({ plan, media: relativeMediaURL(file, source), logo: 'data:image/png;base64,' + logo.toString('base64') })
    .replace(/</g, '\\u003c');
  const html = asset('desk.html').replace('<!-- APPLICATION -->', () =>
    `<script id="session" type="application/json">${boot}</script>\n` +
    `<script>${['decisions.js', 'timeline.js', 'compare.js', 'desk.js'].map(asset).join('\n')}</script>`);
  writeFileSync(file, html, { flag: 'wx' });
  console.log(`Open this offline desk in a browser:\n${file}`);
}

async function render(mode, input, plan, output, images, feature) {
  const clips = desk.forOutput(plan, mode);
  const receipt = output + '.receipt.json';
  if (existsSync(receipt)) throw new Error(`Receipt already exists: ${receipt}`);
  const tmp = mkdtempSync(join(dirname(output), '.cut-'));
  try {
    const timeline = [], parts = [];
    for (const [hash, image] of images) {
      image.file = hash === desk.logoHash ? logoFile : join(tmp, `${hash}.png`);
      if (hash !== desk.logoHash) writeFileSync(image.file, image.bytes, { flag: 'wx' });
    }
    let frames = 0;
    for (const [i, clip] of clips.entries()) {
      const hash = clip.treatment.logo ?? desk.logoHash, image = images.get(hash);
      const { addLogo, filter } = graph(plan.source, clip, image, feature);
      const count = desk.frame(clip.end) - desk.frame(clip.start);
      const name = `part-${i}.mp4`, path = join(tmp, name);
      console.log(`${i + 1}/${clips.length}  ${clip.label}  [${clip.start}, ${clip.end})`);
      encode(['-ss', String(clip.start), '-threads', '3', '-i', input, ...(addLogo ? ['-i', image.file] : []),
        '-filter_complex_threads', '2', '-filter_complex', filter, '-map', '[out]', '-frames:v', String(count),
        '-an', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1', '-c:v', 'libx264', '-preset', feature ? 'ultrafast' : 'veryfast',
        '-crf', '18', '-threads', '3', '-pix_fmt', 'yuv420p', '-video_track_timescale', '25000', path]);
      if (Number(probe(path).streams[0].nb_frames) !== count) throw new Error(`${clip.id}: source ended before the out point.`);
      parts.push(`file '${name}'`);
      timeline.push({ id: clip.id, label: clip.label, sourceIn: clip.start, sourceOut: clip.end,
        outputIn: frames / desk.fps, outputOut: (frames + count) / desk.fps,
        treatment: clip.treatment, logoSha256: addLogo ? hash : null, decision: clip.review?.decision ?? 'pending' });
      frames += count;
    }
    const list = join(tmp, 'parts.txt'), movie = join(tmp, 'verified.mp4');
    writeFileSync(list, parts.join('\n') + '\n');
    encode(['-f', 'concat', '-safe', '1', '-i', list, '-map', '0:v:0', '-c', 'copy', '-an',
      '-map_metadata', '-1', '-map_chapters', '-1', '-movflags', '+faststart', movie]);
    const qc = probe(movie, true), [v] = qc.streams;
    if (qc.streams.length !== 1 || v.codec_name !== 'h264' || v.pix_fmt !== 'yuv420p' ||
        v.width !== width || v.height !== height || v.avg_frame_rate !== `${desk.fps}/1` ||
        Number(v.nb_read_frames) !== frames || Math.abs(Number(qc.format.duration) - frames / desk.fps) > 0.001) {
      throw new Error('Decoded picture, timing, or silence does not match the cut list; no output delivered.');
    }
    const used = [...new Set(timeline.map(c => c.logoSha256).filter(Boolean))];
    const result = { mode, source: plan.source, planSha256: digest(JSON.stringify(plan)),
      logoSha256: used.length === 1 ? used[0] : null, coverImages: used.map(sha256 => ({ sha256, name: images.get(sha256).name })),
      output: { name: basename(output), width, height, fps: desk.fps, frames, seconds: frames / desk.fps,
        audio: 'none', sha256: await hashFile(movie) }, timeline };
    copyFileSync(movie, output, constants.COPYFILE_EXCL);
    writeFileSync(receipt, json(result), { flag: 'wx' });
    console.log(`Verified ${frames} frames / ${frames / desk.fps} seconds, silent.\n${output}\n${receipt}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

export async function runCut(args, { feature = false } = {}) {
  const [mode, video, a, b] = args;
  if (!['desk', 'proof', 'render', 'match'].includes(mode) || !video || !a || args.length > 4 || (mode !== 'desk' && !b)) {
    throw new Error('Usage:\n  node tools/cut.mjs desk VIDEO NEW.html [EDITS.json]\n  node tools/cut.mjs proof|render VIDEO EDITS.json NEW.mp4\n  node tools/cut.mjs match VIDEO EDITS.json NEW.review.json');
  }
  const input = resolve(video), output = resolve(mode === 'desk' ? a : b), planFile = mode === 'desk' ? b : a;
  if (extname(output).toLowerCase() !== (mode === 'desk' ? '.html' : mode === 'match' ? '.json' : '.mp4')) throw new Error('Incorrect output extension.');
  if (existsSync(output)) throw new Error(`Will not overwrite an existing file: ${output}`);
  const plan = planFile ? readPlan(planFile) : null;
  if (mode === 'proof' || mode === 'render') desk.forOutput(plan, mode);
  const logo = readFileSync(logoFile);
  if (digest(logo) !== desk.logoHash) throw new Error('The CoLab logo differs from the reviewed asset.');
  const images = new Map([[desk.logoHash, { ...desk.logoSize(logo), name: 'Ethical Tech CoLab' }]]);
  for (const im of plan?.logos ?? []) {
    const bytes = Buffer.from(im.png, 'base64');
    if (digest(bytes) !== im.sha256) throw new Error(`Cover image checksum mismatch: ${im.name}`);
    images.set(im.sha256, { ...desk.logoSize(bytes), name: im.name, bytes });
  }
  const source = await identify(input);
  if (plan) checkSource(plan, source);
  mkdirSync(dirname(output), { recursive: true });
  if (mode === 'desk') makeDesk(input, output, plan || desk.validate({ version: 2, fps: desk.fps, audio: 'silent', source, clips: [] }), logo);
  else if (mode === 'match') {
    writeFileSync(output, json(desk.matchPlates(plan)), { flag: 'wx' });
    console.log(`Saved matching-cover proposal; timings retained, changed treatments pending:\n${output}`);
  } else await render(mode, input, plan, output, images, feature);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  runCut(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
