/**
 * Export comptable (CSV) : échange un ticket à usage unique (`create_export_ticket`, valable
 * 5 minutes) contre le fichier des ventes ou des commandes d'un mois.
 *
 * Ouvert directement par le navigateur (bouton « Exporter » de l'application) : pas de jeton de
 * connexion dans l'en-tête, le ticket aléatoire (48 caractères) en tient lieu. Il est vérifié et
 * consommé par la base (`redeem_export_ticket`, appelable seulement avec la clé secrète du
 * serveur, jamais par l'application).
 */
const TOKEN = /^[A-Za-z0-9_-]{40,64}$/;
const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

/** Clé secrète du serveur : nouvelle clé `sb_secret_…` si disponible, sinon l'ancienne clé. */
function serverKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    const key = keys.default ?? Object.values(keys)[0];
    if (key) return key;
  } catch {
    // Variable absente ou illisible : ancienne clé ci-dessous.
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

function message(status: number, text: string) {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>GlassHub Pro</title></head><body style="font:17px/1.5 -apple-system,system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.5rem"><p><strong>GlassHub Pro</strong></p><p>${text}</p></body></html>`;
  return new Response(html, {
    status,
    headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') return message(405, 'Méthode non autorisée.');
  const token = new URL(req.url).searchParams.get('t') ?? '';
  if (!TOKEN.test(token)) return message(400, 'Lien d’export invalide.');
  try {
    const key = serverKey();
    const response = await fetch(
      `${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/redeem_export_ticket`,
      {
        method: 'POST',
        headers: {
          apikey: key,
          // Ancienne clé (jeton JWT) : à présenter aussi comme autorisation.
          ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_token: token }),
      },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const result = (await response.json()) as { filename: string; csv: string } | null;
    if (!result) {
      return message(
        410,
        'Ce lien a expiré ou a déjà servi. Relancez l’export depuis l’application.',
      );
    }
    // BOM UTF-8 : Excel affiche correctement les accents.
    return new Response(`\uFEFF${result.csv}`, {
      headers: {
        ...SECURITY_HEADERS,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${result.filename}"`,
      },
    });
  } catch (error) {
    console.error('export-csv', error instanceof Error ? error.message : 'erreur');
    return message(500, 'Export indisponible pour le moment. Réessayez dans un instant.');
  }
});
