// Draws the app icons from the placeholder logo (src/ui/Logo.tsx). Run `node scripts/make-icons.mjs`
// after changing `mark`, and commit the pictures. When the real logo arrives, put its SVG in `mark`.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const DEEP = '#113C2B';
const LIME = '#D9EC7A';
const font = readFileSync('node_modules/@expo-google-fonts/syne/700Bold/Syne_700Bold.ttf').toString(
  'base64',
);
const mark = 'S';

/** `corner` and `letter` are shares of the size. Phones cut `square` icons to their own shape. */
const rounded = { corner: 0.25, letter: 0.6 };
const square = { corner: 0, letter: 0.55 };
const ICONS = [
  ['public/icons/icon-192.png', 192, rounded],
  ['public/icons/icon-512.png', 512, rounded],
  // Android may cut away everything outside the middle 80%.
  ['public/icons/icon-maskable-512.png', 512, { corner: 0, letter: 0.45 }],
  ['public/icons/apple-touch-icon.png', 180, square],
  ['assets/icon.png', 1024, square],
  ['assets/favicon.png', 48, rounded],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [path, size, { corner, letter }] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>
    @font-face { font-family: Syne; src: url(data:font/ttf;base64,${font}) }
    body { margin: 0; background: none }
    div { width: ${size}px; height: ${size}px; border-radius: ${size * corner}px; display: grid;
      place-items: center; background: ${DEEP}; color: ${LIME}; font: ${size * letter}px/1 Syne }
  </style><div>${mark}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, omitBackground: true });
}
await browser.close();
