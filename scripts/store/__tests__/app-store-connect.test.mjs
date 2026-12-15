// Tests du script App Store Connect contre une fausse API en mémoire (aucun appel à Apple).
//   node --test scripts/store/__tests__/
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { makeClient, makeToken, parseArgs, readReview, run } from '../app-store-connect.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const fiche = JSON.parse(readFileSync(path.join(ROOT, 'store', 'fiche-app-store.json'), 'utf8'));
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });
const REVIEW = {
  copyright: '2026 Éditeur Fictif',
  contactFirstName: 'Alex',
  contactLastName: 'Exemple',
  contactPhone: '+33 1 00 00 00 00',
  contactEmail: 'alex@exemple.test',
  demoAccountName: 'compte-fictif',
  demoAccountPassword: 'xxxx-fictif-xxxx',
};
const shots = [
  { name: '01-a.png', data: Buffer.from('png-un') },
  { name: '02-b.png', data: Buffer.from('png-deux') },
];

/** Fausse API App Store Connect : état minimal d'une app neuve (version « 1.0 » créée par Apple). */
function fakeAsc({ build = true, version = {} } = {}) {
  const calls = [];
  const db = {
    app: {
      id: 'APP',
      attributes: {
        name: 'GlassHub PRO',
        bundleId: fiche.bundleId,
        primaryLocale: 'fr-FR',
        contentRightsDeclaration: null,
      },
    },
    version: {
      id: 'VER',
      attributes: {
        versionString: '1.0',
        appVersionState: 'PREPARE_FOR_SUBMISSION',
        releaseType: 'AFTER_APPROVAL',
        copyright: null,
        ...version,
      },
    },
    vloc: {
      id: 'VLOC',
      attributes: {
        locale: 'fr-FR',
        description: null,
        keywords: null,
        promotionalText: null,
        supportUrl: null,
      },
    },
    info: {
      id: 'INFO',
      attributes: { state: 'PREPARE_FOR_SUBMISSION' },
      relationships: { primaryCategory: { data: null }, secondaryCategory: { data: null } },
    },
    iloc: {
      id: 'ILOC',
      attributes: { locale: 'fr-FR', name: 'GlassHub PRO', subtitle: null, privacyPolicyUrl: null },
    },
    age: {
      id: 'AGE',
      attributes: {
        violenceRealistic: null,
        gambling: null,
        messagingAndChat: null,
        socialMedia: null,
        kidsAgeBand: null,
        nouvelleQuestion: null,
      },
    },
    review: null,
    sets: [],
    shots: [],
    priced: false,
    available: false,
    attachedBuild: null,
    builds: build
      ? [{ id: 'B23', attributes: { version: '23', usesNonExemptEncryption: false } }]
      : [],
    subs: [],
  };
  const json = (status, body) => ({
    ok: status < 400,
    status,
    text: async () => (body ? JSON.stringify(body) : ''),
  });
  const fetchImpl = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    const u = new URL(url);
    const p = u.pathname;
    const body = init.body && typeof init.body === 'string' ? JSON.parse(init.body) : null;
    calls.push({ method, path: p, body, search: u.search });
    if (u.host === 'upload.test') return json(200);
    assert.match(init.headers.Authorization, /^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    const route = `${method} ${p}`;
    switch (true) {
      case route === 'GET /v1/apps':
        return json(200, { data: [db.app] });
      case route === 'PATCH /v1/apps/APP':
        Object.assign(db.app.attributes, body.data.attributes);
        return json(200, { data: db.app });
      case route === 'GET /v1/apps/APP/appStoreVersions':
        return json(200, { data: [db.version] });
      case route === 'PATCH /v1/appStoreVersions/VER':
        Object.assign(db.version.attributes, body.data.attributes);
        return json(200, { data: db.version });
      case route === 'GET /v1/appStoreVersions/VER/appStoreVersionLocalizations':
        return json(200, { data: [db.vloc] });
      case route === 'PATCH /v1/appStoreVersionLocalizations/VLOC':
        Object.assign(db.vloc.attributes, body.data.attributes);
        return json(200, { data: db.vloc });
      case route === 'GET /v1/apps/APP/appInfos':
        return json(200, { data: [db.info] });
      case route === 'GET /v1/appInfos/INFO/appInfoLocalizations':
        return json(200, { data: [db.iloc] });
      case route === 'PATCH /v1/appInfoLocalizations/ILOC':
        Object.assign(db.iloc.attributes, body.data.attributes);
        return json(200, { data: db.iloc });
      case route === 'GET /v1/appInfos/INFO':
        return json(200, { data: db.info });
      case route === 'PATCH /v1/appInfos/INFO':
        Object.assign(db.info.relationships, body.data.relationships);
        return json(200, { data: db.info });
      case route === 'GET /v1/appInfos/INFO/ageRatingDeclaration':
        return json(200, { data: db.age });
      case route === 'PATCH /v1/ageRatingDeclarations/AGE':
        // Apple attend ici une énumération et non un booléen : le script doit s'adapter.
        if (body.data.attributes.socialMedia === false) {
          return json(409, {
            errors: [
              {
                code: 'ENTITY_ERROR.ATTRIBUTE.INVALID',
                source: { pointer: '/data/attributes/socialMedia' },
              },
            ],
          });
        }
        Object.assign(db.age.attributes, body.data.attributes);
        return json(200, { data: db.age });
      case route === 'GET /v1/apps/APP/appPriceSchedule':
        return db.priced
          ? json(200, { data: { id: 'APP' }, included: [{ type: 'appPrices' }] })
          : json(404, { errors: [] });
      case route === 'GET /v1/apps/APP/appPricePoints':
        return json(200, {
          data: [
            { id: 'PP0', attributes: { customerPrice: '0.0' } },
            { id: 'PP1', attributes: { customerPrice: '0.99' } },
          ],
        });
      case route === 'POST /v1/appPriceSchedules':
        assert.equal(body.included[0].relationships.appPricePoint.data.id, 'PP0');
        db.priced = true;
        return json(201, { data: { id: 'APP' } });
      case route === 'GET /v1/apps/APP/appAvailabilityV2':
        return db.available ? json(200, { data: { id: 'AV' } }) : json(404, { errors: [] });
      case route === 'GET /v1/territories':
        return json(200, {
          data: ['FRA', 'BEL', 'CAN'].map((id) => ({ type: 'territories', id })),
        });
      case route === 'POST /v2/appAvailabilities': {
        // Apple exige chaque pays : disponible ou non.
        const byTerritory = Object.fromEntries(
          body.included.map((x) => [x.relationships.territory.data.id, x.attributes.available]),
        );
        assert.deepEqual(byTerritory, { FRA: true, BEL: false, CAN: false });
        assert.equal(body.data.relationships.territoryAvailabilities.data.length, 3);
        db.available = true;
        return json(201, { data: { id: 'AV' } });
      }
      case route === 'GET /v1/appStoreVersions/VER/appStoreReviewDetail':
        return json(200, { data: db.review });
      case route === 'POST /v1/appStoreReviewDetails':
        db.review = { id: 'REV', attributes: body.data.attributes };
        return json(201, { data: db.review });
      case route === 'GET /v1/appStoreVersionLocalizations/VLOC/appScreenshotSets':
        return json(200, { data: db.sets });
      case route === 'POST /v1/appScreenshotSets':
        db.sets.push({ id: 'SET', attributes: body.data.attributes });
        return json(201, { data: db.sets[0] });
      case route === 'GET /v1/appScreenshotSets/SET/appScreenshots':
        return json(200, { data: db.shots });
      case route === 'POST /v1/appScreenshots': {
        const id = `S${db.shots.length}`;
        const s = {
          id,
          attributes: {
            ...body.data.attributes,
            assetDeliveryState: { state: 'AWAITING_UPLOAD' },
            uploadOperations: [
              {
                method: 'PUT',
                url: `https://upload.test/${id}`,
                offset: 0,
                length: body.data.attributes.fileSize,
                requestHeaders: [{ name: 'Content-Type', value: 'image/png' }],
              },
            ],
          },
        };
        db.shots.push(s);
        return json(201, { data: s });
      }
      case /^PATCH \/v1\/appScreenshots\/S\d+$/.test(route): {
        const s = db.shots.find((x) => p.endsWith(x.id));
        assert.match(body.data.attributes.sourceFileChecksum, /^[0-9a-f]{32}$/);
        s.attributes.assetDeliveryState = { state: 'COMPLETE' };
        return json(200, { data: s });
      }
      case /^GET \/v1\/appScreenshots\/S\d+$/.test(route):
        return json(200, { data: db.shots.find((x) => p.endsWith(x.id)) });
      case /^DELETE \/v1\/appScreenshots\/S\d+$/.test(route):
        db.shots = db.shots.filter((x) => !p.endsWith(x.id));
        return json(204);
      case route === 'GET /v1/appStoreVersions/VER/build':
        return json(200, { data: db.attachedBuild });
      case route === 'GET /v1/builds':
        return json(200, { data: db.builds });
      case route === 'PATCH /v1/appStoreVersions/VER/relationships/build':
        db.attachedBuild = db.builds.find((b) => b.id === body.data.id);
        return json(204);
      case route === 'GET /v1/reviewSubmissions':
        return json(200, { data: db.subs });
      case route === 'POST /v1/reviewSubmissions':
        db.subs.push({ id: 'SUB', attributes: { state: 'READY_FOR_REVIEW' } });
        return json(201, { data: db.subs[0] });
      case route === 'GET /v1/reviewSubmissions/SUB/items':
        return json(200, { data: db.items ?? [] });
      case route === 'POST /v1/reviewSubmissionItems':
        if (db.refuseItem) {
          return json(409, {
            errors: [
              {
                code: 'STATE_ERROR.ENTITY_STATE_INVALID',
                detail: 'appStoreVersions is not in valid state.',
                meta: {
                  associatedErrors: {
                    '/v1/apps/APP': [
                      {
                        code: 'ENTITY_ERROR.ATTRIBUTE.REQUIRED',
                        detail: 'Confidentialité manquante',
                      },
                    ],
                  },
                },
              },
            ],
          });
        }
        db.items = [
          {
            id: 'ITEM',
            relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: 'VER' } } },
          },
        ];
        return json(201, { data: { id: 'ITEM' } });
      case route === 'PATCH /v1/reviewSubmissions/SUB':
        assert.equal(body.data.attributes.submitted, true);
        db.subs[0].attributes.state = 'WAITING_FOR_REVIEW';
        return json(200, { data: db.subs[0] });
      default:
        return json(500, { errors: [{ code: 'NON_PREVU', detail: route }] });
    }
  };
  const client = makeClient({ keyId: 'KEY', issuerId: 'ISS', privateKey: PEM, fetchImpl });
  return { db, calls, client };
}

async function go(mode, opts) {
  const asc = fakeAsc(opts);
  const lines = [];
  const res = await run({
    args: parseArgs(['--mode', mode]),
    env: { ASC_REVIEW: JSON.stringify(REVIEW), ASC_POLL_MS: '0' },
    fiche,
    screenshots: shots,
    client: asc.client,
    log: (l) => lines.push(l),
  });
  return { ...asc, ...res, out: lines.join('\n') };
}

const writes = (calls) => calls.filter((c) => c.method !== 'GET');

test('arguments : modes, build et territoires validés', () => {
  assert.deepEqual(parseArgs([]).territories, ['FRA']);
  assert.equal(parseArgs(['--mode', 'remplir', '--build', '23']).build, '23');
  assert.deepEqual(parseArgs(['--territoires', 'fra, bel']).territories, ['FRA', 'BEL']);
  assert.throws(() => parseArgs(['--mode', 'publier']), /Mode inconnu/);
  assert.throws(() => parseArgs(['--build', '23; rm']), /numéro de build/);
  assert.throws(() => parseArgs(['--territoires', 'FR']), /3 lettres/);
});

test('ASC_REVIEW : JSON complet exigé', () => {
  assert.throws(() => readReview(''), /manquant/);
  assert.throws(() => readReview('{'), /JSON invalide/);
  assert.throws(() => readReview(JSON.stringify({ ...REVIEW, contactPhone: '' })), /contactPhone/);
  assert.equal(readReview(JSON.stringify(REVIEW)).demoAccountName, 'compte-fictif');
});

test('jeton ES256 valide pour Apple (aud, iss, kid, durée ≤ 20 min)', () => {
  const t = makeToken({ keyId: 'KEY', issuerId: 'ISS', privateKey: PEM, now: 1000 });
  const [h, b, s] = t.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url')), {
    alg: 'ES256',
    kid: 'KEY',
    typ: 'JWT',
  });
  const payload = JSON.parse(Buffer.from(b, 'base64url'));
  assert.equal(payload.aud, 'appstoreconnect-v1');
  assert.equal(payload.iss, 'ISS');
  assert.ok(payload.exp - payload.iat <= 20 * 60);
  const ok = verify(
    'sha256',
    Buffer.from(`${h}.${b}`),
    { key: createPublicKey(PEM), dsaEncoding: 'ieee-p1363' },
    Buffer.from(s, 'base64url'),
  );
  assert.ok(ok);
});

test('verifier : lit tout, n’écrit rien', async () => {
  const r = await go('verifier');
  assert.deepEqual(writes(r.calls), []);
  assert.equal(r.failures, 0);
  assert.match(r.out, /Textes de la fiche — 0\/4 à jour/);
  assert.match(r.out, /Soumission — non soumise/);
  assert.match(r.out, /Build — aucun choisi, 23 disponible/);
  assert.match(r.out, /1\.0 sera renommée en 1\.0\.0/);
});

test('verifier : une version acceptée et en ligne est reconnue', async () => {
  const r = await go('verifier', {
    version: { versionString: '1.0.0', appVersionState: 'READY_FOR_DISTRIBUTION' },
  });
  assert.deepEqual(writes(r.calls), []);
  assert.match(r.out, /Soumission — acceptée, en ligne \(READY_FOR_DISTRIBUTION\)/);
});

test('remplir : fiche complète, sans soumission ni fuite des secrets', async () => {
  const r = await go('remplir');
  assert.equal(r.failures, 0, r.out);
  assert.equal(r.db.version.attributes.versionString, '1.0.0');
  assert.equal(r.db.version.attributes.releaseType, 'MANUAL');
  assert.equal(r.db.version.attributes.copyright, REVIEW.copyright);
  assert.equal(r.db.vloc.attributes.description, fiche.versionLocalization.description);
  assert.equal(r.db.iloc.attributes.subtitle, fiche.appInfo.subtitle);
  assert.equal(r.db.info.relationships.primaryCategory.data.id, 'BUSINESS');
  assert.equal(r.db.age.attributes.violenceRealistic, 'NONE');
  assert.equal(r.db.age.attributes.gambling, false);
  assert.equal(r.db.age.attributes.socialMedia, 'NONE');
  assert.equal(r.db.age.attributes.kidsAgeBand, null);
  assert.match(r.out, /type adapté : socialMedia/);
  assert.match(r.out, /questions non prévues restées vides : nouvelleQuestion$/m);
  assert.equal(r.db.app.attributes.contentRightsDeclaration, fiche.contentRightsDeclaration);
  assert.ok(r.db.priced && r.db.available);
  assert.equal(r.db.review.attributes.demoAccountPassword, REVIEW.demoAccountPassword);
  assert.equal(r.db.review.attributes.notes, fiche.reviewNotes);
  assert.deepEqual(
    r.db.shots.map((s) => s.attributes.fileName),
    ['01-a.png', '02-b.png'],
  );
  assert.equal(r.db.attachedBuild.id, 'B23');
  assert.ok(!r.calls.some((c) => c.path.startsWith('/v1/reviewSubmission') && c.method !== 'GET'));
  for (const v of Object.values(REVIEW))
    assert.ok(!r.out.includes(v), `valeur privée dans le journal : ${v}`);
});

test('remplir deux fois : les captures identiques ne sont pas renvoyées', async () => {
  const asc = fakeAsc();
  const opts = {
    args: parseArgs(['--mode', 'remplir']),
    env: { ASC_REVIEW: JSON.stringify(REVIEW), ASC_POLL_MS: '0' },
    fiche,
    screenshots: shots,
    client: asc.client,
    log: () => {},
  };
  await run(opts);
  const before = asc.calls.length;
  await run(opts);
  const second = asc.calls.slice(before);
  assert.ok(!second.some((c) => c.path === '/v1/appScreenshots' && c.method === 'POST'));
  assert.ok(!second.some((c) => c.method === 'DELETE'));
});

test('soumettre : soumission envoyée, publication manuelle', async () => {
  const r = await go('soumettre');
  assert.equal(r.failures, 0, r.out);
  assert.equal(r.db.subs[0].attributes.state, 'WAITING_FOR_REVIEW');
  assert.equal(r.db.version.attributes.releaseType, 'MANUAL');
  assert.match(r.out, /Soumission — envoyée à Apple/);
});

test('soumettre : rien n’est envoyé si une étape échoue (pas de build)', async () => {
  const r = await go('soumettre', { build: false });
  assert.ok(r.failures >= 2);
  assert.ok(!r.calls.some((c) => c.path === '/v1/reviewSubmissions' && c.method === 'POST'));
  assert.match(r.out, /soumission annulée/);
});

test('soumettre : la raison détaillée d’un refus d’Apple est affichée, rien n’est envoyé', async () => {
  const asc = fakeAsc();
  asc.db.refuseItem = true;
  const lines = [];
  const res = await run({
    args: parseArgs(['--mode', 'soumettre']),
    env: { ASC_REVIEW: JSON.stringify(REVIEW), ASC_POLL_MS: '0' },
    fiche,
    screenshots: shots,
    client: asc.client,
    log: (l) => lines.push(l),
  });
  const out = lines.join('\n');
  assert.equal(res.failures, 1);
  assert.match(out, /Détails Apple :[\s\S]*Confidentialité manquante \(\/v1\/apps\/APP\)/);
  assert.ok(!asc.calls.some((c) => c.path === '/v1/reviewSubmissions/SUB' && c.method === 'PATCH'));
});
