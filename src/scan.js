// Scan Manuscrit (version web) : lit l'écriture d'une page photographiée.
// Le navigateur envoie seulement la photo (et la liste « Mes mots ») ; la consigne de lecture est
// fixée ici, et la clé Gemini (secret Cloudflare GEMINI_API_KEY, déjà utilisé par PictoEduc)
// n'est jamais envoyée au navigateur. Rien n'est enregistré : ni photo, ni texte.
const GOOGLE = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELE = "gemini-3.5-flash-lite";
const MAX_BODY = 7 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const CONSIGNE = `Tu transcris une page écrite à la main (photo), souvent en écriture cursive, en français le plus souvent.
Règles :
- Recopie exactement ce qui est écrit, dans l'ordre de lecture, sans résumer, sans reformuler, sans ajouter de commentaire.
- Garde les retours à la ligne des paragraphes, des listes et des titres. Rejoins en une seule phrase les lignes coupées seulement par le bord de la feuille.
- Garde l'orthographe de l'auteur, même fautive. Ignore les ratures barrées.
- Entoure de ⟦ et ⟧ chaque mot dont la lecture est incertaine, par exemple : « nous irons à ⟦Verdun⟧ demain ».
- Si un mot est illisible, écris ⟦?⟧ à sa place.
- S'il n'y a aucune écriture manuscrite sur l'image, renvoie un texte vide.`;

function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
const erreur = (status, message) => json(status, { error: { message } });

export async function handleScan(request, env, url) {
  if (request.method !== "POST") return erreur(405, "Méthode non autorisée.");
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return erreur(403, "Origine non autorisée.");
  if (!env.GEMINI_API_KEY) return erreur(503, "Scan Manuscrit n'est pas encore configuré.");
  const brut = await request.arrayBuffer();
  if (brut.byteLength > MAX_BODY) return erreur(413, "Photo trop lourde.");

  let corps;
  try {
    corps = JSON.parse(new TextDecoder().decode(brut));
  } catch {
    return erreur(400, "Demande illisible.");
  }
  const image = typeof corps?.image === "string" ? corps.image : "";
  const type = TYPES.includes(corps?.type) ? corps.type : "image/jpeg";
  if (!image || !/^[A-Za-z0-9+/=]+$/.test(image)) return erreur(400, "Photo manquante.");
  const mots = (Array.isArray(corps?.mots) ? corps.mots : [])
    .filter((m) => typeof m === "string")
    .map((m) => m.replace(/[\r\n⟦⟧]/g, " ").trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 300);

  let consigne = CONSIGNE;
  if (mots.length) {
    consigne += `\nMots que l'auteur emploie souvent (prénoms, noms, vocabulaire) : à privilégier quand l'écriture leur ressemble : ${mots.join(", ")}.`;
  }

  const rep = await fetch(`${GOOGLE}/${MODELE}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: type, data: image } }, { text: "Transcris cette page." }] }],
      systemInstruction: { parts: [{ text: consigne }] },
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: { type: "OBJECT", properties: { texte: { type: "STRING" } }, required: ["texte"] },
      },
    }),
  });
  if (!rep.ok) {
    return erreur(rep.status === 429 ? 429 : 502, rep.status === 429 ? "Service très demandé : réessayez dans une minute." : "La lecture n'a pas abouti.");
  }
  try {
    const sortie = await rep.json();
    const partie = (sortie?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text || "").join("");
    const texte = String(JSON.parse(partie)?.texte ?? "").slice(0, 50000);
    return json(200, { texte });
  } catch {
    return erreur(502, "La lecture n'a pas abouti.");
  }
}
