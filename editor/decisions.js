// Used unchanged by the offline desk and the Node renderer.
const CuttingRoom = (() => {
  const fps = 25;
  const logoHash = 'a8a0c8c3f8027f20c62a0987bfb514aad254a30b391e858a2364e862fbd8966e';
  const plateColor = '#11151a';
  const swatchSize = 24;
  const keys = ['method', 'left', 'top', 'right', 'bottom', 'cameraWidth', 'cameraHeight'];
  const frame = seconds => Math.round(seconds * fps);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const pixel = n => Number.isSafeInteger(n) && n >= 0;
  const cleanFrame = () => ({
    method: 'crop', left: 0, top: 0, right: 0, bottom: 0, cameraWidth: 0, cameraHeight: 0
  });

  function geometry(source, t) {
    const y = t.method === 'crop' ? t.top : 0;
    return { x: t.left, y, w: source.width - t.left - t.right, h: source.height - y - t.bottom };
  }

  // Intersect the source tile with the viewport before fitting the image.
  function badge(source, t, image = { width: 1, height: 1 }) {
    const g = geometry(source, t);
    const x = Math.max(0, source.width - t.cameraWidth - g.x);
    const w = g.w - x, h = Math.min(g.h, t.cameraHeight - g.y);
    if (w <= 0 || h <= 0) return null;
    const scale = 0.94 * Math.min(w / image.width, h / image.height);
    const logoW = Math.max(1, Math.floor(scale * image.width)), logoH = Math.max(1, Math.floor(scale * image.height));
    return { x, y: 0, w, h, logoW, logoH, logoX: x + Math.floor((w - logoW) / 2), logoY: Math.floor((h - logoH) / 2) };
  }

  // Take a small swatch in visible viewport coordinates, never from under the private tile.
  function swatch(g, b, t) {
    let x, y, w, h;
    if (b.x >= 6) {
      w = Math.min(swatchSize, b.x - 4); h = Math.min(swatchSize, b.h);
      x = b.x - 4 - w; y = Math.floor((b.h - h) / 2);
    } else if (g.h - b.h >= 6) {
      w = Math.min(swatchSize, b.w); h = Math.min(swatchSize, g.h - b.h - 4);
      x = b.x + Math.floor((b.w - w) / 2); y = b.h + 4;
    } else { throw new Error('No safe area beside the camera tile to sample. Choose a solid cover color.'); }
    const black = t.method === 'matte' && y + h / 2 < t.top;
    if (t.method === 'matte' && !black && y < t.top) { h -= t.top - y; y = t.top; }
    return { x, y, w, h, black };
  }

  function editKey(source, c) {
    const t = c.treatment;
    const values = [source.sha256, c.id, c.label, c.start, c.end, ...keys.map(k => t[k]), t.cameraWidth ? t.logo ?? logoHash : null];
    // The original solid plate and default logo keep the exact version 1 review key.
    if (t.cameraWidth && t.plate && t.plate !== plateColor) values.push(t.plate);
    return JSON.stringify(values);
  }

  function logoSize(bytes) {
    check(bytes.length >= 33 && [137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v), 'Cover image must be a PNG.');
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    check(data.getUint32(8) === 13 && data.getUint32(12) === 0x49484452, 'Invalid PNG image header.');
    const width = data.getUint32(16), height = data.getUint32(20);
    check(width > 0 && height > 0 && Math.max(width, height) <= 512, 'Cover PNG must fit inside 512 x 512 pixels.');
    for (let i = 8; i + 12 <= bytes.length; i += data.getUint32(i) + 12) {
      check(data.getUint32(i + 4) !== 0x6163544c, 'Animated cover images are not supported.');
      check(i + data.getUint32(i) + 12 <= bytes.length, 'Incomplete cover PNG.');
      if (data.getUint32(i + 4) === 0x49454e44) return { width, height };
    }
    throw new Error('Incomplete cover PNG.');
  }

  function validate(plan) {
    check([1, 2].includes(plan?.version) && plan.fps === fps && plan.audio === 'silent',
      'Expected a version 1 or 2, silent, 25 fps cut list.');
    const s = plan.source;
    check(s && typeof s.name === 'string' && s.name.trim() && typeof s.sha256 === 'string' && /^[a-f0-9]{64}$/.test(s.sha256) &&
      [s.width, s.height].every(n => Number.isSafeInteger(n) && n >= 2) &&
      Number.isFinite(s.duration) && s.duration >= 1 / fps, 'Invalid source identity or dimensions.');
    check(Array.isArray(plan.clips), 'Missing clip list.');
    const images = new Set([logoHash]);
    if (plan.logos !== undefined) {
      check(plan.version === 2 && Array.isArray(plan.logos), 'Invalid cover image library.');
      for (const im of plan.logos) {
        check(im && typeof im.name === 'string' && im.name.trim() && typeof im.sha256 === 'string' &&
          /^[a-f0-9]{64}$/.test(im.sha256) && !images.has(im.sha256) && typeof im.png === 'string' &&
          im.png.length > 0 && im.png.length <= 1600000, 'Invalid or duplicate cover image.');
        images.add(im.sha256);
      }
    }
    const ids = new Set();
    for (const c of plan.clips) {
      check(c && typeof c.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(c.id) && !ids.has(c.id),
        'Each cut needs a unique, lowercase ID.');
      ids.add(c.id);
      check(typeof c.label === 'string' && c.label.trim(), `${c.id}: enter a shot label.`);
      check([c.start, c.end].every(n => Number.isFinite(n) && n >= 0 && Math.abs(n * fps - frame(n)) < 0.000001) &&
        c.start < c.end && c.end <= s.duration + 0.000001,
        `${c.id}: in/out must be inside the source, in order, on 0.04-second frames.`);
      const t = c.treatment;
      check(t && ['crop', 'matte'].includes(t.method) && keys.slice(1).every(k => pixel(t[k])),
        `${c.id}: choose a treatment and enter nonnegative whole pixels.`);
      check(t.left + t.right <= s.width - 2 && t.top + t.bottom <= s.height - 2,
        `${c.id}: the viewport must leave a visible picture.`);
      check(t.cameraWidth <= s.width && t.cameraHeight <= s.height &&
        (t.cameraWidth === 0) === (t.cameraHeight === 0),
        `${c.id}: set both camera dimensions, or zero both to switch it off.`);
      if (t.logo !== undefined || t.plate !== undefined) {
        check(plan.version === 2 && t.cameraWidth > 0 && images.has(t.logo ?? logoHash) &&
          (t.plate === undefined || t.plate === 'match' || (typeof t.plate === 'string' && /^#[\da-f]{6}$/.test(t.plate))),
          `${c.id}: unknown cover image or plate color.`);
        const b = badge(s, t);
        if (b && t.plate === 'match') swatch(geometry(s, t), b, t);
      }
      check(c.review === null || (['approved', 'rejected'].includes(c.review?.decision) &&
        c.review.edit === editKey(s, c)), `${c.id}: stale or invalid review; review this edit again.`);
    }
    const ordered = chronological(plan.clips);
    for (let i = 1; i < ordered.length; i++) {
      check(ordered[i].start >= ordered[i - 1].end, `${ordered[i].id}: cuts must not overlap.`);
    }
    return plan;
  }

  function chronological(clips) {
    return [...clips].sort((a, b) => a.start - b.start);
  }

  function sequence(clips) {
    let length = 0;
    const spans = chronological(clips.filter(c => c.review?.decision !== 'rejected')).map(clip => {
      const start = frame(clip.start), end = frame(clip.end), at = length;
      length += end - start;
      return { clip, start, end, at, until: length };
    });
    return { spans, length };
  }

  function onSource(seq, f) { return seq.spans.find(s => s.start <= f && f < s.end); }
  function onCuts(seq, f) { return seq.spans.find(s => s.at <= f && f < s.until); }

  function matchPlates(plan) {
    validate(plan);
    return validate({ ...plan, version: 2, clips: plan.clips.map(c =>
      c.review?.decision === 'rejected' || !badge(plan.source, c.treatment) || c.treatment.plate === 'match' ? c :
        { ...c, treatment: { ...c.treatment, plate: 'match' }, review: null }) });
  }

  function forOutput(plan, mode) {
    validate(plan);
    check(mode === 'proof' || mode === 'render', 'Unknown render mode.');
    check(mode !== 'render' || plan.clips.every(c => c.review !== null),
      'Production blocked: approve or reject every cut and its treatment first.');
    const clips = chronological(plan.clips.filter(c => c.review?.decision !== 'rejected'));
    check(clips.length > 0, 'No included cuts to render.');
    return clips;
  }

  function decide(plan, clip, decision) {
    check(['pending', 'approved', 'rejected'].includes(decision), 'Unknown review decision.');
    return { ...clip, review: decision === 'pending' ? null : { decision, edit: editKey(plan.source, clip) } };
  }

  function approvePending(plan) {
    validate(plan);
    check(plan.clips.some(c => c.review === null), 'No pending cuts to approve.');
    return validate({ ...plan, clips: plan.clips.map(c => c.review === null ? decide(plan, c, 'approved') : c) });
  }

  return { fps, frame, logoHash, plateColor, swatchSize, cleanFrame, geometry, badge, swatch, logoSize, editKey, validate,
    chronological, sequence, onSource, onCuts, matchPlates, forOutput, decide, approvePending };
})();

if (typeof module !== 'undefined') module.exports = CuttingRoom;
