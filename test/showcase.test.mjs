import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { renderShowcase } from '../tools/showcase.mjs';

const read = file => readFileSync(new URL(`../docs/games/${file}`, import.meta.url), 'utf8');
const games = JSON.parse(read('games.json'));
const lf = text => text.replace(/\r\n/g, '\n');
const pages = [
  ['all', 'index.html'],
  ['child', 'map-quest/index.html', 'risk-high-tech'],
  ['ngo', 'witness-desk/index.html', 'red-flag'],
  ['academic', 'model-lab/index.html', 'meridian-launch-year'],
  ['trade', 'risk-exchange/index.html', 'chokepoint']
];

function checkNewTab(markup, cls, game) {
  const tag = markup.match(new RegExp(`<a class="${cls}"[^>]+>`))?.[0];
  assert.ok(tag, `Missing launch link for ${game.title}`);
  assert.ok(tag.includes(`href="${game.url.replaceAll('&', '&amp;')}"`));
  assert.match(tag, /target="_blank"/);
  assert.match(tag, /rel="[^"]*\bnoopener\b[^"]*"/);
  assert.match(tag, /aria-label="[^"]*opens in a new tab/);
}

test('every edition ships the current credited shelf with safe new-tab launches to the exact game or repository', () => {
  for (const [persona, file, first] of pages) {
    const page = read(file);
    assert.equal(lf(page), lf(renderShowcase(games, persona)), `Rebuild ${file} with npm run showcase:build.`);
    const cards = [...page.matchAll(/<article class="card"[^>]*>[\s\S]*?<\/article>/g)].map(m => m[0]);
    assert.equal(cards.length, games.length);
    for (const [i, game] of games.entries()) {
      const card = cards[i];
      assert.ok(card.includes(`id="game-${game.id}"`));
      assert.ok(card.includes(`href="https://github.com/${game.creator.handle}"`));
      checkNewTab(card, 'game-link', game);
      assert.ok(card.includes(game.kind === 'repository' ? '>View repository ' : '>Play game '));
    }
    if (first) checkNewTab(page, 'edition-launch', games.find(g => g.id === first));
    assert.doesNotMatch(page, /<a [^>]*href="#[^"]*"[^>]*target="_blank"/);
  }
});

test('audience links are real standalone pages even without JavaScript, and resolve under a nested Summit URL', () => {
  const summit = new URL('https://example.org/events/summit/games/');
  for (const [persona, file] of pages) {
    const page = read(file);
    assert.ok(page.includes(`data-lens="${persona}" aria-current="page"`));
    const links = [...page.matchAll(/<a href="([^"]+)" data-lens="([^"]+)"/g)];
    assert.equal(links.length, pages.length);
    for (const [, href, lens] of links) {
      const target = new URL(href, new URL(file, summit));
      const [, expected] = pages.find(([id]) => id === lens);
      assert.equal(target.pathname, new URL(expected, summit).pathname);
      assert.equal(target.searchParams.get('persona'), lens === 'all' ? null : lens);
      assert.ok(read(expected).includes(`data-persona="${lens}"`));
    }
  }
});

test('adding a game needs only inventory data, including a handle-only credit and an exact query URL', () => {
  const extra = {
    ...games[0], id: 'new-project', title: 'Port & Town', motif: undefined,
    url: 'https://example.org/game/?class&v=2', creator: { handle: 'new-maker' }
  };
  const page = renderShowcase([...games, extra]);
  assert.ok(page.includes(`Browse ${games.length + 1} games`));
  const card = page.slice(page.indexOf('id="game-new-project"'), page.lastIndexOf('</article>'));
  assert.match(card, /Port &amp; Town/);
  assert.match(card, /href="https:\/\/github\.com\/new-maker">@new-maker<\/a>/);
  assert.match(card, /href="https:\/\/example\.org\/game\/\?class&amp;v=2"/);
  assert.match(card, /href="#ink-globe"/);
});

test('ambiguous card anchors, uncredited projects and broken audience recommendations stop the build', () => {
  assert.throws(() => renderShowcase([...games, games[0]]), /unique.*slug/);
  assert.throws(() => renderShowcase([{ ...games[0], creator: {} }, ...games.slice(1)]), /creator/);
  assert.throws(() => renderShowcase(games.filter(g => g.id !== 'chokepoint')), /Risk Exchange.*missing game/);
});
