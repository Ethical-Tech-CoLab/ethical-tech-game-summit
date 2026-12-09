import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function capturePreviews(chrome, pages) {
  const css = readFileSync(new URL('./showcase/social-preview.css', import.meta.url), 'utf8');
  const temp = mkdtempSync(join(tmpdir(), 'summit-social-'));
  try {
    const captures = pages.map(({ output, content, image, label }, i) => {
      const source = join(temp, `home-${i}.html`);
      const png = join(temp, `card-${i}.png`);
      // Reframe the real landing page in a temporary document; never change its visitor-facing CSS.
      writeFileSync(source, content.replace('<head>', `<head><base href="${new URL('.', output).href}">`)
        .replace('</head>', `<style>${css}\n:root { --audience: ${JSON.stringify(label)}; }</style></head>`));
      execFileSync(chrome, [
        '--headless', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
        '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=3000',
        `--user-data-dir=${join(temp, 'profile')}`, `--screenshot=${png}`, pathToFileURL(source).href
      ], { timeout: 60000, windowsHide: true });
      const bytes = readFileSync(png);
      if (bytes.toString('ascii', 1, 4) !== 'PNG' || bytes.readUInt32BE(16) !== 1200 || bytes.readUInt32BE(20) !== 630) {
        throw new Error(`Chrome did not capture a 1200 x 630 PNG for ${label}.`);
      }
      return { image, bytes };
    });
    for (const { image, bytes } of captures) {
      mkdirSync(new URL('.', image), { recursive: true });
      writeFileSync(image, bytes);
    }
    console.log(`Captured ${captures.length} local landing pages at 1200 x 630.`);
  } finally {
    rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
