// Achats de crédits par carte (Stripe), factures et rétractation, sans réseau : node --test tools/test-achats-stripe.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { clePoste, compteReconnu, fabriquerCookie, fabriquerCookiePoste, posteReconnu } from "../src/acces-testeurs.js";
import { purgerAchats, reprendreRetractations } from "../src/achats-stripe.js";
import { lireAcheteur } from "../src/acheteur.js";
import { euros, lireCoordonnees, pdfFacture } from "../src/factures.js";
import { enregistrerPacks, lirePacks, PACKS_DEPART } from "../src/offres.js";
import { couper, largeur } from "../src/pdf.js";
import { AUTRE, decor, ECOLE, EMAIL, PARTICULIER } from "./decor-achats-stripe.mjs";

const factures = (env) => env.BUDGET.sql.prepare("SELECT * FROM factures ORDER BY rowid").all();
const texte = (octets) => Buffer.from(octets).toString("latin1");
const RETOUR = { chemin: "/retour" }, RENONCER = { chemin: "/retractation" };
/** Comme « Mes coordonnées » de /admin/devis. */
const coordonnees = async (env, v) => { await lireCoordonnees(env.BUDGET); await env.BUDGET.prepare("INSERT OR REPLACE INTO devis_reglages VALUES ('prestataire', ?)").bind(JSON.stringify(v)).run(); };
const vieillir = (env, id, jours) => env.BUDGET.sql.prepare("UPDATE credits_achats SET ts = ? WHERE id = ?").run(new Date(Date.now() - jours * 86400000).toISOString(), id);

test("vente fermée par défaut, sans clés, ou avec des clés du mauvais mode", async () => {
  const { env, appel } = decor();
  assert.equal((await appel()).ouvert, true);
  for (const change of [{ VENTE_CARTE: "non" }, { STRIPE_SECRET_KEY: "" }, { STRIPE_WEBHOOK_SECRET: "" }, { STRIPE_SECRET_KEY: "sk_live_abc" }, { APERCU: undefined }, { APERCU: undefined, STRIPE_SECRET_KEY: "sk_live_abc" }]) {
    const avant = { ...env };
    Object.assign(env, change);
    assert.equal((await appel()).ouvert, false, JSON.stringify(change));
    assert.equal((await appel({ produit: "carte_3", acheteur: PARTICULIER, accord: true })).statut, 503);
    Object.assign(env, avant);
  }
  Object.assign(env, { APERCU: undefined, STRIPE_SECRET_KEY: "sk_live_abc" });
  await coordonnees(env, { adresse: "", telephone: "" });
  assert.equal((await appel()).ouvert, false);
  await coordonnees(env, { adresse: "1 rue Secrète", telephone: "" });
  assert.equal((await appel()).ouvert, true);
});

test("compte, origine, méthode, produit et accord vérifiés", async () => {
  const { appel } = decor();
  assert.equal((await appel(null, { email: "" })).statut, 401);
  assert.equal((await appel({ produit: "carte_3" }, { origine: "https://exemple.com" })).statut, 403);
  assert.equal((await appel(null, RETOUR)).statut, 405);
  assert.equal((await appel({}, { chemin: "/facture" })).statut, 405);
  assert.equal((await appel({ produit: "constructor", acheteur: PARTICULIER, accord: true })).statut, 400);
  assert.equal((await appel({ produit: "recharge_10", acheteur: PARTICULIER, accord: true })).statut, 400);
  assert.equal((await appel({ produit: "carte_3", acheteur: PARTICULIER })).champ, "accord");
});

test("coordonnées de facturation : court pour un particulier, détaillé pour un établissement", () => {
  assert.deepEqual(lireAcheteur({ ...PARTICULIER, siret: "ignoré" }).acheteur, PARTICULIER);
  assert.equal(lireAcheteur({ type: "particulier", nom: " " }).champ, "nom");
  assert.equal(lireAcheteur({ ...PARTICULIER, adresse: "1 rue X", cp: "00000" }).champ, "ville");
  assert.equal(lireAcheteur(ECOLE).acheteur.siret, "73282932000074");
  for (const [change, champ] of [[{ adresse: "" }, "adresse"], [{ siret: "" }, "siret"], [{ genre: "autre" }, "genre"], [{ directeur: "" }, "directeur"], [{ siret: "73282932000075" }, "siret"], [{ siret: "123" }, "siret"], [{ tva: "xx" }, "tva"], [{ type: "toString" }, "type"]]) {
    assert.equal(lireAcheteur({ ...ECOLE, ...change }).champ, champ);
  }
  assert.equal(lireAcheteur({ ...ECOLE, tva: "fr 44 732829320" }).acheteur.tva, "FR44732829320");
  assert.equal(lireAcheteur(null).champ, "type");
});

test("prix et crédits du serveur, réglés dans l'admin ; recharges pour un compte établissement", async () => {
  const { env, directeur, appel, payer } = decor();
  assert.deepEqual((await appel()).produits, PACKS_DEPART);
  for (const { id, credits, centimes } of PACKS_DEPART) {
    const { demande } = await payer(id);
    assert.equal(demande["line_items[0][price_data][unit_amount]"], String(centimes));
    assert.equal(demande["metadata[credits]"], String(credits));
    assert.equal(demande["metadata[compte]"], EMAIL);
  }
  env.BUDGET.sql.prepare("INSERT OR REPLACE INTO credits_reglages VALUES ('packs', ?)").run(JSON.stringify(PACKS_DEPART.map((p) => ({ ...p, centimes: p.centimes + 100 }))));
  assert.equal((await payer("carte_3")).demande["line_items[0][price_data][unit_amount]"], "199");
  directeur();
  const vente = await appel();
  assert.equal(vente.etablissement, true);
  assert.deepEqual(vente.produits[0], { id: "recharge_10", genre: "recharge", personnes: 10, credits: 400, centimes: 4900 });
  assert.equal((await payer("recharge_10", ECOLE)).demande["line_items[0][price_data][unit_amount]"], "4900");
});

test("un achat payé donne ses crédits, sa facture et son mail une seule fois : webhook répété et retour en même temps", async () => {
  const { appel, evenement, payer, acheter, achetes, env, mails } = decor();
  const s = await payer();
  const r = await Promise.all([evenement("checkout.session.completed", s), appel({ session: s.id }, RETOUR), evenement("checkout.session.completed", s)]);
  assert.deepEqual([r[0], r[1].credits, r[2]], [200, 60, 200]);
  assert.equal((await appel({ session: s.id }, RETOUR)).facture, factures(env)[0].numero);
  assert.equal(await achetes(), 60);
  assert.equal(mails.length, 1);
  assert.match(mails[0].text, /60 crédits pour 9,99 €[\s\S]*Renoncer au contrat ici[\s\S]*tribunal/);
  assert.doesNotMatch(mails[0].text, /médiateur|undefined|téléphone|à compléter/);
  assert.ok(!JSON.stringify(env.BUDGET.sql.prepare("SELECT * FROM credits_achats").all()).includes(EMAIL));
  await acheter("carte_3"); await acheter("carte_3");
  const annee = new Date().toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }).slice(0, 4);
  assert.deepEqual(factures(env).map((f) => f.numero), [1, 2, 3].map((n) => `TEST-F-${annee}-000${n}`));
  assert.equal(await achetes(), 66);
});

test("facture PDF : mentions, coordonnées de l'établissement, réservée à son compte, inchangée si le vendeur déménage", async () => {
  const { env, demander, appel, acheter, directeur } = decor();
  directeur();
  await coordonnees(env, { adresse: "1 place du Test\n00000 Essai" });
  await acheter("recharge_10", ECOLE);
  await coordonnees(env, { adresse: "Ailleurs" });
  const { achats: [a], acheteur } = await appel();
  assert.equal(acheteur.siret, "73282932000074"); // proposé au prochain achat
  assert.equal(acheteur.email, undefined);
  assert.equal(a.renoncer, undefined); // pas de rétractation pour un établissement
  const r = await demander(null, { chemin: "/facture?numero=" + a.facture });
  assert.equal(r.headers.get("Content-Type"), "application/pdf");
  const pdf = texte(await r.arrayBuffer());
  assert.ok(pdf.startsWith("%PDF-1.4") && pdf.endsWith("%%EOF\n"));
  for (const t of ["FACTURE", a.facture, "Arnaud Fourcade, entrepreneur individuel", "1 place du Test", "524 937 067 00030", "732 829 320 00074", "BC-2026-0142", "SCOLAIRE", "Direction : Dominique Exemple", EMAIL, "TVA non applicable, art. 293 B du CGI", "49,00 \x80", "PRESTATAIRE DE SERVICE", "Facture pay\xe9e en totalit\xe9"]) assert.ok(pdf.includes(t), t);
  for (const t of ["00000 Essai", "Net \xe0 payer : 0,00 \x80", "ch\xe9ance : ", "Escompte : n\xe9ant"]) assert.ok(pdf.includes(t), t);
  for (const t of ["VENDEUR", "Reste", "D\xe9j\xe0", "IBAN"]) assert.ok(!pdf.includes(t), t);
  assert.equal((await demander(null, { chemin: "/facture?numero=" + a.facture, email: AUTRE })).status, 404);
  assert.equal((await appel(null, { email: AUTRE })).achats.length, 0);
});

test("facture : accès et crédits détaillés ; aspect d'avant gardé pour une facture déjà émise, et son avoir", async () => {
  const { env, demande, acheter, evenement } = decor();
  await acheter("carte_3");
  demande();
  const s = await acheter("annee_30", ECOLE);
  await evenement("charge.refunded", { payment_intent: s.payment_intent, refunded: true });
  const [perso, annee, avoir] = factures(env).map((f) => texte(pdfFacture(f)));
  for (const t of ["3 cr\xe9dits \xe0 utiliser avec votre compte", "r\xe9serv\xe9e aux testeurs"]) assert.ok(perso.includes(t), t);
  for (const t of ["Jusqu\x92\xe0 30 codes personnels", "1 200 cr\xe9dits pour l\x92ann\xe9e"]) assert.ok(annee.includes(t), t);
  assert.ok(!avoir.includes("codes personnels") && avoir.includes("Nunito"));
  for (const x of [perso, annee, avoir]) assert.ok(x.includes("(Prix unitaire)") && x.includes("Montant hors taxe : ") && !/\bHT\b|TTC|coll\xe8gue/.test(x));
  const f = factures(env)[0], donnees = JSON.parse(f.donnees);
  donnees.vendeur.presentation = 2; // émise le 29/12 au matin : prix « HT »
  assert.ok(texte(pdfFacture({ ...f, donnees })).includes("Prix unitaire HT"));
  delete donnees.vendeur.presentation; delete donnees.inclus;
  const avant = texte(pdfFacture({ ...f, donnees }));
  assert.ok(avant.includes("/BaseFont /Helvetica-Bold") && !avant.includes("Nunito"));
});

test("PDF : signes spéciaux, textes très longs, position des objets", () => {
  const long = "W".repeat(150);
  const f = { numero: "F-2026-0001", ts: "2026-12-28T12:00:00Z", centimes: 123456, donnees: { vendeur: { nom: "V", marque: "NumEduc", siret: "1", adresse: long, email: "a@b.fr", site: "x" }, acheteur: { ...ECOLE, nom: "Łódź (école) \\ Œuvre 学校", attention: long, adresse: long, complement: long, email: "x".repeat(240) + "@example.com" }, designation: long, reglement: { ts: "2026-12-28T12:00:00Z", reference: "pi_1" } } };
  const pdf = texte(pdfFacture(f));
  for (const t of ["?\xf3dz", "\\(\xe9cole\\)", "\\\\ \x8cuvre", "??"]) assert.ok(pdf.includes(t), t);
  assert.ok(pdf.includes("1 234,56 \x80"));
  for (const m of pdf.matchAll(/^(\d{10}) 00000 n/gm)) assert.match(pdf.slice(Number(m[1]), Number(m[1]) + 10), /^\d 0 obj/);
  const bas = Math.min(...[...pdf.matchAll(/ ([\d.]+) Td/g)].map((m) => Number(m[1])));
  assert.ok(bas > 20, "le texte sort de la page : " + bas);
  assert.ok(couper(long, 10, 235).every((l) => largeur(l, 10) <= 235));
  assert.equal(euros(-5), "-0,05 €");
});

test("rien n'est donné : pas payé, session d'un autre compte, autre vente du même compte Stripe", async () => {
  const { appel, evenement, payer, achetes } = decor();
  const s = await payer();
  assert.equal((await appel({ session: s.id }, { ...RETOUR, email: AUTRE })).statut, 409);
  s.payment_status = "unpaid";
  assert.equal((await appel({ session: s.id }, RETOUR)).credits, 0);
  assert.equal((await appel({ session: "../balance" }, RETOUR)).statut, 400);
  await evenement("checkout.session.completed", { ...s, payment_status: "paid", metadata: {} });
  assert.equal(await achetes(), 0);
  assert.equal(await achetes(AUTRE), 0);
});

test("webhook : fausse signature, événement trop ancien et mauvais mode refusés", async () => {
  const { evenement, payer, achetes, env } = decor();
  const s = await payer();
  assert.equal(await evenement("checkout.session.completed", s, { secret: "whsec_faux" }), 400);
  assert.equal(await evenement("checkout.session.completed", s, { t: Math.floor(Date.now() / 1000) - 3600 }), 400);
  assert.equal(await evenement("checkout.session.completed", s, { livemode: true }), 200);
  env.APERCU = undefined; // vrai site : un paiement de test ne compte pas
  assert.equal(await evenement("checkout.session.completed", s), 200);
  assert.equal(await achetes(), 0);
});

test("panne de la base : ni crédits ni facture, puis tout au renvoi par Stripe", async () => {
  const { evenement, payer, achetes, env, appel } = decor();
  await appel(); // prépare les tables
  const s = await payer(), batch = env.BUDGET.batch;
  env.BUDGET.batch = async (l) => batch([...l, { lancer() { throw new Error("panne"); } }]);
  assert.equal(await evenement("checkout.session.completed", s), 500);
  env.BUDGET.batch = batch;
  assert.equal(factures(env).length, 0);
  assert.equal(await evenement("checkout.session.completed", s), 200);
  assert.equal(await achetes(), 60);
  assert.equal(factures(env).length, 1);
});

test("rétractation : crédits non utilisés remboursés au prix payé, une seule fois, avec avoir et accusé de réception", async () => {
  const { env, appel, evenement, acheter, achetes, remboursements, mails } = decor();
  const s = await acheter(), id = "stripe:" + s.id;
  env.BUDGET.sql.exec(`UPDATE credits_comptes SET achetes = 45 WHERE compte = '${EMAIL}'`); // 15 utilisés
  assert.deepEqual((({ credits, centimes }) => ({ credits, centimes }))((await appel()).achats[0].renoncer), { credits: 45, centimes: 750 }); // 749,25 arrondi pour l'acheteur
  assert.equal((await appel({ achat: id }, { ...RENONCER, email: AUTRE })).statut, 409);
  const r = await Promise.all([appel({ achat: id }, RENONCER), appel({ achat: id }, RENONCER)]);
  assert.deepEqual(r.map((x) => x.statut).sort(), [200, 409]);
  assert.deepEqual(remboursements.map((x) => x.amount), [750]);
  assert.equal(await achetes(), 0);
  const [f, a] = factures(env);
  assert.equal(a.centimes, -750);
  const pdf = texte(pdfFacture(a));
  for (const t of ["FACTURE D\x92AVOIR", f.numero, "-7,50 \x80", "45 cr\xe9dits non utilis\xe9s sur 60"]) assert.ok(pdf.includes(t), t);
  assert.match(mails[1].text, /accusons réception[\s\S]*Camille Martin[\s\S]*Déclaration envoyée le[\s\S]*7,50 €/);
  await evenement("charge.refunded", { payment_intent: s.payment_intent, refunded: true });
  await evenement("checkout.session.completed", s);
  assert.equal(factures(env).length, 2);
  assert.equal(await achetes(), 0);
  assert.equal((await appel()).achats[0].avoir, a.numero);
});

test("rétractation : refusée après le délai ; rien à rembourser si tout est utilisé", async () => {
  const { env, appel, acheter, remboursements } = decor();
  const a = "stripe:" + (await acheter()).id, b = "stripe:" + (await acheter("carte_3")).id;
  vieillir(env, a, 18);
  assert.equal((await appel({ achat: a }, RENONCER)).statut, 409);
  env.BUDGET.sql.exec(`UPDATE credits_comptes SET achetes = 0 WHERE compte = '${EMAIL}'`);
  assert.equal((await appel({ achat: b }, RENONCER)).centimes, 0);
  assert.equal(remboursements.length, 0);
  assert.equal(factures(env).length, 2);
});

test("Stripe refuse le remboursement : la rétractation tient, le remboursement est repris", async () => {
  const { env, appel, acheter, achetes, remboursements, mails, etat } = decor();
  env.CONTACT_TO = "admin@example.com";
  const id = "stripe:" + (await acheter()).id;
  etat.panneRemboursement = true;
  assert.equal((await appel({ achat: id }, RENONCER)).rembourse, false);
  assert.equal(await achetes(), 0);
  assert.equal(mails.at(-1).to, "admin@example.com");
  await reprendreRetractations(env);
  assert.equal(factures(env).length, 1);
  etat.panneRemboursement = false;
  await reprendreRetractations(env);
  await reprendreRetractations(env);
  assert.deepEqual(remboursements.map((x) => x.amount), [999]);
  assert.equal(factures(env)[1].centimes, -999);
});

test("remboursement total ou contestation perdue : crédits retirés une fois, sans passer sous zéro, avec avoir ; partiel : inchangé", async () => {
  const { evenement, acheter, achetes, env } = decor();
  const a = await acheter(), b = await acheter("carte_16");
  await evenement("charge.refunded", { payment_intent: a.payment_intent, refunded: false });
  await evenement("charge.dispute.closed", { payment_intent: a.payment_intent, status: "won" });
  assert.equal(await achetes(), 76);
  await evenement("charge.refunded", { payment_intent: a.payment_intent, refunded: true });
  await evenement("charge.refunded", { payment_intent: a.payment_intent, refunded: true });
  assert.equal(await achetes(), 16);
  await evenement("checkout.session.completed", a); // renvoyé en retard
  assert.equal(await achetes(), 16);
  env.BUDGET.sql.exec(`UPDATE credits_comptes SET achetes = 5 WHERE compte = '${EMAIL}'`);
  await evenement("charge.dispute.closed", { payment_intent: b.payment_intent, status: "lost" });
  assert.equal(await achetes(), 0);
  assert.deepEqual(factures(env).map((f) => f.centimes), [999, 399, -999, -399]);
});

test("un prix changé dans l'admin vaut dès le paiement suivant", async () => {
  const { env, appel, sessions } = decor();
  await enregistrerPacks(env.BUDGET, (await lirePacks(env.BUDGET)).map((p) => (p.id === "carte_60" ? { ...p, credits: 70, centimes: 1099 } : p)));
  assert.deepEqual((await appel()).produits[2], { id: "carte_60", credits: 70, centimes: 1099 });
  const { url } = await appel({ produit: "carte_60", acheteur: PARTICULIER, accord: true });
  const { demande } = sessions[url.split("/").pop()];
  assert.deepEqual([demande["line_items[0][price_data][unit_amount]"], demande["metadata[credits]"]], ["1099", "70"]);
});

test("paiement confirmé plus tard : rien au premier événement, crédits au second, une seule fois", async () => {
  const { evenement, payer, achetes } = decor();
  const s = await payer();
  await evenement("checkout.session.completed", { ...s, payment_status: "unpaid" });
  assert.equal(await achetes(), 0);
  await evenement("checkout.session.async_payment_succeeded", s);
  await evenement("checkout.session.async_payment_succeeded", s);
  assert.equal(await achetes(), 60);
});

test("payer pour l'établissement : seulement le compte du directeur, ni un particulier, ni un enseignant avec son code ; une demande en attente paie seulement l'année", async () => {
  const { env, m, appel, directeur, sessions } = decor();
  const essayer = (acheteur, produit, options) => appel({ produit, acheteur, accord: true }, options);
  // Compte personnel
  assert.equal((await appel()).etablissement, false);
  assert.equal((await essayer(ECOLE, "carte_3")).statut, 403);
  assert.equal((await essayer(ECOLE, "recharge_10")).statut, 403);
  assert.equal((await essayer(PARTICULIER, "recharge_10")).statut, 400);
  // Demande en attente
  m.set("utilisateur:" + EMAIL, JSON.stringify({ email: EMAIL, demande_etablissement: { nom: "École", personnes: 10 } }));
  assert.deepEqual((await appel()).produits.map((p) => p.id), ["annee_10", "annee_30", "annee_75", "annee_200"]);
  assert.equal((await essayer(PARTICULIER, "carte_3")).statut, 403);
  assert.equal((await essayer(ECOLE, "recharge_10")).statut, 400);
  env.ANNEE_EN_LIGNE = "non";
  assert.equal((await appel()).ouvert, false);
  assert.equal((await essayer(ECOLE, "annee_10")).statut, 400);
  env.ANNEE_EN_LIGNE = "oui";
  // Directeur
  directeur();
  assert.equal((await essayer(PARTICULIER, "recharge_10")).statut, 403);
  assert.equal((await essayer(ECOLE, "carte_3")).statut, 400);
  assert.equal(Object.keys(sessions).length, 0);
  assert.ok((await essayer(ECOLE, "recharge_10")).url);
  // Enseignant de cet établissement
  m.set(clePoste(EMAIL, "0123456789abcdef"), JSON.stringify({ id: "0123456789abcdef", nom: "Mme Martin" }));
  const cookie = (await fabriquerCookiePoste(env.TESTEURS, EMAIL, "0123456789abcdef")).split(";")[0];
  assert.ok(await posteReconnu(new Request("https://test.numeduc.fr/", { headers: { Cookie: cookie } }), env.TESTEURS)); // son code est bien valable
  assert.equal((await appel(null, { cookie })).statut, 401);
  assert.equal((await essayer(ECOLE, "recharge_10", { cookie })).statut, 401);
});

const dans = (jours, ans = 0) => { const d = new Date(new Date(Date.now() + jours * 86400000).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" }) + "T12:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() + ans); return d.toISOString().slice(0, 10); };

test("année payée : le compte s'ouvre une seule fois, avec ses crédits et sa facture ; remboursée, il se ferme", async () => {
  const { env, demande, fiche, payer, appel, evenement, achetes, mails } = decor();
  demande();
  assert.equal((await appel()).acheteur.directeur, "X"); // nom du compte, proposé
  const s = await payer("annee_30", ECOLE);
  assert.equal(s.amount_total, 31900);
  await Promise.all([evenement("checkout.session.completed", s), appel({ session: s.id }, RETOUR)]);
  assert.equal(await evenement("checkout.session.completed", s), 200);
  assert.equal(fiche().etablissement.jusqu, dans(0, 1));
  assert.equal(fiche().etablissement.personnes, 30);
  assert.equal(fiche().etablissement.nom, "École");
  assert.equal(fiche().demande_etablissement, undefined);
  assert.equal(fiche().facturation.directeur, "Dominique Exemple");
  assert.equal(fiche().facturation.engagement, undefined);
  assert.equal(await achetes(), 1200);
  assert.equal(factures(env).length, 1);
  assert.match(mails[0].text, /ouvert jusqu'au [\s\S]*319,00 €/);
  assert.match(texte(pdfFacture(factures(env)[0])), /1 an, jusqu/);
  const suite = await payer("annee_75", ECOLE);
  await evenement("checkout.session.completed", suite);
  assert.deepEqual([fiche().etablissement.jusqu, fiche().etablissement.personnes], [dans(0, 2), 75]);
  const rembourse = (x) => evenement("charge.refunded", { refunded: true, payment_intent: x.payment_intent });
  await rembourse(suite); await rembourse(suite);
  assert.deepEqual([fiche().etablissement.jusqu, fiche().etablissement.personnes], [dans(0, 1), 30]);
  await rembourse(s);
  assert.ok(fiche().etablissement.jusqu < dans(-15));
  assert.equal(await achetes(), 0);
  assert.equal(factures(env).filter((f) => f.centimes < 0).length, 2);
});

test("virement : rien avant l'argent, puis facture, et compte fermé jusqu'au déblocage ; un seul mail au directeur", async () => {
  const { demande, fiche, appel, evenement, sessions, achetes, env, admin, mails } = decor();
  env.CONTACT_TO = "admin@example.com";
  assert.equal((await appel({ produit: "carte_3", acheteur: PARTICULIER, accord: true, moyen: "virement" })).statut, 400);
  demande();
  const ouvrir = async () => sessions[(await appel({ produit: "annee_10", acheteur: ECOLE, moyen: "virement" })).url.split("/").pop()];
  const s = await ouvrir();
  assert.equal(s.demande["allowed_payment_method_types[0]"], "customer_balance");
  assert.equal(s.demande.customer, "cus_1");
  assert.equal(s.demande.customer_email, undefined);
  assert.equal((await ouvrir()).demande.customer, "cus_1");
  // Retour sur le site avant l'événement de Stripe, ou sans lui : le virement est noté, une seule fois.
  assert.deepEqual(await appel({ session: s.id }, RETOUR), { statut: 200, credits: 0, virement: true });
  assert.equal((await appel()).virements.length, 1);
  await evenement("checkout.session.completed", s);
  assert.equal((await appel()).virements.length, 1);
  assert.equal(fiche().etablissement, undefined);
  assert.equal(await achetes(), 0);
  const [v] = (await appel()).virements;
  assert.deepEqual([v.centimes, v.statut, v.reference, v.bic, v.facture, v.email], [22900, "attendu", "ABCD1234", "ESSAIFRP", "", undefined]);
  assert.equal((await admin({ id: (await admin()).virements[0].id })).statut, 409); // argent pas encore reçu
  s.payment_status = "paid";
  await evenement("checkout.session.async_payment_succeeded", s);
  await evenement("checkout.session.completed", { ...s, payment_status: "unpaid" }); // événements dans le désordre
  assert.equal(await evenement("checkout.session.async_payment_succeeded", s), 200);
  const attente = await appel();
  assert.deepEqual([attente.ouvert, attente.virements.length, attente.virements[0].statut, attente.virements[0].facture], [false, 1, "recu", factures(env)[0].numero]);
  assert.equal((await appel({ produit: "annee_10", acheteur: ECOLE })).statut, 409);
  assert.equal(fiche().etablissement, undefined);
  assert.equal(await achetes(), 0);
  assert.deepEqual(mails.map((m) => m.to), ["admin@example.com"]);
  const { id } = (await admin()).virements[0];
  assert.equal((await admin({ id })).statut, 200);
  assert.equal((await admin({ id })).statut, 409);
  assert.equal(await evenement("checkout.session.async_payment_succeeded", s), 200);
  assert.equal(await achetes(), 400);
  assert.equal(factures(env).length, 1);
  assert.deepEqual(mails.map((m) => m.to), ["admin@example.com", EMAIL]);
  assert.doesNotMatch(mails[1].text, /à compléter/);
  assert.match(mails[1].text, /bien reçu votre virement de 229,00 €[\s\S]*ouvert jusqu'au/);
  assert.equal((await appel()).virements.length, 0);
  assert.equal(fiche().etablissement.jusqu, dans(0, 1));
  assert.match(texte(pdfFacture(factures(env)[0])), /par virement bancaire/);
});

test("devis payé : son prix est tenu, le bon de commande s'ajoute, il ne se paie qu'une fois et par son compte", async () => {
  const { env, demande, devis, appel, evenement, sessions } = decor();
  demande(); demande(AUTRE);
  const { numero } = await devis({ produit: "annee_10", client: { ...ECOLE, engagement: "" } });
  assert.ok(numero);
  env.BUDGET.sql.prepare("INSERT OR REPLACE INTO credits_reglages VALUES ('offres', ?)").run(JSON.stringify([{ personnes: 10, prix: 500, credits: 400, recharge: 49 }]));
  assert.equal((await appel({ devis: numero, moyen: "carte" }, { email: AUTRE })).statut, 409);
  const s = sessions[(await appel({ devis: numero, moyen: "carte", engagement: "EJ-1" })).url.split("/").pop()];
  assert.equal(s.amount_total, 22900);
  s.payment_status = "paid";
  await evenement("checkout.session.completed", s);
  assert.equal((await devis()).devis[0].statut, "accepte");
  assert.equal((await appel({ devis: numero, moyen: "carte" })).statut, 409);
  const pdf = texte(pdfFacture(factures(env)[0]));
  assert.ok(pdf.includes(numero) && pdf.includes("EJ-1"));
});

test("virement rendu avant le déblocage : un avoir, plus rien à débloquer ; recharge par virement d'un compte ouvert : automatique", async () => {
  const { demande, directeur, appel, evenement, sessions, achetes, env, admin, fiche } = decor();
  const virement = async (produit) => { const s = sessions[(await appel({ produit, acheteur: ECOLE, moyen: "virement" })).url.split("/").pop()]; await evenement("checkout.session.completed", s); s.payment_status = "paid"; await evenement("checkout.session.async_payment_succeeded", s); return s; };
  demande();
  const s = await virement("annee_10"), { id } = (await admin()).virements[0];
  await evenement("charge.refunded", { refunded: true, payment_intent: s.payment_intent });
  assert.deepEqual(factures(env).map((f) => f.centimes), [22900, -22900]);
  assert.equal((await admin({ id })).statut, 409);
  assert.equal(fiche().etablissement, undefined);
  directeur();
  await virement("recharge_10");
  assert.equal(await achetes(), 400);
  assert.equal((await admin()).virements.length, 0);
});

test("UAI et FINESS : facultatifs, vérifiés, gardés selon le type d'établissement", async () => {
  const { lireAcheteur } = await import("../src/acheteur.js");
  const lire = (plus) => lireAcheteur({ ...ECOLE, genre: "scolaire", ...plus });
  assert.equal(lire({ uai: "012 3456a" }).acheteur.uai, "0123456A");
  assert.equal(lire({ uai: "12" }).champ, "uai");
  assert.equal(lire({ finess: "750000001" }).acheteur.finess, undefined);
  const medico = lire({ genre: "medicosocial", uai: "0123456A", finess: "2A0000018" }).acheteur;
  assert.deepEqual([medico.uai, medico.finess], [undefined, "2A0000018"]);
  assert.equal(lire({ genre: "medicosocial", finess: "abc" }).champ, "finess");
});

test("factures, avoirs et achats effacés 10 ans après la fin de leur année, jamais avant", async () => {
  const { env, appel } = decor(), sql = env.BUDGET.sql;
  await appel(); // crée les tables
  let rang = 0;
  const achat = (id, ts, statut = "fait") => sql.prepare("INSERT INTO credits_achats (id, compte, ts, produit, credits, statut) VALUES (?, 'c', ?, 'p', 3, ?)").run(id, ts, statut);
  const facture = (id, annee, serie = "F") => sql.prepare("INSERT INTO factures VALUES (?, ?, ?, ?, ?, 'c', ?, 99, '{}')").run(serie + ++rang, serie, annee, rang, id, annee + "-06-01T10:00:00.000Z");
  achat("vieux", "2026-01-02T10:00:00.000Z"); facture("vieux", 2026);
  achat("nouvel-an", "2026-12-31T23:30:00.000Z"); facture("nouvel-an", 2027); // déjà 2027 à Paris
  achat("avoir-2027", "2026-12-20T10:00:00.000Z"); facture("avoir-2027", 2026); facture("avoir-2027", 2027, "A");
  achat("en-cours", "2026-05-01T10:00:00.000Z", "retractation"); facture("en-cours", 2026);
  achat("google", "2026-05-01T10:00:00.000Z");
  const reste = () => [sql.prepare("SELECT id FROM credits_achats ORDER BY id").all().map((x) => x.id), sql.prepare("SELECT achat FROM factures ORDER BY achat").all().map((x) => x.achat)];
  const tout = reste();
  await purgerAchats(env.BUDGET, new Date("2036-12-31T22:30:00Z")); // 23 h 30 à Paris
  assert.deepEqual(reste(), tout);
  await purgerAchats(env.BUDGET, new Date("2036-12-31T23:30:00Z")); // 1er janvier 2037 à Paris
  assert.deepEqual(reste(), [["avoir-2027", "en-cours", "nouvel-an"], ["avoir-2027", "avoir-2027", "en-cours", "nouvel-an"]]);
  await purgerAchats(env.BUDGET, new Date("2038-01-02T10:00:00Z"));
  assert.deepEqual(reste(), [["en-cours"], ["en-cours"]]);
});

test("deux cookies de session du même nom : seul celui signé par ce site compte, dans les deux ordres", async () => {
  const ici = decor().env.TESTEURS, ailleurs = decor().env.TESTEURS;
  await ailleurs.put("reglage:secret", "autre-cle-de-signature");
  const valeur = async (p) => (await p).split(";")[0];
  await ici.put(clePoste(EMAIL, "0123456789abcdef"), JSON.stringify({ id: "0123456789abcdef", nom: "Sacha" }));
  await ici.put("utilisateur:" + EMAIL, JSON.stringify({ email: EMAIL, etablissement: { nom: "École", jusqu: "" } }));
  const bon = await valeur(fabriquerCookie(ici, EMAIL)), autre = await valeur(fabriquerCookie(ailleurs, AUTRE)), perime = await valeur(fabriquerCookie(ici, EMAIL, -1));
  const poste = await valeur(fabriquerCookiePoste(ici, EMAIL, "0123456789abcdef"));
  const avec = (...c) => new Request("https://test.numeduc.fr/", { headers: { Cookie: c.join("; ") } });
  for (const c of [[autre, bon], [bon, autre], [perime, bon]]) assert.equal(await compteReconnu(avec(...c), ici), EMAIL);
  for (const c of [[autre], [perime], [autre, perime], [poste]]) assert.equal(await compteReconnu(avec(...c), ici), "");
  assert.equal((await posteReconnu(avec(autre, poste), ici)).nom, "Sacha");
  assert.equal(await posteReconnu(avec(autre, bon), ici), null);
});

test("virement pas encore accepté par Stripe : ni proposé, ni accepté, ni écrit sur le devis ; la carte marche", async () => {
  const { demande, appel, env } = decor();
  demande();
  assert.equal((await appel()).virement, true);
  env.VIREMENT = "non";
  const d = await appel();
  assert.deepEqual([d.ouvert, d.virement], [true, false]);
  const refus = await appel({ produit: "annee_10", acheteur: ECOLE, moyen: "virement" });
  assert.deepEqual([refus.statut, refus.erreur], [400, "moyen"]);
  assert.equal((await appel({ devis: "TEST-D-2026-0001", moyen: "virement" })).erreur, "moyen");
  assert.match((await appel({ produit: "annee_10", acheteur: ECOLE, moyen: "carte" })).url, /cs_test_/);
});
