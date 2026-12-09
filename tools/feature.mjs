import { createHash } from 'node:crypto';
import { constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import desk from '../editor/decisions.js';
import { encode, hashFile, probe, run, runCut } from './cut.mjs';
import { featureCues } from './feature-cues.mjs';
import { measure } from './master.mjs';
import { music, writeScore } from './score.mjs';

const picture = 'feature-picture.proof.mp4', score = 'signal-in-the-fog.m4a', film = 'summit-feature.proof.mp4';
const finalFilm = 'summit-feature.mp4', approvals = 'approved.review.json';
const json = x => JSON.stringify(x, null, 2) + '\n';
const read = f => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const check = (v, message) => { if (!v) throw new Error(message); };
const put = (source, dest) => copyFileSync(source, dest, constants.COPYFILE_EXCL);
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const esc = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const time = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 19);

function streamHash(file, selector) {
  const text = run('ffmpeg',['-nostdin','-v','error','-i',file,'-map',selector,'-c','copy','-f','hash','-hash','sha256','pipe:1']);
  const match = /SHA256=([a-f0-9]{64})\s*$/.exec(text);
  check(match, `Missing packet fingerprint for ${selector}.`);
  return match[1];
}

async function buildScore(dir, plan, seq, tmp) {
  const name = join(dir, score), manifest = name + '.receipt.json';
  check(!existsSync(name) && !existsSync(manifest), 'Choose a new feature folder: soundtrack already exists.');
  const samples = seq.length * music.rate / desk.fps, raw = join(tmp, 'music.f32');
  const cues = featureCues(seq, desk.fps);
  console.log(`Scoring ${time(seq.length / desk.fps)} / ${cues.length} musical changes across ${seq.spans.length} game intervals.`);
  writeScore(raw, samples, cues);
  check(statSync(raw).size === samples * 8, 'Incomplete feature score.');
  const input = ['-f','f32le','-ar',String(music.rate),'-ac','2','-i',raw];
  const target = -16.8;
  let gain = target - measure(input).lufs, ceiling = 0.60, level, output;
  for (let pass = 1; pass <= 3; pass++) {
    output = join(tmp, `mix-${pass}.m4a`);
    encode([...input, '-af',`volume=${gain.toFixed(2)}dB,alimiter=limit=${ceiling.toFixed(4)}:attack=4:release=90:level=0:latency=1`,
      '-c:a','aac','-b:a','192k','-movflags','+faststart', output]);
    level = measure(['-i', output]);
    if (level.lufs >= -18 && level.lufs <= -14 && level.truePeakDbtp <= -1) break;
    console.log(`Remeasuring mix ${pass}: ${level.lufs} LUFS, ${level.truePeakDbtp} dBTP.`);
    // AAC can reconstruct higher peaks than the PCM limiter. Correct at the encoder
    // input and remeasure the actual AAC, without regenerating the composition.
    if (level.truePeakDbtp > -1) ceiling *= 10 ** ((-1.8 - level.truePeakDbtp) / 20);
    if (level.lufs < -18 || level.lufs > -14) gain += target - level.lufs;
  }
  const { streams: [a] } = probe(output);
  check(a.codec_name === 'aac' && a.channels === 2 && Number(a.sample_rate) === music.rate &&
    a.time_base === `1/${music.rate}` && Math.abs(Number(a.duration_ts) - samples) <= 1, 'Music duration or format mismatch.');
  check(level.lufs >= -18 && level.lufs <= -14 && level.truePeakDbtp <= -1, `Feature mix outside limits: ${JSON.stringify(level)}`);
  const result = { title: 'Signal in the Fog', bpm: music.bpm, pulseHz: music.pulseHz, carrierHz: music.carrierHz,
    origin: 'New continuous synthesis: original instruments, no samples from the reel or Zoom.',
    recipe: { score: await hashFile(fileURLToPath(new URL('./score.mjs', import.meta.url))),
      arrangement: await hashFile(fileURLToPath(new URL('./feature-cues.mjs', import.meta.url))) },
    planSha256: digest(plan), samplesPerChannel: samples, file: score, sha256: await hashFile(output),
    masteringGainDb: Number(gain.toFixed(2)), limiterCeiling: Number(ceiling.toFixed(4)), ...level,
    cues: cues.map(c => ({ ...c, seconds: c.sample / music.rate })) };
  put(output, name); writeFileSync(manifest, json(result), { flag: 'wx' });
  console.log(`Verified stereo feature score: ${name} (${level.lufs} LUFS, ${level.truePeakDbtp} dBTP).`);
}

function chaptersFor(seq) {
  return seq.spans.map(s => ({ id:s.clip.id, label:s.clip.label, in:s.at / desk.fps, out:s.until / desk.fps,
    sourceIn:s.clip.start, sourceOut:s.clip.end, decision:s.clip.review?.decision ?? 'pending' }));
}

function verifyFeature(dest, seq, chapters) {
  const info = probe(dest), v = info.streams.filter(s => s.codec_type === 'video'), a = info.streams.filter(s => s.codec_type === 'audio');
  check(v.length === 1 && v[0].codec_name === 'h264' && v[0].avg_frame_rate === `${desk.fps}/1` &&
    v[0].pix_fmt === 'yuv420p' && v[0].width === 1920 && v[0].height === 1080 && Number(v[0].start_time) === 0 &&
    Number(v[0].nb_frames) === seq.length && Math.abs(Number(v[0].duration) - seq.length / desk.fps) < 0.001 &&
    a.length === 1 && a[0].codec_name === 'aac' && a[0].channels === 2 && Number(a[0].sample_rate) === music.rate &&
    a[0].time_base === `1/${music.rate}` && Number(a[0].start_time) === 0 &&
    Math.abs(Number(a[0].duration_ts) - seq.length * music.rate / desk.fps) <= 1 &&
    Math.abs(Number(info.format.duration) - seq.length / desk.fps) < 0.001, 'Feature mux changed picture or music timing.');
  const index = JSON.parse(run('ffprobe',['-v','error','-show_chapters','-of','json',dest])).chapters;
  check(index.length === chapters.length && index.every((v,i) => v.tags?.title === chapters[i].label &&
    Math.abs(Number(v.start_time)-chapters[i].in) < 0.001 && Math.abs(Number(v.end_time)-chapters[i].out) < 0.001),
    'Encoded feature chapter labels or times differ from the source map.');
  return { width:v[0].width, height:v[0].height, videoPacketSha256:streamHash(dest,'0:v:0'), audioPacketSha256:streamHash(dest,'0:a:0') };
}

async function finish(dir, src, planFile, plan, seq, tmp) {
  for (const f of [film, film+'.receipt.json','screening.html','review.html','included.review.json']) {
    check(!existsSync(join(dir, f)), `Feature handoff already exists: ${f}`);
  }
  const pic = read(join(dir, picture + '.receipt.json')), audio = read(join(dir, score + '.receipt.json'));
  check(pic.mode === 'proof' && pic.planSha256 === digest(plan) && audio.planSha256 === pic.planSha256 &&
    pic.output.frames === seq.length && pic.output.audio === 'none' && audio.samplesPerChannel === seq.length * music.rate / desk.fps,
    'Picture and score must belong to this exact feature proposal.');
  for (const [f, hash] of [[picture,pic.output.sha256],[score,audio.sha256]]) check(await hashFile(join(dir,f)) === hash, `Changed input: ${f}`);
  const chapters = chaptersFor(seq), meta = join(tmp, 'chapters.ffmeta'), dest = join(tmp, film);
  const safe = s => s.replace(/([\\=;#])/g, '\\$1').replace(/[\r\n]/g,' ');
  writeFileSync(meta, ';FFMETADATA1\n' + seq.spans.map(s => `[CHAPTER]\nTIMEBASE=1/${desk.fps}\nSTART=${s.at}\nEND=${s.until}\ntitle=${safe(s.clip.label)}\n`).join(''));
  encode(['-i',join(dir,picture),'-i',join(dir,score),'-f','ffmetadata','-i',meta,'-map','0:v:0','-map','1:a:0',
    '-map_metadata:g','-1','-map_chapters','2','-c','copy','-movflags','+faststart',dest]);
  const verified = verifyFeature(dest,seq,chapters);
  const {videoPacketSha256:videoHash,audioPacketSha256:audioHash} = verified;
  check(videoHash === streamHash(join(dir,picture),'0:v:0') && audioHash === streamHash(join(dir,score),'0:a:0'),
    'Muxed feature does not contain the exact checked picture and music streams.');
  const data = { mode:'feature-proof', status:'Long-form intervals require human review. Not approved for publication.',
    source:plan.source, planSha256:pic.planSha256, picture, pictureSha256:pic.output.sha256, score:audio.file, scoreSha256:audio.sha256,
    scoreTitle:audio.title, musicChanges:audio.cues.length, lufs:audio.lufs, truePeakDbtp:audio.truePeakDbtp,
    output:{file:film,seconds:seq.length/desk.fps,frames:seq.length,fps:desk.fps,...verified,sha256:await hashFile(dest)}, chapters };
  await runCut(['desk', src, join(dir,'review.html'), planFile]);
  put(planFile, join(dir,'included.review.json'));
  put(dest, join(dir,film)); writeFileSync(join(dir,film+'.receipt.json'), json(data), {flag:'wx'});
  writeFileSync(join(dir,'screening.html'),screening(data,audio),{flag:'wx'});
  console.log(`${time(data.output.seconds)} feature saved: ${join(dir,film)}`);
}

function screening(data, audio) {
  const final = data.mode === 'feature-master', movie = data.output.file;
  const links = data.chapters.map(c=>`<li><a href="#player" data-in="${c.in}">${time(c.in)} &middot; ${esc(c.label)}</a></li>`).join('');
  const listen = [['footsteps',0,'Walking pulse'],['pressure',0.35,'Tension and bass'],['lift',0.76,'Late-game lift']]
    .map(([id,f,label])=>({cue:audio.cues.find(c=>c.id===id && c.seconds>=data.output.seconds*f),label}))
    .filter(x=>x.cue).map(({cue,label})=>`<a href="#player" data-in="${cue.seconds}">${esc(label)} (${time(cue.seconds)})</a>`).join(' &middot; ');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self' file:; base-uri 'none'"><title>Ethical Tech Game Summit | Feature screening</title>
<style>body{max-width:70rem;margin:auto;padding:1.2rem;background:#120c1a;color:#f3eefb;font:1rem/1.5 system-ui}a{color:#c8f04b}video{width:100%;background:black}li{margin:.4rem 0}h1{border-top:4px solid #c8f04b}</style>
<h1>Ethical Tech Game Summit &middot; ${final ? 'final feature' : 'feature screening'}</h1><p>${time(data.output.seconds)} &middot; chronological, normal-speed gameplay &middot; original music only. ${final ? `${data.chapters.length} approved chapters.` : 'This is the long review copy, not the 1:58 reel.'}</p>
<video id="player" src="${movie}" controls preload="metadata"></video><p><a href="${movie}">Feature MP4</a> &middot; <a href="${data.picture}">Silent version</a> &middot; <a href="${data.score}">Music only</a> &middot; <a href="review.html">${final ? 'Open the approved cut desk' : 'Review the long intervals'}</a> &middot; <a href="${movie}.receipt.json">Source map</a></p>
<p>Signal in the Fog: a low-E pulse, 140 BPM half-time groove, changing keys, quiet passages and builds at the game chapters. No room audio. ${final ? 'Editorial approval is not publication permission.' : "Longer intervals have not inherited the reel's approval."}</p>
<p>${listen}</p><h2>Game chapters</h2><ol>${links}</ol>
<script>for(const a of document.querySelectorAll('[data-in]'))a.onclick=()=>{document.getElementById('player').currentTime=Number(a.dataset.in);};</script></html>`;
}

async function finalize(dir, src, edit, tmp) {
  const dest = join(dir,'final'), at = name => join(tmp,name);
  check(!existsSync(dest), `Will not overwrite an existing final handoff: ${dest}`);
  put(edit, at(approvals));
  const approved = read(at(approvals)), clips = desk.forOutput(approved,'render'), seq = desk.sequence(clips);
  const proposed = read(join(dir,'included.review.json')), before = desk.forOutput(proposed,'proof');
  const proof = read(join(dir,film+'.receipt.json')), audio = read(join(dir,score+'.receipt.json'));
  check(proof.mode === 'feature-proof' && proof.output.file === film && proof.picture === picture && proof.score === score &&
    proof.planSha256 === digest(proposed) && proof.source.sha256 === proposed.source.sha256 &&
    audio.planSha256 === proof.planSha256 && audio.sha256 === proof.scoreSha256,
    'The proof and its score are not bound to the saved feature edit.');
  check(['sha256','width','height','duration'].every(k => proposed.source[k] === approved.source[k]) &&
    before.length === clips.length && before.every((c,i) => desk.editKey(proposed.source,c) === desk.editKey(approved.source,clips[i])),
    'Approved cuts differ from the screened feature. Build picture, score and finish in a new folder for these decisions first.');

  // Generating the approved desk also checks the actual original and all cover image bytes.
  await runCut(['desk',src,at('review.html'),at(approvals)]);
  for (const [f,hash] of [[picture,proof.pictureSha256],[score,proof.scoreSha256]]) {
    check(await hashFile(join(dir,f)) === hash, `Changed feature input: ${f}`);
  }
  put(join(dir,film), at(finalFilm));
  const sha256 = await hashFile(at(finalFilm)), chapters = chaptersFor(seq);
  check(sha256 === proof.output.sha256, 'Scored proof checksum mismatch; no final feature delivered.');
  const verified = verifyFeature(at(finalFilm),seq,chapters);
  check(verified.videoPacketSha256 === proof.output.videoPacketSha256 && verified.audioPacketSha256 === proof.output.audioPacketSha256,
    'Final picture or soundtrack differs from the verified proof.');
  const result = { ...proof, mode:'feature-master', status:'Approved editorial cut. No publication permission inferred.',
    source:approved.source, planSha256:digest(approved), reviewedProof:{file:`../${film}`,sha256,planSha256:proof.planSha256},
    approvals:{file:approvals,sha256:await hashFile(at(approvals)),approved:clips.length,rejected:approved.clips.length-clips.length},
    picture:`../${picture}`,score:`../${score}`,
    output:{file:finalFilm,seconds:seq.length/desk.fps,frames:seq.length,fps:desk.fps,...verified,sha256},chapters };
  writeFileSync(at(finalFilm+'.receipt.json'), json(result), {flag:'wx'});
  writeFileSync(at('screening.html'), screening(result,audio), {flag:'wx'});
  check(!existsSync(dest), `Destination appeared during finalization: ${dest}`);
  renameSync(tmp,dest);
  console.log(`Verified ${clips.length} approved chapters, ${seq.length} frames, ${time(result.output.seconds)}.\n${join(dest,finalFilm)}`);
}

async function main([stage, src, edit, output, ...extra]) {
  check(['picture','score','finish','final'].includes(stage) && src && edit && output && !extra.length,
    'Usage: node tools/feature.mjs picture|score|finish|final ORIGINAL DECISIONS.json FEATURE_FOLDER');
  const dir=resolve(output);
  if(stage==='final') check(existsSync(join(dir,film+'.receipt.json')), 'Finalize an existing verified feature proof folder.');
  else mkdirSync(dir,{recursive:true});
  if(stage==='picture') return runCut(['proof',src,edit,join(dir,picture)],{feature:true});
  const tmp=mkdtempSync(join(dir,'.feature-'));
  try {
    if(stage==='final') return await finalize(dir,src,edit,tmp);
    const plan=read(edit), seq=desk.sequence(desk.forOutput(plan,'proof'));
    if(stage==='score') await buildScore(dir,plan,seq,tmp); else await finish(dir,src,edit,plan,seq,tmp);
  }
  finally { rmSync(tmp,{recursive:true,force:true}); }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
