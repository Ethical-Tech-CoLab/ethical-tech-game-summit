'use strict';
function createTrimTimeline({ $, plan, cut, dirty, time, stamp, choose, trim, seek }) {
  const M = CuttingRoom, total = Math.floor(plan().source.duration * M.fps);
  const track = $('trim-track'), panel = $('trim-timeline');
  const bound = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  let origin = 0, span = total, last;
  const pct = f => `${100 * (f - origin) / span}%`;
  const frameAt = e => {
    const r = track.getBoundingClientRect();
    return bound(Math.round(origin + (e.clientX - r.left) * span / r.width), 0, total);
  };
  function windowAt(center, size) {
    span = bound(Math.round(size), Math.min(12, total), total);
    origin = bound(Math.round(center - span / 2), 0, total - span);
  }
  function focus() {
    const c = cut();
    if (!c) return windowAt(M.frame(time()), 10 * M.fps);
    const a = M.frame(c.start), b = M.frame(c.end);
    windowAt((a + b) / 2, b - a + Math.max(2 * M.fps, b - a));
  }
  function limits(which) {
    const c = cut(), ordered = M.chronological(plan().clips), i = ordered.findIndex(item => item.id === c.id);
    return which === 'start' ? [i ? M.frame(ordered[i - 1].end) : 0, M.frame(c.end) - 1] :
      [M.frame(c.start) + 1, i + 1 < ordered.length ? M.frame(ordered[i + 1].start) : total];
  }
  function position() {
    if (!panel.open) return;
    const f = M.frame(time()), el = $('trim-needle');
    el.hidden = f < origin || f > origin + span; el.style.left = pct(f);
  }
  function refresh() {
    if (!panel.open) return;
    const c = cut();
    if (c?.id !== last && span !== total) focus();
    last = c?.id;
    const bars = $('trim-bars'); bars.replaceChildren();
    for (const original of plan().clips) {
      const item = original.id === c?.id ? c : original;
      const lo = Math.max(origin, M.frame(item.start)), hi = Math.min(origin + span, M.frame(item.end));
      if (lo >= hi) continue;
      const bar = document.createElement('button');
      bar.className = 'interval'; bar.dataset.current = String(item === c); bar.dataset.status = item.review?.decision ?? 'pending';
      bar.title = `${item.label} / ${bar.dataset.status} / ${stamp(item.start)} to ${stamp(item.end)}`;
      bar.setAttribute('aria-label', bar.title); bar.disabled = dirty();
      bar.style.left = pct(lo); bar.style.width = `${100 * (hi - lo) / span}%`;
      bar.onclick = () => choose(item.id); bars.append(bar);
    }
    for (const [id, which] of [['edge-in','start'], ['edge-out','end']]) {
      const el = $(id), f = c && M.frame(c[which]);
      el.hidden = !c || f < origin || f > origin + span;
      if (!el.hidden) {
        const [lo, hi] = limits(which);
        el.style.left = pct(f);
        for (const [key, val] of [['min',lo],['max',hi],['now',f]]) el.setAttribute(`aria-value${key}`, val / M.fps);
        el.setAttribute('aria-valuetext', stamp(f / M.fps));
      }
    }
    for (const [id, f] of [['ruler-left', origin], ['ruler-mid', origin + span / 2], ['ruler-right', origin + span]]) $(id).textContent = stamp(f / M.fps);
    $('trim-readout').textContent = c ? `IN ${stamp(c.start)}  /  OUT ${stamp(c.end)}  /  ${M.frame(c.end) - M.frame(c.start)} frames` : 'No cut selected.';
    $('trim-pan').max = total - span; $('trim-pan').value = origin; $('trim-pan').disabled = span === total;
    $('zoom-out').disabled = span === total; $('zoom-in').disabled = span === Math.min(12, total); $('fit-cut').disabled = !c;
    position();
  }
  function move(which, f) {
    const [lo, hi] = limits(which);
    trim(which, bound(f, lo, hi));
  }
  for (const [id, which] of [['edge-in', 'start'], ['edge-out', 'end']]) {
    const el = $(id);
    el.onpointerdown = e => { e.preventDefault(); el.focus(); el.setPointerCapture(e.pointerId); };
    el.onpointermove = e => { if (el.hasPointerCapture(e.pointerId)) move(which, frameAt(e)); };
    el.onpointerup = e => { if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); };
    el.onkeydown = e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const [lo, hi] = limits(which);
      move(which, e.key === 'Home' ? lo : e.key === 'End' ? hi :
        M.frame(cut()[which]) + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? M.fps : 1));
    };
  }
  track.onpointerdown = e => { if (e.target === track) seek(Math.min(total - 1, frameAt(e)) / M.fps); };
  panel.ontoggle = () => { if (panel.open) { focus(); refresh(); } };
  $('fit-cut').onclick = () => { focus(); refresh(); };
  $('fit-source').onclick = () => { windowAt(total / 2, total); refresh(); };
  for (const [id, factor] of [['zoom-in', 0.5], ['zoom-out', 2]]) $(id).onclick = () => {
    const f = M.frame(time()); windowAt(f >= origin && f <= origin + span ? f : origin + span / 2, span * factor); refresh();
  };
  $('trim-pan').oninput = () => { origin = Number($('trim-pan').value); refresh(); };
  return { refresh, position };
}
