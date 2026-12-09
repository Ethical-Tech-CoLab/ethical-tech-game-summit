import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import M from '../editor/decisions.js';
import { binary } from '../tools/cut.mjs';
import { featureCues } from '../tools/feature-cues.mjs';
import { music } from '../tools/score.mjs';

test('a long movement develops in phrases; a chapter changes the orchestration without restarting the beat', () => {
  const seq = M.sequence([{id:'street',label:'Street',start:2,end:242,review:null},
    {id:'map',label:'Map',start:420,end:660,review:null}]);
  const cues = featureCues(seq, M.fps);
  assert.equal(cues[0].sample, 0);
  assert.ok(cues.filter(c=>c.chapter==='street').length >= 5);
  assert.ok(new Set(cues.filter(c=>c.chapter==='street').map(c=>c.id)).size >= 3);
  assert.equal(cues.at(-1).id, 'home');
  for (const [i,c] of cues.entries()) {
    assert.equal(c.sample, Math.round(c.bar * (music.rate * 240 / music.bpm)));
    if (i) assert.ok(c.sample > cues[i-1].sample);
  }
  assert.ok(Math.abs(cues.find(c=>c.chapter==='map').sample/music.rate - 240) < 240/music.bpm);
});

test('a scored proof becomes a byte-identical final feature only for the matching approved edit', t => {
  const dir=mkdtempSync(join(tmpdir(),'feature-proof-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const ff=binary('ffmpeg'), src=join(dir,'session.mp4'), edit=join(dir,'proposal.json'), out=join(dir,'feature');
  const script=fileURLToPath(new URL('../tools/feature.mjs',import.meta.url));
  const run=stage=>execFileSync(process.execPath,[script,stage,src,edit,out]);
  execFileSync(ff,['-nostdin','-v','error','-f','lavfi','-i','color=white:s=320x180:r=25:d=18,drawbox=256:0:64:48:red:fill',
    '-f','lavfi','-i','sine=frequency=9200:duration=18','-c:v','libx264','-threads','1','-c:a','aac',src]);
  const tmt={...M.cleanFrame(),cameraWidth:64,cameraHeight:48,plate:'match'};
  const p={version:2,audio:'silent',fps:25,source:{name:'session.mp4',width:320,height:180,duration:18,
    sha256:createHash('sha256').update(readFileSync(src)).digest('hex')},
    clips:[{id:'one',label:'Street',start:0,end:6,treatment:tmt,review:null},
      {id:'two',label:'Map',start:10,end:17,treatment:M.cleanFrame(),review:null}]};
  writeFileSync(edit,JSON.stringify(p));
  run('picture');run('score');run('finish');
  const f=join(out,'summit-feature.proof.mp4'),r=JSON.parse(readFileSync(f+'.receipt.json','utf8'));
  assert.equal(r.mode,'feature-proof'); assert.equal(r.output.frames,325);
  assert.deepEqual(r.chapters.map(c=>[c.in,c.out,c.decision]),[[0,6,'pending'],[6,13,'pending']]);
  assert.throws(()=>M.forOutput(JSON.parse(readFileSync(join(out,'included.review.json'))),'render'),/blocked/);
  const info=JSON.parse(execFileSync(binary('ffprobe'),['-v','error','-show_streams','-show_chapters','-of','json',f]));
  assert.deepEqual(info.chapters.map(c=>[Number(c.start_time),Number(c.end_time),c.tags.title]),[[0,6,'Street'],[6,13,'Map']]);
  const a=info.streams.filter(s=>s.codec_type==='audio');
  assert.equal(a.length,1); assert.equal(a[0].channels,2); assert.equal(Number(a[0].sample_rate),48000);
  const tile=execFileSync(ff,['-v','error','-ss','2','-i',f,'-vf','scale=320:180,crop=64:48:256:0',
    '-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1']);
  let mark=0;
  for(let i=0;i<tile.length;i+=3){const [red,green,blue]=tile.subarray(i,i+3);
    assert.ok(!(red>180 && green<60 && blue<60),'private red tile shows through the patch');
    if(blue>red && blue>green+15 && red>80) mark++;
  }
  assert.ok(mark>100);

  const signed=join(dir,'accepted.json'), finalDir=join(out,'final'), final=join(finalDir,'summit-feature.mp4');
  const attempt=()=>spawnSync(process.execPath,[script,'final',src,signed,out],{encoding:'utf8'});
  const blocked=reason=>{const r=attempt();assert.notEqual(r.status,0);assert.match(r.stderr,reason);assert.ok(!existsSync(finalDir));};
  writeFileSync(signed,JSON.stringify(p));
  blocked(/Production blocked/);
  const approved=M.approvePending(p), different=structuredClone(approved);
  different.clips[0].treatment.left=2;
  writeFileSync(signed,JSON.stringify(different)); blocked(/stale or invalid review/);
  different.clips[0]=M.decide(different,different.clips[0],'approved');
  writeFileSync(signed,JSON.stringify(different)); blocked(/differ from the screened feature/);
  approved.clips.push(M.decide(approved,{id:'room',label:'Room',start:6,end:9,treatment:M.cleanFrame()},'rejected'));
  writeFileSync(signed,'\uFEFF'+JSON.stringify(approved,null,2).replaceAll('\n','\r\n'));
  const sourceBytes=readFileSync(src),proofBytes=readFileSync(f);
  appendFileSync(src,'changed'); blocked(/Source mismatch/); writeFileSync(src,sourceBytes);
  appendFileSync(f,'changed'); blocked(/proof checksum mismatch/); writeFileSync(f,proofBytes);
  const ok=attempt();assert.equal(ok.status,0,ok.stderr);
  assert.deepEqual(readFileSync(final),proofBytes);
  const master=JSON.parse(readFileSync(final+'.receipt.json','utf8'));
  assert.equal(master.mode,'feature-master'); assert.equal(master.reviewedProof.sha256,r.output.sha256);
  assert.deepEqual([master.approvals.approved,master.approvals.rejected],[2,1]);
  assert.deepEqual(master.chapters.map(c=>[c.id,c.decision]),[['one','approved'],['two','approved']]);
  assert.deepEqual(readFileSync(join(finalDir,master.approvals.file)),readFileSync(signed));
  assert.match(readFileSync(join(finalDir,'screening.html'),'utf8'),/src="summit-feature\.mp4"/);
  assert.match(attempt().stderr,/not overwrite/);
});
