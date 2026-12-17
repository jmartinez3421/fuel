/**
 * Regenera las capturas del README (docs/img/*.png) desde la app real.
 *
 *   npm run dev                                   (en otra terminal)
 *   npm run capturas [-- http://localhost:5173/]
 *
 * Guarda un perfil de ejemplo en localStorage, recorre la app a 390×844 en
 * claro y en oscuro, recorta cada pantalla con esquinas redondeadas y monta
 * la imagen de cabecera (hero.png) con tres móviles.
 * Usa el Chrome instalado en el Mac, así no hay que descargar navegadores.
 * Con OUT=/otra/carpeta/ se guardan en otro sitio (para revisarlas antes).
 */
import { chromium } from 'playwright-core';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = process.argv[2] ?? 'http://localhost:5173/';
const OUT = process.env.OUT ?? fileURLToPath(new URL('../docs/img/', import.meta.url));
const RAW = await mkdtemp(join(tmpdir(), 'fuel-capturas-'));
const VIEWPORT = { width: 390, height: 844 };
const SCALE = 1.5;

/* ---------- datos de ejemplo ---------- */
const now = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => new Date(now.getTime() - n * 86400000);

const profile = {
  name: 'Jordi',
  sex: 'hombre',
  age: 30,
  heightCm: 180,
  weightKg: 78,
  bodyFatPct: null,
  goal: 'perder',
  pace: 'normal',
  workType: 'de_pie',
  sessions: [['tarde'], ['tarde'], [], ['tarde'], ['tarde'], ['manana'], []],
  trainingTypes: ['fuerza'],
  proteinPowder: true,
  mealsPerDay: [4, 4, 4, 4, 4, 4, 4],
  hasLactoseIntolerance: true,
  hasFructoseIntolerance: false,
  fructose: 'moderada',
  answers: { yogur: 'aveces', quesoCurado: 'bien', vasoLeche: 'no', ajoCebolla: 'no', trigo: 'no', legumbres: 'no', sinAzucar: 'nose' },
  allergies: [],
  dietStyle: 'omnivoro',
  foodPrefs: {},
  simpleDiet: false,
  budget: 'normal',
  batchDays: 2,
  kcalAdjust: 0,
  createdAt: daysAgo(40).toISOString(),
  updatedAt: now.toISOString(),
};

// Pesajes semanales; el último hace una semana, así toca revisión hoy.
const checkins = [
  [35, 79.6], [28, 79.3], [21, 78.7], [14, 78.5], [7, 78.0],
].map(([d, w]) => ({ date: iso(daysAgo(d)), weightKg: w, adherence: 'mayoria', energy: 4, hunger: 3, badFoods: [], kcalChange: 0 }));

const t = now.getTime();
const item = (name, quantity = 1) => ({ id: `i-${name}`, name, quantity, completed: false, createdAt: t });
const lists = [
  { id: 'mercadona', title: 'Mercadona', color: 'verde', createdAt: t, items: [] },
  { id: 'fruteria', title: 'Fruta y verdura', color: 'ambar', createdAt: t - 1, items: [] },
  { id: 'casa', title: 'Casa', color: 'azul', createdAt: t - 2, items: [item('Papel de cocina'), item('Lavavajillas')] },
];

const seed = {
  'CapacitorStorage.dietapp.profile': profile,
  'CapacitorStorage.dietapp.checkins': checkins,
  'CapacitorStorage.fuel.shop.lists': lists,
};

/* ---------- recorrido de la app ---------- */
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });

async function open(colorScheme) {
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: SCALE, colorScheme, reducedMotion: 'reduce', locale: 'es-ES' });
  await ctx.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.clear();
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
  }, seed);
  const page = await ctx.newPage();
  await page.goto(APP);
  await page.waitForSelector('.meal-head');
  // La primera carga genera la semana y lo avisa con un toast: se recarga para que no salga.
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForSelector('.meal-head');
  await settle(page);
  return page;
}

const settle = (page, ms = 700) => page.waitForTimeout(ms);
const shot = (page, name) => page.screenshot({ path: join(RAW, `${name}.png`) });
const tab = async (page, label) => {
  await page.locator('nav .tab', { hasText: label }).click();
  await settle(page);
};
/** Lleva un elemento a `offset` px del borde superior. */
const scrollTo = async (page, locator, offset) => {
  const top = await locator.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top - offset);
  await settle(page);
};
const mealCard = (page, name) => page.locator('.card', { has: page.locator('.meal-head', { hasText: name }) }).first();

// Claro
let page = await open('light');
await shot(page, 'dia');
await scrollTo(page, mealCard(page, 'Comida'), 12);
await shot(page, 'comida');
await mealCard(page, 'Comida').getByRole('button', { name: /Receta/ }).click();
await settle(page, 900);
await shot(page, 'receta');
await page.reload();
await page.waitForSelector('.meal-head');
await scrollTo(page, mealCard(page, 'Comida'), 12);
await mealCard(page, 'Comida').getByRole('button', { name: /Otra opción/ }).click();
await page.waitForSelector('.option-card');
await settle(page, 900);
await shot(page, 'otra-opcion');
await page.reload();
await page.waitForSelector('.meal-head');
await tab(page, 'Perfil');
await shot(page, 'perfil');
await tab(page, 'Semana');
await page.getByRole('button', { name: 'Lista de la compra' }).click();
await settle(page, 900);
await shot(page, 'lista-dieta');
await page.reload();
await page.waitForSelector('.meal-head');
await tab(page, 'Revisión');
await scrollTo(page, page.getByRole('button', { name: 'Ver resultado' }), 84);
await shot(page, 'tendencia');
await page.context().close();

// Oscuro
page = await open('dark');
await shot(page, 'dia-oscuro');
await tab(page, 'Semana');
await shot(page, 'semana');
await page.getByRole('button', { name: 'Lista de la compra' }).click();
await settle(page, 900);
// Pasa unos pocos alimentos (no toda la semana) y marca dos como comprados.
const pass = page.getByRole('button', { name: /^Pasar .+ a la lista$/ });
for (const i of [0, 3, 5, 9, 14, 20, 26, 31]) await pass.nth(i).click();
await page.getByRole('button', { name: 'Ver lista' }).click();
await settle(page);
// Marca dos como comprados (los comprados bajan al final de su grupo). Al abrir la
// lista puede no estar lista aún, así que se reintenta hasta que conste el cambio.
const pending = page.locator('.shop-item:not(.done)');
const done = page.locator('.shop-item.done');
for (let want = 1, tries = 0; want <= 2; tries++) {
  if (tries > 10) throw new Error('No se pudo marcar la lista como comprada');
  await pending.nth(want === 1 ? 0 : 1).click();
  await settle(page, 400);
  if ((await done.count()) >= want) want++;
}
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
await settle(page, 4500); // que se vayan los avisos
await shot(page, 'compra');
await page.context().close();

/* ---------- recorte y cabecera ---------- */
const dataUrl = async (name) => `data:image/png;base64,${(await readFile(join(RAW, `${name}.png`))).toString('base64')}`;
const framer = await (await browser.newContext({ deviceScaleFactor: SCALE })).newPage();

await mkdir(OUT, { recursive: true });
for (const name of ['dia', 'comida', 'receta', 'otra-opcion', 'perfil', 'lista-dieta', 'tendencia', 'dia-oscuro', 'semana', 'compra']) {
  await framer.setContent(
    `<style>body{margin:0;background:transparent}img{display:block;width:${VIEWPORT.width}px;border-radius:30px}</style><img src="${await dataUrl(name)}">`,
  );
  await framer.locator('img').screenshot({ path: join(OUT, `${name}.png`), omitBackground: true });
}

const hero = await (await browser.newContext({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 2 })).newPage();
const phone = (src, cls) => `<div class="phone ${cls}"><img src="${src}"></div>`;
await hero.setContent(`<style>
  body{margin:0;width:900px;height:500px;overflow:hidden;position:relative;
    background:radial-gradient(120% 90% at 50% 0%,#14805f 0%,#0e7a5f 35%,#0a5c47 100%)}
  .phone{position:absolute;background:#111317;padding:6px;border-radius:44px;box-shadow:0 24px 60px rgba(0,0,0,.35)}
  .phone img{display:block;width:100%;border-radius:38px}
  .side{width:197px;top:127px}
  .left{left:86px}.right{right:86px}
  .center{width:224px;left:50%;transform:translateX(-50%);top:43px}
</style>
${phone(await dataUrl('semana'), 'side left')}
${phone(await dataUrl('receta'), 'side right')}
${phone(await dataUrl('dia'), 'center')}`);
await hero.screenshot({ path: join(OUT, 'hero.png') });

await browser.close();
await rm(RAW, { recursive: true, force: true });
console.log('Capturas en', OUT);
