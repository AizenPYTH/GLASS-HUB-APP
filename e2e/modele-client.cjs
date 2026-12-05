/**
 * « Quel est votre modèle ? — Je ne sais pas. » (base LOCALE, ADR 0020)
 * Le vendeur affiche un QR ; le « téléphone du client » (navigateur émulé : Samsung, iPhone,
 * Android inconnu, ordinateur) ouvre la page web construite par scripts/build/model-page.mjs ;
 * le modèle s'affiche sur les deux écrans, puis la recherche s'ouvre pré-remplie.
 *
 *   node e2e/modele-client.cjs <dossier-captures> <fichier-mot-de-passe-demo>
 */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const [outDir, pwFile] = process.argv.slice(2);
const APP = 'http://localhost:8081';
const PAGE_PORT = 8090;
const PAGE = `http://localhost:${PAGE_PORT}`;
const password = fs.readFileSync(pwFile, 'utf8').trim();
const results = [];
const log = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'OK    ' : 'ÉCHEC '} ${name}${detail ? ` — ${detail}` : ''}`);
};
const sql = (query) =>
  execFileSync('docker', ['exec', 'supabase_db_glasshub', 'psql', '-U', 'postgres', '-Atc', query], {
    encoding: 'utf8',
  }).trim();
const vis = (page, id) => page.locator(`[data-testid="${id}"]:visible`).first();
const shot = (page, name) => page.screenshot({ path: `${outDir}/${name}.png` });

const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function step(name, fn) {
  try {
    const detail = await fn();
    log(name, true, typeof detail === 'string' ? detail : '');
  } catch (e) {
    log(name, false, String(e.message || e).split('\n')[0]);
  }
}

/** Page web du client, servie localement comme sur Expo Hosting (un seul fichier). */
function servePage(dir) {
  const html = fs.readFileSync(path.join(dir, 'index.html'));
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/robots.txt')) {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('User-agent: *\nDisallow: /\n');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  return new Promise((resolve) => server.listen(PAGE_PORT, () => resolve(server)));
}

/** Téléphone Android émulé : le navigateur annonce le code fabricant comme Chrome le fait. */
async function androidPhone(browser, model) {
  const ctx = await browser.newContext({
    userAgent: ANDROID_UA,
    viewport: { width: 412, height: 860 },
    screen: { width: 412, height: 915 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setUserAgentOverride', {
    userAgent: ANDROID_UA,
    userAgentMetadata: {
      brands: [{ brand: 'Chromium', version: '131' }],
      fullVersion: '131.0.0.0',
      platform: 'Android',
      platformVersion: '14.0.0',
      architecture: '',
      model,
      mobile: true,
    },
  });
  return watch(ctx, page);
}

function watch(ctx, page) {
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  return { ctx, page };
}

async function newLookup(shopPage) {
  const before = Number(sql('select count(*) from public.model_lookups'));
  await vis(shopPage, 'tab-search').click();
  await vis(shopPage, 'search-model-qr').click();
  await vis(shopPage, 'model-waiting').waitFor({ timeout: 20000 });
  const after = Number(sql('select count(*) from public.model_lookups'));
  if (after !== before + 1) throw new Error(`${after - before} QR créés au lieu d'un`);
  return sql('select token from public.model_lookups order by created_at desc limit 1');
}

(async () => {
  const siteDir = path.join(outDir, 'site-modele');
  execFileSync('node', ['scripts/build/model-page.mjs', '--out', siteDir], { stdio: 'pipe' });
  const server = await servePage(siteDir);
  const browser = await chromium.launch();

  const shop = watch(
    ...(await (async () => {
      const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, locale: 'fr-FR' });
      return [ctx, await ctx.newPage()];
    })()),
  );
  const app = shop.page;
  await app.goto(`${APP}/sign-in`);
  await vis(app, 'sign-in-email').fill('employe@glasshub.test');
  await vis(app, 'sign-in-password').fill(password);
  await vis(app, 'sign-in-submit').click();
  await vis(app, 'tab-index').waitFor({ timeout: 30000 });

  let token = '';
  await step('Recherche : raccourci « le client ne connaît pas son modèle » (salarié)', async () => {
    await vis(app, 'tab-search').click();
    await vis(app, 'search-model-finder').waitFor({ timeout: 15000 });
    await vis(app, 'search-model-qr').waitFor();
  });

  await step('Un QR à usage unique s’affiche (jeton long, 15 minutes)', async () => {
    token = await newLookup(app);
    if (!/^[A-Za-z0-9_-]{24}$/.test(token)) throw new Error(`jeton ${token}`);
    await app.locator('[aria-label="QR code à scanner par le client pour trouver son modèle"]').first().waitFor();
    await shot(app, 'modele-01-qr');
  });

  await step('Samsung : la page affiche « Samsung Galaxy A54 5G » et l’envoie', async () => {
    const { ctx, page } = await androidPhone(browser, 'SM-A546B');
    await page.goto(`${PAGE}/?c=${token}`);
    await page.locator('#status.ok').waitFor({ timeout: 15000 });
    const model = await page.locator('#model').textContent();
    const code = await page.locator('#code').textContent();
    await shot(page, 'modele-02-client-samsung');
    if (page.errors.length) throw new Error(page.errors.join(' | '));
    await ctx.close();
    if (model !== 'Samsung Galaxy A54 5G' || !code.includes('SM-A546B')) throw new Error(`${model} ${code}`);
  });

  await step('… et l’écran du vendeur affiche le modèle aussitôt', async () => {
    await vis(app, 'model-result').waitFor({ timeout: 10000 });
    const name = await vis(app, 'model-result-name').textContent();
    await shot(app, 'modele-03-vendeur-resultat');
    if (name !== 'Samsung Galaxy A54 5G') throw new Error(name);
  });

  await step('« Voir les vitres » ouvre la recherche pré-remplie', async () => {
    await vis(app, 'model-see-results').click();
    await vis(app, 'search-input').waitFor({ timeout: 10000 });
    await app.waitForFunction(
      () => [...document.querySelectorAll('[data-testid="search-input"]')].some((el) => el.value === 'Galaxy A54'),
      null,
      { timeout: 10000 },
    );
    await shot(app, 'modele-04-recherche');
  });

  await step('Le QR utilisé ne peut plus être réécrit (page rechargée)', async () => {
    const { ctx, page } = await androidPhone(browser, 'SM-S928B');
    await page.goto(`${PAGE}/?c=${token}`);
    await page.locator('#status.error').waitFor({ timeout: 15000 });
    const status = await page.locator('#status').textContent();
    await ctx.close();
    if (!status.includes('déjà été envoyé')) throw new Error(status);
    const stored = sql(`select model_name from public.model_lookups where token = '${token}'`);
    if (stored !== 'Galaxy A54 5G') throw new Error(stored);
  });

  await step('iPhone : liste des modèles de même taille, le client choisit le sien', async () => {
    token = await newLookup(app);
    const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' });
    const { page } = watch(ctx, await ctx.newPage());
    await page.goto(`${PAGE}/?c=${token}`);
    await page.locator('.choice').first().waitFor({ timeout: 15000 });
    const choices = await page.locator('.choice').allTextContents();
    if (!choices.includes('iPhone 15 Pro') || choices.some((c) => !c.startsWith('iPhone'))) {
      throw new Error(choices.join(', '));
    }
    await shot(page, 'modele-05-client-iphone-choix');
    // Pendant ce temps, le vendeur voit « iPhone scanné » et les mêmes propositions.
    await vis(app, 'model-detected').waitFor({ timeout: 10000 });
    await shot(app, 'modele-06-vendeur-iphone-scanne');
    await page.getByRole('button', { name: 'iPhone 15 Pro', exact: true }).click();
    await page.locator('#status.ok').waitFor({ timeout: 15000 });
    await shot(page, 'modele-07-client-iphone-envoye');
    if (page.errors.length) throw new Error(page.errors.join(' | '));
    await ctx.close();
    await vis(app, 'model-result').waitFor({ timeout: 10000 });
    const name = await vis(app, 'model-result-name').textContent();
    if (name !== 'iPhone 15 Pro') throw new Error(name);
    return choices.join(', ');
  });

  await step('Android au code inconnu : le client tape son modèle, le vendeur le reçoit', async () => {
    await vis(app, 'model-new').click();
    await vis(app, 'model-waiting').waitFor({ timeout: 15000 });
    token = sql('select token from public.model_lookups order by created_at desc limit 1');
    const { ctx, page } = await androidPhone(browser, '2201117TG');
    await page.goto(`${PAGE}/?c=${token}`);
    await page.locator('#manual').waitFor({ timeout: 15000 });
    await vis(app, 'model-detected').waitFor({ timeout: 10000 });
    const detected = await vis(app, 'model-detected').textContent();
    if (!detected.includes('2201117TG')) throw new Error(detected);
    await page.locator('#manual-input').fill('Redmi Note 11');
    await page.locator('#manual-send').click();
    await page.locator('#status.ok').waitFor({ timeout: 15000 });
    await ctx.close();
    await vis(app, 'model-result').waitFor({ timeout: 10000 });
    const name = await vis(app, 'model-result-name').textContent();
    if (name !== 'Redmi Note 11') throw new Error(name);
  });

  await step('QR inventé ou expiré : message clair, le modèle reste affiché', async () => {
    const { ctx, page } = await androidPhone(browser, 'SM-A546B');
    await page.goto(`${PAGE}/?c=jetonInventeAAAAAAAAAAAA`);
    await page.locator('#status.error').waitFor({ timeout: 15000 });
    const status = await page.locator('#status').textContent();
    const model = await page.locator('#model').textContent();
    await ctx.close();
    if (!status.includes('expiré') || model !== 'Samsung Galaxy A54 5G') throw new Error(`${status} / ${model}`);
  });

  await step('QR imprimé (sans jeton) : le modèle s’affiche sur le téléphone du client', async () => {
    const { ctx, page } = await androidPhone(browser, 'SM-A546B');
    await page.goto(`${PAGE}/`);
    await page.locator('#status.ok').waitFor({ timeout: 15000 });
    const status = await page.locator('#status').textContent();
    await ctx.close();
    if (!status.includes('Montrez cet écran')) throw new Error(status);
  });

  await step('Ordinateur : invitation à ouvrir le lien sur le téléphone', async () => {
    const ctx = await browser.newContext({ userAgent: DESKTOP_UA, viewport: { width: 1280, height: 800 } });
    const { page } = watch(ctx, await ctx.newPage());
    await page.goto(`${PAGE}/`);
    await page.locator('#manual').waitFor({ timeout: 15000 });
    const model = await page.locator('#model').textContent();
    await ctx.close();
    if (!model.includes('téléphone')) throw new Error(model);
  });

  await step('Sécurité : page sans ressource externe, CSP stricte, aucune lecture sans compte', async () => {
    const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
    const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? '';
    if (!csp.includes("default-src 'none'") || !/script-src 'sha256-/.test(csp)) throw new Error(csp);
    if (/<script[^>]+src=|<link[^>]+href=/.test(html)) throw new Error('ressource externe');
    if (/sb_secret_|service_role/.test(html)) throw new Error('clé secrète dans la page');
    const key = /"publishableKey":"([^"]+)"/.exec(html)?.[1];
    const res = await fetch('http://127.0.0.1:54321/rest/v1/model_lookups?select=token', {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (res.status < 400) throw new Error(`lecture sans compte : ${res.status} ${await res.text()}`);
    return `lecture sans compte refusée (${res.status})`;
  });

  await step('Aucune erreur dans l’application', async () => {
    const errors = app.errors.filter((e) => !/favicon|Failed to load resource/.test(e));
    if (errors.length) throw new Error(errors.join(' | '));
  });

  await browser.close();
  server.close();
  const ok = results.filter(Boolean).length;
  console.log(`\n${ok}/${results.length} étapes réussies`);
  process.exit(ok === results.length ? 0 : 1);
})();
