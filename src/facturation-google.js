// Lecture automatique de la facture Google Cloud (Gemini, Firebase, Cloud Run…) pour le tableau de bord Budget.
//
// Source : l'export de facturation Google Cloud vers BigQuery (« Données d'utilisation standard »),
// lu avec un compte de service en LECTURE SEULE (rôles « Utilisateur de job BigQuery » et
// « Lecteur de données BigQuery »). Sa clé JSON est le secret Cloudflare GCP_BILLING_SA_JSON :
// jamais dans le dépôt. Jeu de données : GCP_BILLING_DATASET (« projet.jeu »), par défaut
// « <projet du compte de service>.facturation ».
//
// Résultat : un relevé par projet Google et par mois (mois en cours et mois précédent), coût net
// (crédits et remises déduits), source « gemini » pour l'API Gemini, « google_cloud » pour le reste.

const PORTEE = "https://www.googleapis.com/auth/bigquery.readonly https://www.googleapis.com/auth/cloud-platform.read-only";

function b64url(octets) {
  let s = "";
  for (const o of new Uint8Array(octets)) s += String.fromCharCode(o);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlTexte(t) { return b64url(new TextEncoder().encode(t)); }

/** Jeton d'accès d'un compte de service pour les services Google demandés (portee). */
export async function jetonAcces(sa, portee) {
  const maintenant = Math.floor(Date.now() / 1000);
  const entete = b64urlTexte(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corps = b64urlTexte(JSON.stringify({
    iss: sa.client_email, scope: portee, aud: "https://oauth2.googleapis.com/token", iat: maintenant, exp: maintenant + 3000,
  }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const cle = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cle, new TextEncoder().encode(entete + "." + corps));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: entete + "." + corps + "." + b64url(signature) }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error("connexion Google refusée (" + (j.error_description || j.error || res.status) + ")");
  return j.access_token;
}

function moisParis(decalage = 0) {
  const p = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7).split("-");
  const d = new Date(Date.UTC(+p[0], +p[1] - 1 + decalage, 15));
  return d.toISOString().slice(0, 7);
}

// Renvoie la liste des relevés à enregistrer (format de budget.js) ou lève une erreur lisible.
export async function releverFacturationGoogle(env) {
  if (!env.GCP_BILLING_SA_JSON) throw new Error("secret GCP_BILLING_SA_JSON absent");
  let sa;
  try { sa = JSON.parse(env.GCP_BILLING_SA_JSON); } catch { throw new Error("GCP_BILLING_SA_JSON n'est pas un JSON valide"); }
  if (!sa.client_email || !sa.private_key || !sa.project_id) throw new Error("clé de compte de service incomplète");
  const jeu = env.GCP_BILLING_DATASET || sa.project_id + ".facturation";
  const [projetJeu, nomJeu] = jeu.split(".");
  if (!/^[a-z0-9-]+$/.test(projetJeu || "") || !/^[A-Za-z0-9_]+$/.test(nomJeu || "")) throw new Error("GCP_BILLING_DATASET invalide");
  const jeton = await jetonAcces(sa, PORTEE);

  const mois = [moisParis(0), moisParis(-1)];
  const sql = `
    SELECT invoice.month AS mois, IFNULL(project.name, project.id) AS projet, service.description AS service, currency AS devise,
      SUM(cost) + SUM(IFNULL((SELECT SUM(c.amount) FROM UNNEST(credits) c), 0)) AS net,
      SUM(cost) AS brut, MAX(export_time) AS maj
    FROM \`${projetJeu}.${nomJeu}.gcp_billing_export_v1_*\`
    WHERE invoice.month IN UNNEST(@mois)
    GROUP BY mois, projet, service, devise`;
  const res = await fetch(`https://bigquery.googleapis.com/bigquery/v2/projects/${projetJeu}/queries`, {
    method: "POST",
    headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: sql, useLegacySql: false, timeoutMs: 20000,
      parameterMode: "NAMED",
      queryParameters: [{ name: "mois", parameterType: { type: "ARRAY", arrayType: { type: "STRING" } },
        parameterValue: { arrayValues: mois.map((m) => ({ value: m.replace("-", "") })) } }],
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (j.error && j.error.message) || String(res.status);
    if (/not found/i.test(msg)) throw new Error("export de facturation introuvable dans " + jeu + " (les premières données arrivent sous 24 h)");
    throw new Error("BigQuery : " + msg.slice(0, 200));
  }
  if (!j.jobComplete) throw new Error("BigQuery : requête trop longue, nouvel essai à la prochaine heure");

  // Regroupement par (mois, source, projet).
  const groupes = new Map();
  for (const ligne of j.rows || []) {
    const [moisBrut, projet, service, devise, net, brut] = ligne.f.map((c) => c.v);
    const source = /gemini|generative language|vertex ai/i.test(service || "") ? "gemini" : "google_cloud";
    const periode = String(moisBrut).slice(0, 4) + "-" + String(moisBrut).slice(4, 6);
    const cle = periode + "|" + source + "|" + projet;
    const g = groupes.get(cle) || { source, projet: String(projet || "").slice(0, 80), periode, devise: devise === "USD" ? "USD" : "EUR", net: 0, brut: 0, services: {} };
    g.net += Number(net) || 0;
    g.brut += Number(brut) || 0;
    g.services[service] = { cout: Math.round((Number(net) || 0) * 10000) / 10000 };
    groupes.set(cle, g);
  }
  const ts = new Date().toISOString();
  return [...groupes.values()].map((g) => ({
    source: g.source, projet: g.projet, periode: g.periode, ts,
    cout_mois: Math.round(g.net * 10000) / 10000, devise: g.devise,
    modeles: g.services,
    note: "Facture Google Cloud (export BigQuery)" + (g.brut > g.net + 0.005 ? ` : brut ${g.brut.toFixed(2)}, remises déduites` : ""),
  }));
}
