'use strict';
function createComparison({ $, video, plan, stamp, paint, pause, play, notice }) {
  const M = CuttingRoom, original = $('cmp-original'), picture = $('cmp-picture');
  const active = () => !$('compare-page').hidden, cuts = () => $('cmp-axis').value === 'cuts';
  const sourceLength = Math.floor(plan().source.duration * M.fps);
  const sourceFrame = () => Math.min(sourceLength - 1, Math.max(0, Math.floor(video.currentTime * M.fps + 0.00001)));
  let seq = M.sequence(plan().clips), playingSpan = null, resumeFrame = null;
  const length = () => cuts() ? seq.length : sourceLength;
  function position() {
    const f = sourceFrame(), s = M.onSource(seq, f);
    if (!cuts()) return f;
    if (s) return s.at + f - s.start;
    return seq.spans.find(s => s.start > f)?.at ?? Math.max(0, seq.length - 1);
  }
  function draw() {
    if (!active()) return;
    const f = sourceFrame(), s = M.onSource(seq, f);
    const loading = video.seeking || video.readyState < 2;
    paint(original, null, true, loading || (cuts() && !s));
    paint(picture, s?.clip, false, loading || !s);
    $('cmp-label').textContent = !seq.length && cuts() ? 'No included cuts. Use Source to inspect the recording.' :
      s ? `${s.clip.label} / ${s.clip.review?.decision ?? 'pending'}` : 'Omitted from the cut';
    const offset = s ? s.at + f - s.start : null;
    $('cmp-clock').textContent = `Source ${stamp(f / M.fps)} / ${stamp(sourceLength / M.fps)}  |  Cuts ${offset === null ? '--' : stamp(offset / M.fps)} / ${stamp(seq.length / M.fps)}`;
    $('cmp-scrub').value = position();
    $('cmp-take').value = s?.clip.id ?? '';
    $('cmp-play').textContent = video.paused ? 'Play comparison' : 'Pause comparison';
    for (const id of ['cmp-play','cmp-next','cmp-back','cmp-scrub','cmp-go']) $(id).disabled = !length() || video.readyState === 0;
  }
  function jump(index, stop = true) {
    if (!length()) return;
    index = Math.min(length() - 1, Math.max(0, index));
    if (stop) pause();
    const s = cuts() ? M.onCuts(seq, index) : null;
    playingSpan = s;
    const f = s ? s.start + index - s.at : index;
    resumeFrame = f; video.currentTime = f / M.fps; draw();
  }
  function refresh(snap = true) {
    seq = M.sequence(plan().clips);
    const rail = $('cmp-rail'), list = $('cmp-take'); rail.replaceChildren(); list.replaceChildren(new Option('Choose a take', ''));
    for (const s of seq.spans) {
      list.add(new Option(s.clip.label, s.clip.id));
      const bar = document.createElement('span'); bar.style.left = `${100 * (cuts() ? s.at : s.start) / length()}%`;
      bar.style.width = `${100 * (s.end - s.start) / length()}%`; rail.append(bar);
    }
    list.disabled = !seq.length;
    $('cmp-scrub').max = Math.max(0, length() - 1);
    if (active() && snap && cuts() && seq.length && video.readyState && !M.onSource(seq, sourceFrame())) jump(position());
    else draw();
  }
  function tick() {
    if (!active() || !cuts() || video.paused || video.seeking) return;
    if (resumeFrame !== null && sourceFrame() === resumeFrame) return;
    resumeFrame = null;
    if (playingSpan && sourceFrame() >= playingSpan.end) {
      if (playingSpan.until < seq.length) jump(playingSpan.until, false);
      else jump(seq.length - 1);
    }
  }
  $('cmp-axis').onchange = () => { pause(); refresh(); };
  $('cmp-scrub').oninput = () => jump(Number($('cmp-scrub').value));
  $('cmp-back').onclick = () => jump(position() - 1);
  $('cmp-next').onclick = () => jump(position() + 1);
  $('cmp-take').onchange = () => { const s = seq.spans.find(s => s.clip.id === $('cmp-take').value); if (s) jump(cuts() ? s.at : s.start); };
  $('cmp-go').onclick = () => {
    const text = $('cmp-jump').value.trim(), fields = text.split(':');
    if (!/^(?:\d+:){0,2}\d+(?:\.\d+)?$/.test(text) || fields.slice(1).some(x => Number(x) >= 60)) {
      return notice('Enter seconds or a time such as 1:03.04.', true);
    }
    const f = M.frame(fields.reduce((n, v) => n * 60 + Number(v), 0));
    if (f < 0 || f >= length()) return notice('That time is outside this timeline.', true);
    jump(f);
  };
  $('cmp-play').onclick = () => {
    if (!video.paused) { pause(); draw(); return; }
    const i = position();
    if (cuts() || i === length() - 1) jump(i === length() - 1 ? 0 : i);
    play();
  };
  return { active, draw, tick, refresh };
}
