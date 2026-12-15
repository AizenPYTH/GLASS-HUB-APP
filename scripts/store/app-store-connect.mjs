#!/usr/bin/env node
// Remplit la fiche App Store de GlassHub Pro par l'API App Store Connect, et peut la soumettre
// à la vérification d'Apple. Lancé par le workflow « App Store Connect » (docs/app-store.md).
//
//   node scripts/store/app-store-connect.mjs --mode verifier|remplir|soumettre [--build 23] [--territoires FRA,BEL]
//
// - verifier  : lit l'état de la fiche, ne modifie rien.
// - remplir   : textes, catégories, âge, droits, prix gratuit, disponibilité, informations pour la
//               vérification, captures, build, publication manuelle. Ne soumet rien.
// - soumettre : remplir, puis soumission à la vérification (jamais de mise en vente : la
//               publication reste manuelle, après acceptation, depuis App Store Connect).
//
// Secrets (variables d'environnement, jamais dans le dépôt ni dans le journal) :
//   ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY (contenu du fichier .p8)
//   ASC_REVIEW : JSON { copyright, contactFirstName, contactLastName, contactPhone, contactEmail,
//                       demoAccountName, demoAccountPassword } (requis pour remplir et soumettre)
//
// La fiche publique (textes, captures) vient de store/fiche-app-store.json et store/captures/.

import { Buffer } from 'node:buffer';
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const say = (line) => process.stdout.write(`${line}\n`);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const API = (process.env.ASC_API_BASE || 'https://api.appstoreconnect.apple.com').replace(
  /\/$/,
  '',
);
const EDITABLE = new Set([
  'PREPARE_FOR_SUBMISSION',
  'DEVELOPER_REJECTED',
  'REJECTED',
  'METADATA_REJECTED',
  'INVALID_BINARY',
]);
/** Version acceptée par Apple : en attente de publication ou déjà en ligne. */
const ACCEPTED = new Set([
  'ACCEPTED',
  'PENDING_DEVELOPER_RELEASE',
  'PENDING_APPLE_RELEASE',
  'PROCESSING_FOR_DISTRIBUTION',
  'READY_FOR_DISTRIBUTION',
  'READY_FOR_SALE',
]);
const LIVE = new Set(['READY_FOR_DISTRIBUTION', 'READY_FOR_SALE']);
const REVIEW_KEYS = [
  'copyright',
  'contactFirstName',
  'contactLastName',
  'contactPhone',
  'contactEmail',
  'demoAccountName',
  'demoAccountPassword',
];

// ---------------------------------------------------------------------------------------------
// Arguments, secrets

export function parseArgs(argv) {
  const out = { mode: 'verifier', build: '', territoires: 'FRA' };
  for (let i = 0; i < argv.length; i += 1) {
    const [k, v] = [argv[i], argv[i + 1]];
    if (k === '--mode') out.mode = v;
    else if (k === '--build') out.build = v ?? '';
    else if (k === '--territoires') out.territoires = v ?? 'FRA';
    else continue;
    i += 1;
  }
  if (!['verifier', 'remplir', 'soumettre'].includes(out.mode)) {
    throw new Error(`Mode inconnu : ${out.mode} (verifier, remplir ou soumettre)`);
  }
  out.build = String(out.build || '').trim();
  if (out.build && !/^\d+$/.test(out.build))
    throw new Error('--build : numéro de build attendu (ex. 23)');
  out.territories = String(out.territoires || 'FRA')
    .split(',')
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  if (!out.territories.length || out.territories.some((t) => !/^[A-Z]{3}$/.test(t))) {
    throw new Error(
      '--territoires : codes pays à 3 lettres séparés par des virgules (ex. FRA,BEL)',
    );
  }
  return out;
}

/** Masque une valeur dans le journal GitHub Actions (dépôt public). */
function mask(value) {
  if (process.env.GITHUB_ACTIONS === 'true' && value) {
    for (const line of String(value).split('\n')) if (line.trim()) say(`::add-mask::${line}`);
  }
}

export function readReview(raw) {
  if (!raw) throw new Error('Secret ASC_REVIEW manquant (voir docs/app-store.md)');
  let review;
  try {
    review = JSON.parse(raw);
  } catch {
    throw new Error('Secret ASC_REVIEW : JSON invalide');
  }
  const missing = REVIEW_KEYS.filter((k) => !String(review[k] ?? '').trim());
  if (missing.length)
    throw new Error(`Secret ASC_REVIEW : champs manquants : ${missing.join(', ')}`);
  for (const k of REVIEW_KEYS) mask(review[k]);
  return review;
}

// ---------------------------------------------------------------------------------------------
// Jeton (ES256, 20 minutes au plus)

export function makeToken({ keyId, issuerId, privateKey, now = Math.floor(Date.now() / 1000) }) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const head = b64({ alg: 'ES256', kid: keyId, typ: 'JWT' });
  const body = b64({ iss: issuerId, iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1' });
  const key = createPrivateKey(privateKey.replace(/\\n/g, '\n'));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

// ---------------------------------------------------------------------------------------------
// Client

export function makeClient({ keyId, issuerId, privateKey, fetchImpl = fetch }) {
  let token = '';
  let tokenAt = 0;
  const auth = () => {
    const now = Math.floor(Date.now() / 1000);
    if (!token || now - tokenAt > 10 * 60) {
      token = makeToken({ keyId, issuerId, privateKey, now });
      tokenAt = now;
    }
    return token;
  };
  async function api(method, url, body, { allow404 = false } = {}) {
    const res = await fetchImpl(url.startsWith('http') ? url : `${API}${url}`, {
      method,
      headers: { Authorization: `Bearer ${auth()}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (allow404 && res.status === 404) return null;
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const errors = json.errors ?? [];
      const detail = errors
        .slice(0, 3)
        .map((e) => [e.code, e.title, e.detail, e.source?.pointer].filter(Boolean).join(' · '))
        .join(' | ');
      const more = errors.length > 3 ? ` (+${errors.length - 3} autres)` : '';
      // Apple met la vraie raison d'un refus de soumission dans meta.associatedErrors.
      const associated = [
        ...new Set(
          errors.flatMap((e) =>
            Object.entries(e.meta?.associatedErrors ?? {}).flatMap(([where, list]) =>
              (list ?? []).map(
                (x) => `${[x.code, x.detail ?? x.title].filter(Boolean).join(' · ')} (${where})`,
              ),
            ),
          ),
        ),
      ];
      const assoc = associated.length
        ? `\n      Détails Apple :\n      - ${associated.slice(0, 20).join('\n      - ')}`
        : '';
      const err = new Error(
        `${method} ${url.split('?')[0]} → ${res.status} ${detail || text.slice(0, 300)}${more}${assoc}`,
      );
      err.status = res.status;
      err.errors = errors;
      throw err;
    }
    return json;
  }
  return { api, fetchImpl };
}

const rel = (type, id) => ({ data: { type, id } });

// ---------------------------------------------------------------------------------------------
// Étapes

export async function run({ args, env, fiche, screenshots, client, log = say }) {
  const { api, fetchImpl } = client;
  const report = [];
  const note = (step, state, detail = '') => {
    report.push({ step, state, detail });
    log(
      `${state === 'ok' ? '✅' : state === 'todo' ? '⏳' : state === 'warn' ? '⚠️' : '❌'} ${step}${detail ? ` — ${detail}` : ''}`,
    );
  };
  const write = args.mode !== 'verifier';
  const review = write ? readReview(env.ASC_REVIEW) : null;
  let failures = 0;
  const step = async (name, fn) => {
    try {
      await fn();
    } catch (e) {
      failures += 1;
      note(name, 'fail', e.message);
    }
  };

  // Application
  const apps = await api(
    'GET',
    `/v1/apps?filter[bundleId]=${encodeURIComponent(fiche.bundleId)}&limit=5`,
  );
  const app = apps.data?.find((a) => a.attributes?.bundleId === fiche.bundleId);
  if (!app) throw new Error(`Application ${fiche.bundleId} introuvable dans App Store Connect`);
  note(
    'Application',
    'ok',
    `${app.attributes.name} (${app.id}), langue principale ${app.attributes.primaryLocale}`,
  );
  if (app.attributes.primaryLocale !== fiche.locale) {
    note(
      'Langue principale',
      'fail',
      `${app.attributes.primaryLocale} au lieu de ${fiche.locale} : à changer dans App Store Connect › Informations sur l’app`,
    );
    failures += 1;
    if (write) return finish();
  }

  // Version
  const versions = await api(
    'GET',
    `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=50`,
  );
  const stateOf = (v) => v.attributes.appVersionState ?? v.attributes.appStoreState;
  let version = versions.data.find((v) => v.attributes.versionString === fiche.version);
  const editable = versions.data.find((v) => EDITABLE.has(stateOf(v)));
  if (!version && editable && write) {
    const r = await api('PATCH', `/v1/appStoreVersions/${editable.id}`, {
      data: {
        type: 'appStoreVersions',
        id: editable.id,
        attributes: { versionString: fiche.version },
      },
    });
    version = r.data;
    note('Version', 'ok', `${editable.attributes.versionString} renommée en ${fiche.version}`);
  } else if (!version && write) {
    const r = await api('POST', '/v1/appStoreVersions', {
      data: {
        type: 'appStoreVersions',
        attributes: {
          platform: 'IOS',
          versionString: fiche.version,
          releaseType: fiche.releaseType,
        },
        relationships: { app: rel('apps', app.id) },
      },
    });
    version = r.data;
    note('Version', 'ok', `${fiche.version} créée`);
  }
  if (!version && editable) {
    // Lecture seule : on lit la version créée par Apple (souvent « 1.0 »), renommée au remplissage.
    version = editable;
    note(
      'Version',
      'todo',
      `${editable.attributes.versionString} sera renommée en ${fiche.version}`,
    );
  }
  if (!version) {
    note('Version', 'todo', `aucune version éditable (${fiche.version} sera créée au remplissage)`);
    return finish();
  }
  const vState = stateOf(version);
  note(
    'Version',
    EDITABLE.has(vState) ? 'ok' : 'warn',
    `${version.attributes.versionString} : ${vState}`,
  );
  if (write && !EDITABLE.has(vState)) {
    note('Modification', 'fail', `version ${fiche.version} non modifiable (état ${vState})`);
    failures += 1;
    return finish();
  }

  if (write) {
    await step('Publication manuelle et copyright', async () => {
      await api('PATCH', `/v1/appStoreVersions/${version.id}`, {
        data: {
          type: 'appStoreVersions',
          id: version.id,
          attributes: { releaseType: fiche.releaseType, copyright: review.copyright },
        },
      });
      note('Publication manuelle et copyright', 'ok');
    });
  } else {
    note(
      'Publication',
      version.attributes.releaseType === fiche.releaseType ? 'ok' : 'todo',
      version.attributes.releaseType ?? 'non définie',
    );
    note(
      'Copyright',
      version.attributes.copyright ? 'ok' : 'todo',
      version.attributes.copyright ? 'renseigné' : 'vide',
    );
  }

  // Textes de la version
  let versionLocId = null;
  await step('Textes de la fiche', async () => {
    const locs = await api(
      'GET',
      `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=50`,
    );
    let loc = locs.data.find((l) => l.attributes.locale === fiche.locale);
    const want = fiche.versionLocalization;
    if (!write) {
      const a = loc?.attributes ?? {};
      const same = Object.keys(want).filter((k) => (a[k] ?? '') === want[k]);
      note(
        'Textes de la fiche',
        same.length === Object.keys(want).length ? 'ok' : 'todo',
        `${same.length}/${Object.keys(want).length} à jour`,
      );
      versionLocId = loc?.id ?? null;
      return;
    }
    if (loc) {
      const r = await api('PATCH', `/v1/appStoreVersionLocalizations/${loc.id}`, {
        data: { type: 'appStoreVersionLocalizations', id: loc.id, attributes: want },
      });
      loc = r.data;
    } else {
      const r = await api('POST', '/v1/appStoreVersionLocalizations', {
        data: {
          type: 'appStoreVersionLocalizations',
          attributes: { locale: fiche.locale, ...want },
          relationships: { appStoreVersion: rel('appStoreVersions', version.id) },
        },
      });
      loc = r.data;
    }
    versionLocId = loc.id;
    note('Textes de la fiche', 'ok', 'description, mots-clés, texte promotionnel, assistance');
  });
  // Informations sur l'app : sous-titre, confidentialité, catégories, âge
  const infos = await api('GET', `/v1/apps/${app.id}/appInfos?limit=10`);
  const infoState = (i) => i.attributes.state ?? i.attributes.appStoreState;
  const info =
    infos.data.find(
      (i) =>
        !['READY_FOR_DISTRIBUTION', 'READY_FOR_SALE', 'REPLACED_WITH_NEW_INFO'].includes(
          infoState(i),
        ),
    ) ?? infos.data[0];

  await step('Sous-titre et confidentialité', async () => {
    const locs = await api('GET', `/v1/appInfos/${info.id}/appInfoLocalizations?limit=50`);
    const loc = locs.data.find((l) => l.attributes.locale === fiche.locale);
    const want = fiche.appInfo;
    if (!write) {
      const a = loc?.attributes ?? {};
      const same = Object.keys(want).filter((k) => (a[k] ?? '') === want[k]);
      note(
        'Sous-titre et confidentialité',
        same.length === Object.keys(want).length ? 'ok' : 'todo',
        `${same.length}/${Object.keys(want).length} à jour`,
      );
      return;
    }
    if (loc) {
      await api('PATCH', `/v1/appInfoLocalizations/${loc.id}`, {
        data: { type: 'appInfoLocalizations', id: loc.id, attributes: want },
      });
    } else {
      await api('POST', '/v1/appInfoLocalizations', {
        data: {
          type: 'appInfoLocalizations',
          attributes: { locale: fiche.locale, name: app.attributes.name, ...want },
          relationships: { appInfo: rel('appInfos', info.id) },
        },
      });
    }
    note('Sous-titre et confidentialité', 'ok');
  });

  await step('Catégories', async () => {
    const cur = await api(
      'GET',
      `/v1/appInfos/${info.id}?include=primaryCategory,secondaryCategory`,
    );
    const p = cur.data.relationships?.primaryCategory?.data?.id ?? null;
    const s = cur.data.relationships?.secondaryCategory?.data?.id ?? null;
    if (p === fiche.primaryCategory && s === fiche.secondaryCategory) {
      note('Catégories', 'ok', `${p} / ${s}`);
      return;
    }
    if (!write) {
      note('Catégories', 'todo', `${p ?? 'aucune'} / ${s ?? 'aucune'}`);
      return;
    }
    await api('PATCH', `/v1/appInfos/${info.id}`, {
      data: {
        type: 'appInfos',
        id: info.id,
        relationships: {
          primaryCategory: rel('appCategories', fiche.primaryCategory),
          secondaryCategory: rel('appCategories', fiche.secondaryCategory),
        },
      },
    });
    note('Catégories', 'ok', `${fiche.primaryCategory} / ${fiche.secondaryCategory}`);
  });

  await step('Classification par âge', async () => {
    const decl = await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`);
    const attrs = decl.data.attributes ?? {};
    const patch = {};
    for (const k of fiche.ageRating.none) if (k in attrs && attrs[k] !== 'NONE') patch[k] = 'NONE';
    for (const k of fiche.ageRating.false) if (k in attrs && attrs[k] !== false) patch[k] = false;
    const known = new Set([
      ...fiche.ageRating.none,
      ...fiche.ageRating.false,
      ...(fiche.ageRating.ignore ?? []),
    ]);
    const unknownNull = Object.keys(attrs).filter((k) => attrs[k] === null && !known.has(k));
    const extra = unknownNull.length
      ? ` ; questions non prévues restées vides : ${unknownNull.join(', ')}`
      : '';
    if (!Object.keys(patch).length) {
      note('Classification par âge', 'ok', `déjà « aucun » partout${extra}`);
      return;
    }
    if (!write) {
      note(
        'Classification par âge',
        'todo',
        `${Object.keys(patch).length} réponses à donner${extra}`,
      );
      return;
    }
    // Apple ajoute régulièrement des questions : si le type supposé d'une réponse est refusé
    // (booléen au lieu de « NONE » ou l'inverse), on l'adapte d'après l'erreur et on réessaie.
    const adjusted = [];
    for (let i = 0; ; i += 1) {
      try {
        await api('PATCH', `/v1/ageRatingDeclarations/${decl.data.id}`, {
          data: { type: 'ageRatingDeclarations', id: decl.data.id, attributes: patch },
        });
        break;
      } catch (e) {
        const bad = (e.errors ?? [])
          .map((x) => x.source?.pointer?.split('/').pop())
          .filter((k) => k && k in patch);
        if (e.status !== 409 || !bad.length || i >= 5) throw e;
        for (const k of bad) {
          // Refusée sous les deux formes : la question reste à remplir à la main.
          if (adjusted.includes(k)) delete patch[k];
          else patch[k] = patch[k] === false ? 'NONE' : false;
          adjusted.push(k);
        }
      }
    }
    const fixed = adjusted.length ? ` ; type adapté : ${[...new Set(adjusted)].join(', ')}` : '';
    note(
      'Classification par âge',
      unknownNull.length ? 'warn' : 'ok',
      `${Object.keys(patch).length} réponses « non »${fixed}${extra}`,
    );
  });

  await step('Droits sur le contenu', async () => {
    const cur = app.attributes.contentRightsDeclaration ?? null;
    if (cur === fiche.contentRightsDeclaration) return note('Droits sur le contenu', 'ok', cur);
    if (!write) return note('Droits sur le contenu', 'todo', cur ?? 'non déclaré');
    await api('PATCH', `/v1/apps/${app.id}`, {
      data: {
        type: 'apps',
        id: app.id,
        attributes: { contentRightsDeclaration: fiche.contentRightsDeclaration },
      },
    });
    note('Droits sur le contenu', 'ok', fiche.contentRightsDeclaration);
  });

  // Prix (gratuit) et disponibilité
  await step('Prix', async () => {
    const sched = await api(
      'GET',
      `/v1/apps/${app.id}/appPriceSchedule?include=manualPrices`,
      null,
      { allow404: true },
    );
    const hasPrice = Boolean(
      sched?.data &&
      (sched.included?.length || sched.data.relationships?.manualPrices?.data?.length),
    );
    if (hasPrice)
      return note('Prix', 'ok', 'déjà défini (vérifier « Gratuit » dans App Store Connect)');
    if (!write) return note('Prix', 'todo', 'non défini');
    const points = await api(
      'GET',
      `/v1/apps/${app.id}/appPricePoints?filter[territory]=${fiche.priceTerritory}&limit=200`,
    );
    const free = points.data.find((p) => Number(p.attributes.customerPrice) === 0);
    if (!free) throw new Error('point de prix gratuit introuvable');
    await api('POST', '/v1/appPriceSchedules', {
      data: {
        type: 'appPriceSchedules',
        relationships: {
          app: rel('apps', app.id),
          baseTerritory: rel('territories', fiche.priceTerritory),
          manualPrices: { data: [{ type: 'appPrices', id: '${prix-gratuit}' }] },
        },
      },
      included: [
        {
          type: 'appPrices',
          id: '${prix-gratuit}',
          attributes: { startDate: null },
          relationships: { appPricePoint: rel('appPricePoints', free.id) },
        },
      ],
    });
    note('Prix', 'ok', 'gratuit');
  });

  await step('Disponibilité', async () => {
    const avail = await api('GET', `/v1/apps/${app.id}/appAvailabilityV2`, null, {
      allow404: true,
    });
    if (avail?.data) return note('Disponibilité', 'ok', 'déjà définie (inchangée)');
    if (!write) return note('Disponibilité', 'todo', 'non définie');
    // Apple exige la liste complète des pays, chacun marqué disponible ou non.
    const all = (await api('GET', '/v1/territories?limit=200')).data.map((t) => t.id);
    const unknown = args.territories.filter((t) => !all.includes(t));
    if (unknown.length) throw new Error(`pays inconnus d’Apple : ${unknown.join(', ')}`);
    await api('POST', '/v2/appAvailabilities', {
      data: {
        type: 'appAvailabilities',
        attributes: { availableInNewTerritories: false },
        relationships: {
          app: rel('apps', app.id),
          territoryAvailabilities: {
            data: all.map((t) => ({ type: 'territoryAvailabilities', id: `\${${t}}` })),
          },
        },
      },
      included: all.map((t) => ({
        type: 'territoryAvailabilities',
        id: `\${${t}}`,
        attributes: args.territories.includes(t)
          ? { available: true, preOrderEnabled: false, releaseDate: null }
          : { available: false },
        relationships: { territory: rel('territories', t) },
      })),
    });
    note('Disponibilité', 'ok', args.territories.join(', '));
  });

  // Informations pour la vérification
  await step('Informations pour la vérification', async () => {
    const cur = await api('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`, null, {
      allow404: true,
    });
    const detail = cur?.data ?? null;
    if (!write) {
      const a = detail?.attributes ?? {};
      const contact = Boolean(
        a.contactFirstName && a.contactLastName && a.contactPhone && a.contactEmail,
      );
      const demo = Boolean(a.demoAccountName && a.demoAccountPassword);
      const notes = (a.notes ?? '') === fiche.reviewNotes;
      note(
        'Informations pour la vérification',
        contact && demo && notes ? 'ok' : 'todo',
        `contact ${contact ? 'oui' : 'non'}, compte démo ${demo ? 'oui' : 'non'}, notes ${notes ? 'à jour' : 'à mettre'}`,
      );
      return;
    }
    const attributes = {
      contactFirstName: review.contactFirstName,
      contactLastName: review.contactLastName,
      contactPhone: review.contactPhone,
      contactEmail: review.contactEmail,
      demoAccountName: review.demoAccountName,
      demoAccountPassword: review.demoAccountPassword,
      demoAccountRequired: true,
      notes: fiche.reviewNotes,
    };
    if (detail) {
      await api('PATCH', `/v1/appStoreReviewDetails/${detail.id}`, {
        data: { type: 'appStoreReviewDetails', id: detail.id, attributes },
      });
    } else {
      await api('POST', '/v1/appStoreReviewDetails', {
        data: {
          type: 'appStoreReviewDetails',
          attributes,
          relationships: { appStoreVersion: rel('appStoreVersions', version.id) },
        },
      });
    }
    note('Informations pour la vérification', 'ok', 'contact, compte démo, notes');
  });

  // Captures
  await step('Captures', async () => {
    if (!versionLocId) return note('Captures', 'todo', 'textes de la fiche absents');
    const sets = await api(
      'GET',
      `/v1/appStoreVersionLocalizations/${versionLocId}/appScreenshotSets?limit=50`,
    );
    let set = sets.data.find(
      (s) => s.attributes.screenshotDisplayType === fiche.screenshotDisplayType,
    );
    const existing = set
      ? (await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots?limit=50`)).data
      : [];
    const names = existing.map((s) => s.attributes.fileName);
    const complete = existing.every((s) => s.attributes.assetDeliveryState?.state === 'COMPLETE');
    const same =
      complete &&
      names.length === screenshots.length &&
      screenshots.every(
        (f, i) => names[i] === f.name && existing[i].attributes.fileSize === f.data.length,
      );
    if (same) return note('Captures', 'ok', `${names.length} déjà en ligne`);
    if (!write)
      return note(
        'Captures',
        'todo',
        `${names.length} en ligne, ${screenshots.length} prêtes dans le dépôt`,
      );
    if (!set) {
      set = (
        await api('POST', '/v1/appScreenshotSets', {
          data: {
            type: 'appScreenshotSets',
            attributes: { screenshotDisplayType: fiche.screenshotDisplayType },
            relationships: {
              appStoreVersionLocalization: rel('appStoreVersionLocalizations', versionLocId),
            },
          },
        })
      ).data;
    }
    for (const s of existing) await api('DELETE', `/v1/appScreenshots/${s.id}`);
    for (const f of screenshots) {
      const shot = (
        await api('POST', '/v1/appScreenshots', {
          data: {
            type: 'appScreenshots',
            attributes: { fileName: f.name, fileSize: f.data.length },
            relationships: { appScreenshotSet: rel('appScreenshotSets', set.id) },
          },
        })
      ).data;
      for (const op of shot.attributes.uploadOperations ?? []) {
        const res = await fetchImpl(op.url, {
          method: op.method,
          headers: Object.fromEntries((op.requestHeaders ?? []).map((h) => [h.name, h.value])),
          body: f.data.subarray(op.offset, op.offset + op.length),
        });
        if (!res.ok) throw new Error(`envoi de ${f.name} : ${res.status}`);
      }
      await api('PATCH', `/v1/appScreenshots/${shot.id}`, {
        data: {
          type: 'appScreenshots',
          id: shot.id,
          attributes: {
            uploaded: true,
            sourceFileChecksum: createHash('md5').update(f.data).digest('hex'),
          },
        },
      });
      let state = '';
      for (let i = 0; i < 30; i += 1) {
        const cur = await api('GET', `/v1/appScreenshots/${shot.id}`);
        state = cur.data.attributes.assetDeliveryState?.state ?? '';
        if (state === 'COMPLETE' || state === 'FAILED') break;
        await new Promise((r) => setTimeout(r, Number(env.ASC_POLL_MS ?? 2000)));
      }
      if (state === 'FAILED') throw new Error(`${f.name} refusée par Apple (format ou taille)`);
      log(`   ↑ ${f.name} (${state || 'en traitement'})`);
    }
    note('Captures', 'ok', `${screenshots.length} envoyées`);
  });

  // Build
  await step('Build', async () => {
    const cur = await api('GET', `/v1/appStoreVersions/${version.id}/build`, null, {
      allow404: true,
    });
    const attached = cur?.data ?? null;
    const q = [
      `filter[app]=${app.id}`,
      `filter[preReleaseVersion.version]=${encodeURIComponent(fiche.version)}`,
      'filter[processingState]=VALID',
      'filter[expired]=false',
      'sort=-uploadedDate',
      'limit=20',
    ];
    if (args.build) q.push(`filter[version]=${args.build}`);
    const builds = await api('GET', `/v1/builds?${q.join('&')}`);
    const target = builds.data[0];
    if (!target)
      throw new Error(
        `aucun build ${fiche.version}${args.build ? ` (${args.build})` : ''} prêt dans App Store Connect`,
      );
    if (attached?.id === target.id)
      return note('Build', 'ok', `build ${target.attributes.version} déjà choisi`);
    if (!write) {
      note(
        'Build',
        'todo',
        attached
          ? `build ${attached.attributes?.version} choisi, ${target.attributes.version} disponible`
          : `aucun choisi, ${target.attributes.version} disponible`,
      );
      return;
    }
    if (target.attributes.usesNonExemptEncryption == null) {
      await api('PATCH', `/v1/builds/${target.id}`, {
        data: { type: 'builds', id: target.id, attributes: { usesNonExemptEncryption: false } },
      });
    }
    await api(
      'PATCH',
      `/v1/appStoreVersions/${version.id}/relationships/build`,
      rel('builds', target.id),
    );
    note('Build', 'ok', `build ${target.attributes.version}`);
  });

  // Soumission
  await step('Soumission', async () => {
    const subs = await api(
      'GET',
      `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&limit=20`,
    );
    const inReview = subs.data.find((s) =>
      ['WAITING_FOR_REVIEW', 'IN_REVIEW', 'UNRESOLVED_ISSUES'].includes(s.attributes.state),
    );
    if (inReview) return note('Soumission', 'ok', `déjà chez Apple (${inReview.attributes.state})`);
    const versionState = version ? stateOf(version) : null;
    if (ACCEPTED.has(versionState)) {
      const label = LIVE.has(versionState) ? 'acceptée, en ligne' : 'acceptée par Apple';
      return note('Soumission', 'ok', `${label} (${versionState})`);
    }
    if (args.mode !== 'soumettre')
      return note('Soumission', 'todo', 'non soumise (mode « soumettre » pour l’envoyer)');
    if (failures) throw new Error(`${failures} étape(s) en échec : soumission annulée`);
    let sub = subs.data.find((s) => s.attributes.state === 'READY_FOR_REVIEW');
    if (!sub) {
      sub = (
        await api('POST', '/v1/reviewSubmissions', {
          data: {
            type: 'reviewSubmissions',
            attributes: { platform: 'IOS' },
            relationships: { app: rel('apps', app.id) },
          },
        })
      ).data;
    }
    const items = await api('GET', `/v1/reviewSubmissions/${sub.id}/items?include=appStoreVersion`);
    const included = (items.data ?? []).some(
      (it) => it.relationships?.appStoreVersion?.data?.id === version.id,
    );
    if (!included) {
      await api('POST', '/v1/reviewSubmissionItems', {
        data: {
          type: 'reviewSubmissionItems',
          relationships: {
            reviewSubmission: rel('reviewSubmissions', sub.id),
            appStoreVersion: rel('appStoreVersions', version.id),
          },
        },
      });
    }
    await api('PATCH', `/v1/reviewSubmissions/${sub.id}`, {
      data: { type: 'reviewSubmissions', id: sub.id, attributes: { submitted: true } },
    });
    note('Soumission', 'ok', 'envoyée à Apple (publication manuelle après acceptation)');
  });

  return finish();

  function finish() {
    if (env.GITHUB_STEP_SUMMARY) {
      const icon = { ok: '✅', todo: '⏳', warn: '⚠️', fail: '❌' };
      const rows = report
        .map((r) => `| ${icon[r.state]} ${r.step} | ${r.detail.replace(/\|/g, '/')} |`)
        .join('\n');
      appendFileSync(
        env.GITHUB_STEP_SUMMARY,
        `## App Store Connect — ${args.mode}\n\n| Étape | Détail |\n| --- | --- |\n${rows}\n\n` +
          'À faire dans App Store Connect (non disponible par l’API) : « Confidentialité de l’app » et statut de commerçant UE (DSA).\n',
      );
    }
    return { report, failures };
  }
}

export function loadScreenshots(dir) {
  return readdirSync(dir)
    .filter((f) => /\.png$/i.test(f))
    .sort()
    .map((name) => ({ name, data: readFileSync(path.join(dir, name)) }));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = process.env;
  for (const k of ['ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_PRIVATE_KEY']) {
    if (!env[k]) throw new Error(`Secret ${k} manquant (voir docs/app-store.md)`);
  }
  mask(env.ASC_KEY_ID);
  mask(env.ASC_ISSUER_ID);
  const fiche = JSON.parse(readFileSync(path.join(ROOT, 'store', 'fiche-app-store.json'), 'utf8'));
  const screenshots = loadScreenshots(path.join(ROOT, fiche.screenshotsDir));
  const client = makeClient({
    keyId: env.ASC_KEY_ID,
    issuerId: env.ASC_ISSUER_ID,
    privateKey: env.ASC_PRIVATE_KEY,
  });
  say(`Mode : ${args.mode}`);
  const { failures } = await run({ args, env, fiche, screenshots, client });
  say(
    '\nÀ faire dans App Store Connect (non disponible par l’API) : « Confidentialité de l’app » et statut DSA.',
  );
  if (failures) {
    console.error(`\n${failures} étape(s) en échec.`);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  });
}
