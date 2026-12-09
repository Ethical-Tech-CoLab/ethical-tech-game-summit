'use strict';
(() => {
  const { plan: initial, media, logo } = JSON.parse(document.getElementById('session').textContent);
  const M = CuttingRoom, $ = id => document.getElementById(id);
  let plan = M.validate(initial), selected = M.chronological(plan.clips)[0]?.id;
  const video = $('video'), canvas = $('screen');
  function surface(w, h) {
    const el = document.createElement('canvas'); el.width = w; el.height = h; return el.getContext('2d', { alpha: false });
  }
  const swatches = [surface(M.swatchSize, M.swatchSize), surface(M.swatchSize, M.swatchSize)];
  const row = surface(M.swatchSize, 1), pixel = surface(1, 1);
  const dims = ['left', 'top', 'right', 'bottom', 'cameraWidth', 'cameraHeight'];
  let changed = false, staged = false, draft = null, mediaOK = false, until = null;
  let marks = new Map(), busy = true, animation, batchPlan, editorSection = 'editor';
  const current = () => plan.clips.find(c => c.id === selected);
  const pictureCut = () => staged ? draft : current();
  const ready = () => mediaOK && marks.has(M.logoHash) && !busy;
  const maxTime = Math.max(0, (Math.floor(plan.source.duration * M.fps) - 1) / M.fps);
  const time = () => Math.min(maxTime, M.frame(video.currentTime) / M.fps);
  const stamp = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 22);
  function notice(text, error = false) { $('notice').textContent = text; $('notice').classList.toggle('error', error); }
  function controls() {
    const c = current();
    $('fields').disabled = !c || busy;
    $('queue').disabled = staged || busy || !plan.clips.length;
    $('apply').disabled = busy || !staged || !draft;
    $('discard').disabled = busy || !staged;
    $('draft-actions').hidden = !staged;
    for (const id of ['approve', 'reject', 'pending']) $(id).disabled = !ready() || !c || staged;
    $('approve-all').disabled = !ready() || staged || !plan.clips.some(clip => clip.review === null);
    const index = M.chronological(plan.clips).findIndex(clip => clip.id === selected);
    $('previous-cut').disabled = busy || staged || index <= 0;
    $('next-cut').disabled = busy || staged || index < 0 || index + 1 >= plan.clips.length;
    for (const id of ['scrub', 'play', 'go', 'mark-in', 'mark-out']) $(id).disabled = !mediaOK;
    $('take').disabled = !ready() || !pictureCut();
    $('add').disabled = !ready() || staged;
    $('save').disabled = staged || busy;
    $('load').disabled = staged || busy;
    const tile = Boolean(c && $('cameraWidth').valueAsNumber > 0 && $('cameraHeight').valueAsNumber > 0);
    for (const id of ['plate-mode','plate-color','logo-choice','logo-file']) $(id).disabled = !tile;
    $('solid-label').hidden = $('plate-mode').value !== 'solid';
  }
  function averageSwatch(g, s) {
    // A one-step video downscale can sample only the center texel. Box-average the
    // native patch without reading pixels (local file video can taint a canvas).
    let w = s.w, h = s.h, i = 0;
    swatches[i].clearRect(0, 0, w, h);
    swatches[i].drawImage(video, g.x + s.x, g.y + s.y, w, h, 0, 0, w, h);
    while (w % 2 === 0 || h % 2 === 0) {
      const nw = w % 2 ? w : w / 2, nh = h % 2 ? h : h / 2;
      swatches[1 - i].drawImage(swatches[i].canvas, 0, 0, w, h, 0, 0, nw, nh);
      i = 1 - i; w = nw; h = nh;
    }
    for (let y = 0; y < h; y++) {
      row.globalAlpha = 1 / (y + 1); row.drawImage(swatches[i].canvas, 0, y, w, 1, 0, 0, w, 1);
    }
    for (let x = 0; x < w; x++) {
      pixel.globalAlpha = 1 / (x + 1); pixel.drawImage(row.canvas, x, 0, 1, 1, 0, 0, 1, 1);
    }
    return pixel.canvas;
  }
  function paint(target, c, raw, blank = false) {
    const ctx = target.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, target.width, target.height);
    if (blank || !mediaOK || video.seeking || video.readyState < 2 || (!raw && !c)) return;
    const g = raw ? { x: 0, y: 0, w: plan.source.width, h: plan.source.height } : M.geometry(plan.source, c.treatment);
    const k = Math.min(target.width / g.w, target.height / g.h);
    ctx.save(); ctx.translate((target.width - k * g.w) / 2, (target.height - k * g.h) / 2); ctx.scale(k, k);
    ctx.drawImage(video, g.x, g.y, g.w, g.h, 0, 0, g.w, g.h);
    if (!raw) {
      const t = c.treatment, mark = marks.get(t.logo ?? M.logoHash);
      if (t.method === 'matte') ctx.fillRect(0, 0, g.w, t.top);
      const b = M.badge(plan.source, t, mark);
      if (b) {
        const s = t.plate === 'match' && M.swatch(g, b, t);
        if (s && !s.black) {
          ctx.drawImage(averageSwatch(g, s), b.x, b.y, b.w, b.h);
        } else {
          ctx.fillStyle = s ? '#000000' : t.plate ?? M.plateColor; ctx.fillRect(b.x, b.y, b.w, b.h);
        }
        if (mark) ctx.drawImage(mark.image, b.logoX, b.logoY, b.logoW, b.logoH);
      }
    }
    ctx.restore();
  }
  function draw() {
    if (comparison.active()) { comparison.draw(); return; }
    const raw = $('raw').checked || !selected;
    $('view-label').textContent = raw ? 'Untreated source / muted' : 'Treated picture / silent';
    $('scrub').value = time(); $('clock').textContent = `${stamp(time())} / ${stamp(plan.source.duration)}`;
    paint(canvas, pictureCut(), raw); timeline.position();
  }
  function pause() { video.pause(); until = null; }
  function seek(t) { pause(); video.currentTime = t; draw(); }
  function tick() {
    if (video.paused) return;
    if (until !== null && video.currentTime >= until) { seek(until - 1 / M.fps); return; }
    comparison.tick(); draw(); if (!video.paused) animation = requestAnimationFrame(tick);
  }
  function play() { video.play().catch(e => notice(`Cannot play this video: ${e.message}`, true)); }
  function refreshQueue() {
    const list = $('queue'); list.replaceChildren();
    for (const c of M.chronological(plan.clips)) {
      list.add(new Option(`${stamp(c.start)}  ${c.review?.decision ?? 'pending'}  |  ${c.label}`, c.id));
    }
    if (selected) list.value = selected;
    const states = plan.clips.map(c => c.review?.decision ?? 'pending');
    $('progress').textContent = ['pending', 'approved', 'rejected'].map(s => `${states.filter(v => v === s).length} ${s}`).join(' / ');
  }
  function populate(move = true) {
    staged = false; draft = null;
    const c = current();
    $('picture-heading').textContent = c ? c.label : 'No cuts yet';
    $('validation').textContent = c ? `Decision: ${c.review?.decision ?? 'pending'}` : 'Seek to a game moment and add a cut.';
    $('validation').classList.remove('error');
    if (c) {
      for (const k of ['label', 'start', 'end']) $(k).value = c[k];
      for (const k of ['method', ...dims]) $(k).value = c.treatment[k];
      const color = c.treatment.plate ?? (c.treatment.cameraWidth ? M.plateColor : 'match');
      $('plate-mode').value = color === 'match' ? 'match' : 'solid';
      $('plate-color').value = color === 'match' ? M.plateColor : color;
      $('logo-choice').value = c.treatment.logo ?? M.logoHash;
      if (move && mediaOK) seek(c.start);
    }
    refreshQueue(); controls(); timeline.refresh(); comparison.refresh(); draw();
  }
  function withClips(clips) {
    const updated = { ...plan, version: 2, clips };
    const used = [...new Set(clips.map(c => c.treatment.logo).filter(h => h && h !== M.logoHash))];
    delete updated.logos;
    if (used.length) updated.logos = used.map(hash => marks.get(hash)?.asset);
    return M.validate(updated);
  }
  function replace(c) {
    plan = withClips(plan.clips.map(old => old.id === c.id ? c : old));
    changed = true; populate(false);
  }
  function stage() {
    staged = true; draft = null;
    const t = { method: $('method').value };
    for (const k of dims) t[k] = $(k).valueAsNumber;
    if (t.cameraWidth > 0) {
      const color = $('plate-mode').value === 'match' ? 'match' : $('plate-color').value;
      if (color !== M.plateColor) t.plate = color;
      if ($('logo-choice').value !== M.logoHash) t.logo = $('logo-choice').value;
    }
    const c = { id: selected, label: $('label').value.trim(), start: $('start').valueAsNumber, end: $('end').valueAsNumber,
      treatment: t, review: null };
    try {
      withClips(plan.clips.map(old => old.id === selected ? c : old));
      draft = c;
      $('validation').textContent = 'Previewing field changes. Apply to reset the decision to pending, or discard.';
    } catch (e) { $('validation').textContent = e.message; }
    $('validation').classList.toggle('error', !draft); controls(); timeline.refresh(); draw();
  }
  function choose(id) { if (!staged && !busy) { pause(); selected = id; populate(); } }
  $('queue').onchange = () => choose($('queue').value);
  for (const [id, delta] of [['previous-cut', -1], ['next-cut', 1]]) $(id).onclick = () => {
    const clips = M.chronological(plan.clips);
    choose(clips[clips.findIndex(c => c.id === selected) + delta].id);
  };
  $('fields').oninput = e => { if (e.target !== $('logo-file')) stage(); };
  $('apply').onclick = () => {
    if (M.editKey(plan.source, draft) === M.editKey(plan.source, current())) populate(false);
    else replace(draft);
  };
  $('discard').onclick = () => populate(false);
  for (const [id, decision] of [['approve', 'approved'], ['reject', 'rejected'], ['pending', 'pending']]) {
    $(id).onclick = () => { replace(M.decide(plan, current(), decision)); notice('Decision changed. Save the JSON to keep it.'); };
  }
  $('approve-all').onclick = () => {
    pause(); batchPlan = plan;
    const pending = M.chronological(plan.clips.filter(c => c.review === null));
    const rejected = plan.clips.filter(c => c.review?.decision === 'rejected').length;
    $('batch-summary').textContent = `${pending.length} pending. ${plan.clips.length - pending.length - rejected} already approved and ${rejected} rejected will stay unchanged.`;
    $('batch-list').replaceChildren(...pending.map(c => {
      const li = document.createElement('li'); li.textContent = `${c.label} (${stamp(c.start)} to ${stamp(c.end)})`; return li;
    }));
    $('batch-details').open = false;
    $('batch-confirm').textContent = `Approve ${pending.length} pending ${pending.length === 1 ? 'cut' : 'cuts'}`;
    $('batch-dialog').showModal();
  };
  $('batch-cancel').onclick = () => $('batch-dialog').close();
  $('batch-dialog').onclose = () => { batchPlan = null; };
  $('batch-confirm').onclick = () => {
    if (batchPlan !== plan || !ready() || staged) {
      $('batch-dialog').close(); notice('The review changed. Reopen Approve all to check the current cuts.', true); return;
    }
    plan = M.approvePending(plan); changed = true; $('batch-dialog').close(); populate(false);
    notice('Pending cuts approved. Existing rejections were kept. Save decisions to keep this review.');
  };
  $('raw').onchange = draw;
  $('scrub').max = maxTime;
  $('scrub').oninput = () => seek(Number($('scrub').value));
  $('go').onclick = () => {
    const n = $('jump').valueAsNumber;
    if (!Number.isFinite(n) || n < 0 || n > maxTime) return notice(`Enter a source time from 0 to ${maxTime} seconds.`, true);
    seek(M.frame(n) / M.fps);
  };
  $('play').onclick = () => { if (!video.paused) pause(); else { until = null; play(); } };
  $('take').onclick = () => { const c = pictureCut(); seek(c.start); until = c.end; play(); };
  $('mark-in').onclick = () => { $('start').value = time(); stage(); };
  $('mark-out').onclick = () => { $('end').value = time(); stage(); };
  $('add').onclick = () => {
    const start = time(), next = M.chronological(plan.clips).find(c => c.start > start);
    if (plan.clips.some(c => start >= c.start && start < c.end)) return notice('This time is already in a cut. Seek to an unused interval.', true);
    let n = 1; while (plan.clips.some(c => c.id === `cut-${n}`)) n++;
    const c = { id: `cut-${n}`, label: `Cut ${n}`, start, end: Math.min((M.frame(start) + 125) / M.fps,
      next?.start ?? Infinity, Math.floor(plan.source.duration * M.fps) / M.fps), treatment: M.cleanFrame(), review: null };
    plan = withClips([...plan.clips, c]);
    selected = c.id; changed = true; populate(); notice('New pending cut. Set its bounds and treatment.');
  };
  $('save').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(M.validate(plan), null, 2) + '\n'], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = plan.source.name.replace(/\.[^.]+$/, '') + '.review.json';
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); changed = false;
    notice('Decision JSON sent to Downloads. Reopen it here to resume, or pass it to the renderer.');
  };
  $('load').onchange = async () => {
    const file = $('load').files[0]; if (!file) return;
    busy = true; controls();
    try {
      const next = M.validate(JSON.parse((await file.text()).replace(/^\uFEFF/, '')));
      if (['sha256', 'width', 'height', 'duration'].some(k => next.source[k] !== plan.source[k])) throw new Error('Different source recording.');
      if (changed && !confirm('Replace the unsaved decisions on this desk?')) return;
      marks = await imageLibrary(next); logoOptions();
      pause(); plan = next; selected = M.chronological(plan.clips)[0]?.id; changed = false;
      populate(); notice('Saved decisions reopened.');
    } catch (e) { notice(`Cannot open decisions: ${e.message}`, true); }
    finally { $('load').value = ''; busy = false; controls(); }
  };
  addEventListener('beforeunload', e => { if (changed || staged) { e.preventDefault(); e.returnValue = ''; } });
  const sha256 = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    v => v.toString(16).padStart(2, '0')).join('');
  async function decodeImage(asset) {
    const bytes = Uint8Array.from(atob(asset.png), c => c.charCodeAt(0));
    if (await sha256(bytes) !== asset.sha256) throw new Error(`Cover image checksum mismatch: ${asset.name}`);
    const size = M.logoSize(bytes), image = new Image();
    image.src = `data:image/png;base64,${asset.png}`; await image.decode();
    return { ...size, asset, image };
  }
  async function imageLibrary(p) {
    const library = new Map();
    for (const asset of [{ name: 'Ethical Tech CoLab (default)', sha256: M.logoHash, png: logo.split(',')[1] }, ...p.logos ?? []]) {
      library.set(asset.sha256, await decodeImage(asset));
    }
    return library;
  }
  function logoOptions() {
    $('logo-choice').replaceChildren(...Array.from(marks, ([hash, mark]) => new Option(mark.asset.name, hash)));
  }
  $('logo-file').onchange = async () => {
    const file = $('logo-file').files[0]; if (!file) return;
    busy = true; controls();
    try {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
        throw new Error('Choose a local PNG, JPEG or WebP under 8 MiB.');
      }
      const bitmap = await createImageBitmap(file);
      const buf = document.createElement('canvas'), k = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
      buf.width = Math.max(1, Math.round(bitmap.width * k)); buf.height = Math.max(1, Math.round(bitmap.height * k));
      buf.getContext('2d').drawImage(bitmap, 0, 0, buf.width, buf.height); bitmap.close();
      const png = buf.toDataURL('image/png').split(',')[1], hash = await sha256(Uint8Array.from(atob(png), c => c.charCodeAt(0)));
      const asset = { name: file.name, sha256: hash, png };
      marks.set(hash, await decodeImage(asset)); logoOptions(); $('logo-choice').value = hash; stage();
      notice('Logo ready for this cut. Apply the edit to keep it.');
    } catch (e) { notice(`Cannot add logo: ${e.message}`, true); }
    finally { $('logo-file').value = ''; busy = false; controls(); }
  };
  const timeline = createTrimTimeline({ $, plan: () => plan, cut: () => pictureCut() || current(),
    dirty: () => staged || busy, time, stamp, choose, seek,
    trim: (which, f) => { if (busy) return; $(which).value = f / M.fps; stage(); if (mediaOK) seek((which === 'end' ? f - 1 : f) / M.fps); } });
  const comparison = createComparison({ $, video, plan: () => plan, stamp, paint, pause, play, notice });
  function pageView() {
    const section = ['#picture', '#treatment', '#compare'].includes(location.hash) ? location.hash.slice(1) : 'editor';
    const compare = section === 'compare';
    if (compare && (staged || busy)) {
      notice('Apply or discard field changes and finish loading before comparing.', true); location.replace(`#${editorSection}`); return;
    }
    if (compare !== comparison.active()) pause();
    $('editor-page').hidden = compare; $('compare-page').hidden = !compare;
    if (!compare) {
      editorSection = section; $('editor-page').dataset.section = section;
      $('source-panel').hidden = section !== 'editor'; $('treatment-panel').hidden = section !== 'treatment';
    }
    for (const id of ['editor','picture','treatment','compare']) {
      const link = $(`${id}-link`);
      if (id === section) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    }
    if (compare) comparison.refresh(); else { timeline.refresh(); draw(); }
  }
  addEventListener('hashchange', pageView);
  for (const btn of document.querySelectorAll('[data-help]')) btn.onclick = () => {
    $('help-title').textContent = btn.getAttribute('aria-label'); $('help-text').textContent = btn.dataset.help; $('help-dialog').showModal();
  };
  $('help-close').onclick = () => $('help-dialog').close();
  video.onloadedmetadata = () => {
    const s = plan.source;
    mediaOK = video.videoWidth === s.width && video.videoHeight === s.height && video.duration >= maxTime - 1 / M.fps;
    if (!mediaOK) notice('Source geometry or duration changed. Regenerate the desk from the correct original.', true);
    populate();
  };
  video.onerror = () => {
    mediaOK = false; notice('Video cannot play here. Open this HTML in desktop Edge or Chrome (some embedded browsers lack H.264). If the original moved, regenerate the desk.', true);
    controls(); draw();
  };
  video.onplay = () => { $('play').textContent = 'Pause'; cancelAnimationFrame(animation); animation = requestAnimationFrame(tick); };
  video.onpause = () => { $('play').textContent = 'Play source timeline'; cancelAnimationFrame(animation); draw(); };
  video.onloadeddata = video.onseeked = video.ontimeupdate = draw;
  $('source').textContent = `${plan.source.name} | ${plan.source.width} x ${plan.source.height} | source ${plan.source.sha256.slice(0, 12)}`;
  controls();
  imageLibrary(plan).then(library => {
    marks = library; logoOptions(); busy = false; populate(false); pageView(); video.src = media;
  }).catch(e => notice(`Cannot initialize the verified cover images: ${e.message}`, true));
})();
