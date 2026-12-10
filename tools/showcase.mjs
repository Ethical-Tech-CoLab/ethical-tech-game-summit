import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = new URL('../docs/games/', import.meta.url);
const site = new URL('https://ethical-tech-colab.github.io/ethical-tech-game-summit/games/');
const layout = readFileSync(new URL('./showcase.html', import.meta.url), 'utf8');
const headTemplate = readFileSync(new URL('./showcase/social-head.html', import.meta.url), 'utf8').trimEnd();
const editions = [
  {
    id: 'all', slug: 'open-table', label: 'Everyone', theme: 'Open Table', first: 'heads-of-supply',
    color: '#120c1a', guide: 'Table guide', figure: 'FIG.', shelf: 'The game shelf',
    imageAlt: 'Games in Ethical Tech: an illustrated trading board and the first game, Heads of Supply.',
    description: "Play the Ethical Tech Game Summit cohort's games about trade, technology and the people behind a supply chain. Choose a lens and take a turn.",
    intro: 'Student projects and a lab companion, credited to their makers. Pick any card; your lens suggests a starting point, not a reading order.'
  },
  {
    id: 'child', slug: 'map-quest', label: 'Young explorer', theme: 'Map Quest', first: 'risk-high-tech',
    color: '#201339', guide: 'Quest log', figure: 'ZONE', shelf: 'Choose a game', launch: 'Start your quest',
    imageAlt: 'Map Quest: a pixel-art trail connects a mine, port and shop. The first quest is RISK: High Tech.',
    description: 'Grab a co-pilot, roll the die and follow the pieces of a phone across the world in Map Quest.',
    intro: 'Each box is a different world made by someone at the Summit. Read the card with your co-pilot, then pick the one you want to explore.'
  },
  {
    id: 'ngo', slug: 'witness-desk', label: 'NGO', theme: 'Witness Desk', first: 'red-flag',
    color: '#153c34', guide: 'Field notes', figure: 'FILE', shelf: 'The case shelf', launch: 'Open the case',
    imageAlt: 'Witness Desk: a field dispatch asks whose account is missing beside an intake slip for RED FLAG: Port of Entry.',
    description: 'A civil-society field desk for thinking through whose account is missing from a supply-chain decision.',
    intro: 'The full cohort collection, including the lab companion. Choose a case, name an affected person and compare the evidence available to each role.'
  },
  {
    id: 'academic', slug: 'model-lab', label: 'Academic', theme: 'Model Lab', first: 'meridian-launch-year',
    color: '#41335c', guide: 'Seminar protocol', figure: 'EX.', shelf: 'Teaching collection', launch: 'Open the simulation',
    imageAlt: 'Model Lab: a seminar cover asks when a game result counts as evidence, featuring Meridian: The Launch Year.',
    description: 'Use the Model Lab seminar to distinguish a simulation result from a claim supported by case evidence.',
    intro: 'Select a second game to compare how its designer represents the same stakeholder, incentive or constraint.'
  },
  {
    id: 'trade', slug: 'risk-exchange', label: 'Trade practitioner', theme: 'Risk Exchange', first: 'chokepoint',
    color: '#142f49', guide: 'Decision memo', figure: 'REF.', shelf: 'Exercise register', launch: 'Launch exercise',
    imageAlt: 'Risk Exchange: a navy trade briefing asks which supplier constraint merits investment and recommends CHOKEPOINT.',
    description: 'A practitioner briefing on supplier exposure, mitigation spending and the evidence needed for a trade decision.',
    intro: 'Select an exercise by the decision your team needs to rehearse. Each entry identifies its author and a question for the debrief.'
  }
];

const motifs = new Set(['globe', 'die', 'port', 'network', 'calendar', 'board', 'assembly', 'chain', 'chip', 'lens']);
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const html = text => text.replace(/[&<>"']/g, char => entities[char]);
const twoDigits = number => String(number).padStart(2, '0');

function validate(games) {
  if (!Array.isArray(games) || !games.length) throw new Error('The game inventory must be a non-empty array.');
  const ids = new Set(), urls = new Set();
  for (const [i, game] of games.entries()) {
    if (!game || typeof game.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(game.id) || ids.has(game.id)) {
      throw new Error(`Game ${i + 1} needs a unique, lowercase slug.`);
    }
    for (const key of ['title', 'format', 'decision', 'question', 'url']) {
      if (typeof game[key] !== 'string' || !game[key].trim()) throw new Error(`${game.id}: missing ${key}.`);
    }
    if (typeof game.creator?.handle !== 'string' || !/^[a-z\d]+(?:-[a-z\d]+)*$/i.test(game.creator.handle)
      || (game.creator.name !== undefined && (typeof game.creator.name !== 'string' || !game.creator.name.trim()))) {
      throw new Error(`${game.id}: give the creator's public handle and, optionally, a display name.`);
    }
    const url = new URL(game.url);
    if (url.protocol !== 'https:' || url.username || url.password || urls.has(url.href)) {
      throw new Error(`${game.id}: expected a unique public HTTPS destination.`);
    }
    if (!['play', 'repository'].includes(game.kind)) throw new Error(`${game.id}: kind must be play or repository.`);
    if (game.motif !== undefined && !motifs.has(game.motif)) throw new Error(`${game.id}: unknown poster motif.`);
    ids.add(game.id);
    urls.add(url.href);
  }
  for (const edition of editions) {
    if (!ids.has(edition.first)) throw new Error(`The ${edition.theme} edition refers to missing game "${edition.first}".`);
  }
}

function credit({ handle, name }) {
  return `<span class="credit">Creator: <a href="https://github.com/${handle}">${html(name ?? `@${handle}`)}</a></span>`;
}

function launch(game, css = 'game-link', label = game.kind === 'play' ? 'Play game' : 'View repository') {
  const action = html(label);
  return `<a class="${css}" href="${html(game.url)}" target="_blank" rel="noopener noreferrer" title="Opens in a new tab" aria-label="${action}: ${html(game.title)} (opens in a new tab)">${action} <span aria-hidden="true">&#8599;</span></a>`;
}

function card(game, i, edition) {
  const title = html(game.title), motif = game.motif ?? 'globe';
  return `<li><article class="card" id="game-${game.id}" aria-labelledby="title-${game.id}">
    <div class="poster" data-motif="${motif}" aria-hidden="true">
      <span class="figure-no">${edition.figure}<b>${twoDigits(i + 1)}</b></span>
      <svg viewBox="0 0 100 70"><use href="#ink-${motif}"></use></svg>
    </div>
    <div class="card-body">
      <p class="eyebrow">${html(game.format)}</p>
      <h3 id="title-${game.id}">${title}</h3>
      ${credit(game.creator)}
      <p class="decision">${html(game.decision)}</p>
      <details><summary>After your turn</summary><p>${html(game.question)}</p></details>
      ${launch(game)}
    </div>
  </article></li>`;
}

const pagePath = edition => edition.id === 'all' ? 'index.html' : `${edition.slug}/index.html`;
const shareUrl = edition => new URL('.', new URL(pagePath(edition), site)).href;
const imagePath = edition => `social/${edition.slug}.png`;

function shareCards() {
  const cards = editions.filter(e => e.id !== 'all').map(e => `<li>
    <img src="./${imagePath(e)}" width="1200" height="630" loading="lazy" alt="${html(e.imageAlt)}">
    <div><h3>${html(e.theme)}</h3><span>${html(e.label)}</span></div>
    <a href="${shareUrl(e)}" aria-label="Share link for ${html(e.theme)}">Share link</a>
    <a href="./${imagePath(e)}" download aria-label="Download ${html(e.theme)} preview as PNG">Download PNG</a>
  </li>`);
  return `<details class="share-cards" id="share-cards">
    <summary>Share a persona preview</summary>
    <p>Right-click or press and hold a share link to copy it for a post, or download the image to attach yourself.</p>
    <ul>${cards.join('\n')}</ul>
  </details>`;
}

function fill(template, slots) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(slots, key)) throw new Error(`Unknown showcase slot "${key}".`);
    return slots[key];
  });
}

function socialHead(edition) {
  return fill(headTemplate, {
    title: edition.id === 'all' ? 'Games in Ethical Tech' : html(edition.theme),
    description: html(edition.description), canonical: shareUrl(edition),
    image: new URL(imagePath(edition), site).href, imageAlt: html(edition.imageAlt)
  });
}

export function renderShowcase(games, persona = 'all') {
  validate(games);
  const edition = editions.find(e => e.id === persona);
  if (!edition) throw new Error(`Unknown showcase persona "${persona}".`);
  const neutral = persona === 'all';
  const base = neutral ? './' : '../';
  const first = games.find(g => g.id === edition.first);
  const playable = games.filter(g => g.kind === 'play').length;
  const repos = games.length - playable;
  const links = editions.map(e => {
    const url = `${base}${pagePath(e)}${e.id === 'all' ? '' : `?persona=${e.id}`}`;
    return `<a href="${url}" data-lens="${e.id}"${e === edition ? ' aria-current="page"' : ''}>${html(e.label)}</a>`;
  });
  const nav = `<nav class="lens-nav" aria-labelledby="lens-label"><p class="eyebrow" id="lens-label">Choose your lens</p><div class="lens-options">${links.join('\n')}</div></nav>`;
  const formats = [
    playable ? `${playable} playable ${playable === 1 ? 'link' : 'links'}` : '',
    repos ? `${repos} ${repos === 1 ? 'repository' : 'repositories'}` : ''
  ].filter(Boolean).join(' / ');
  const collection = `<section id="collection" aria-labelledby="shelf-title" class="collection">
    <p class="eyebrow section-number">01 / Cohort collection</p>
    <div class="section-heading"><h2 id="shelf-title">${edition.shelf}</h2><span class="count">${formats}</span></div>
    <p class="section-intro">${html(edition.intro)}${neutral ? ' With younger players, check the <a href="#facilitator-note">topic note</a> first.' : ''}</p>
    <ol class="shelf">${games.map((game, i) => card(game, i, edition)).join('\n')}</ol>
  </section>`;
  const template = readFileSync(new URL(`./showcase/${edition.slug}.html`, import.meta.url), 'utf8');
  const main = fill(template, {
    base, nav, collection, shareCards: neutral ? shareCards() : '', count: String(games.length), firstTitle: html(first.title),
    firstId: first.id, credit: credit(first.creator), launch: launch(first, 'edition-launch', edition.launch)
  });
  return fill(layout, {
    base, main, persona, color: edition.color, socialHead: socialHead(edition), guide: edition.guide,
    styles: neutral ? '' : `\n  <link rel="stylesheet" href="${base}editions.css">`,
    home: neutral ? '' : `<a href="${base}index.html">Open Table</a>`
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 2 && args[0] === '--previews')) {
    throw new Error('Usage: node tools/showcase.mjs [--previews <Chrome executable>]');
  }
  const games = JSON.parse(readFileSync(new URL('games.json', publicDir), 'utf8'));
  const pages = editions.map(e => ({
    output: new URL(pagePath(e), publicDir), content: renderShowcase(games, e.id),
    image: new URL(imagePath(e), publicDir), label: e.label
  }));
  for (const { output, content } of pages) {
    mkdirSync(new URL('.', output), { recursive: true });
    writeFileSync(output, content);
  }
  const redirect = readFileSync(new URL('./showcase/summit-root.html', import.meta.url), 'utf8');
  writeFileSync(new URL('../index.html', publicDir), fill(redirect, { socialHead: socialHead(editions[0]) }));
  console.log(`Built ${pages.length} showcase pages from ${games.length} game cards in ${fileURLToPath(publicDir)}`);
  if (args.length) {
    const { capturePreviews } = await import('./showcase-previews.mjs');
    capturePreviews(args[1], pages);
  }
}
