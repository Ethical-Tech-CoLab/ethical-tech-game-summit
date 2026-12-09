import { music } from './score.mjs';

// Each game movement has a question, a rising phrase, a response, and breathing room.
// The global beat never resets at an edit; a long demonstration gets several different phrases.
export function featureCues(sequence, fps) {
  const barSamples = music.rate * 240 / music.bpm, samples = sequence.length * music.rate / fps;
  if (!Number.isSafeInteger(samples) || samples < 4 * music.rate) throw new Error('The scored feature needs at least four seconds of included pictures.');
  const bars = Math.ceil(samples / barSamples), cues = [];
  const movements = [];
  for (const span of sequence.spans) {
    const game = span.clip.label.split(' / ')[0], prev = movements.at(-1);
    if (prev?.game === game) prev.until = span.until;
    else movements.push({ ...span, game });
  }
  const moods = ['lanterns','footsteps','switches','pressure','air','lift','home'];
  const arcs = [[0,1,2,4], [4,2,3,1], [1,2,5,4], [0,2,3,4], [1,4,5,1]];
  const add = (n, mood, chapter, transpose, color) => {
    if (n >= bars) return;
    const cue = { id: moods[mood], label: `${chapter.label} / ${moods[mood]}`, chapter: chapter.id,
      bar: n, sample: Math.round(n * barSamples), transpose, color };
    if (cues.at(-1)?.bar === n) cues[cues.length - 1] = cue;
    else cues.push(cue);
  };
  for (const [i, span] of movements.entries()) {
    const start = Math.round(span.at * music.rate / fps / barSamples);
    const stop = Math.round(span.until * music.rate / fps / barSamples);
    if (stop <= start) continue;
    const count = stop - start, phrases = Math.max(1, Math.ceil(count / 24));
    const transpose = [0, 0, 5, 0, -2, 3, 0, 5][i % 8];
    for (let j = 0; j < phrases; j++) {
      const arc = arcs[(i + Math.floor(j / 4)) % arcs.length];
      const mood = !i && !j ? 0 : arc[j % 4];
      add(start + Math.floor(j * count / phrases), mood, span.clip, transpose, (i + j) % 4);
    }
  }
  const last = sequence.spans.at(-1).clip, coda = Math.max(0, bars - Math.min(12, Math.floor(bars / 4)));
  while (cues.length && cues.at(-1).bar >= coda) cues.pop();
  add(coda, 6, last, 0, 0);
  return cues;
}
