# numeduc.fr

Site statique de NumEduc, servi par le Worker Cloudflare « numeduc » (Custom Domain numeduc.fr et www.numeduc.fr).

- `public/` : le site (HTML, CSS, JS, images). C'est ce qui est mis en ligne.
- `src/` et `wrangler.jsonc` : le code du Worker (formulaire `POST /api/contact`) et sa configuration. Aucun secret ici : l'adresse de réception est un secret Cloudflare (`CONTACT_TO`).
- `tools/` : le générateur des pages (`build.py`) et les tests d'accessibilité (axe-core, html-validate).

## Publication

Le dépôt est relié au Worker par Cloudflare Workers Builds : chaque modification enregistrée sur la branche `main` est publiée automatiquement (`npx wrangler deploy`).

Pour revenir à une version précédente : tableau de bord Cloudflare > Workers > numeduc > Deployments.

## Régénérer les pages

```
python3 tools/build.py          # écrit dans public/
```
Les fichiers `public/style.css`, `public/a11y.*`, `public/contact-form.*` et `public/anim.js` sont édités à la main.

## Publication
Chaque modification envoyée sur `main` est publiée automatiquement sur numeduc.fr
(action « Publier sur numeduc.fr », avec vérification des pages et du formulaire).
- `public/` : le site (généré par `tools/build.py`) ; `public/_headers` : en-têtes de sécurité.
- `src/` : le Worker (formulaire `/api/contact`) ; `wrangler.jsonc` : sa configuration.
- Secrets GitHub : `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Le destinataire du formulaire
  (`CONTACT_TO`) est un secret Cloudflare, jamais dans ce dépôt.
- Revenir en arrière : Cloudflare › Workers › numeduc › Déploiements › choisir une version › « Rollback ».

## Formulaire : protection antibot
Sans clé ni service tiers : champ piège invisible (`siteweb`), jeton signé et horodaté ajouté par le Worker
à l'affichage de `/contact` (envoi refusé s'il manque, s'il a plus de 24 h, ou s'il arrive moins de 3 s après
l'affichage), et 3 liens au maximum dans le message. Option : un secret Cloudflare `FORM_SECRET` remplace la clé
de signature dérivée de `CONTACT_TO`.

## PictoEduc (/pictoeduc)
- PictoEduc s'ouvre en plein écran à `/pictoeduc-app` (l'ancienne adresse `/pictoeduc` y renvoie). Onglet du menu et fiche générés par `tools/build.py`.
- `public/pictoeduc-app/` : l'application PictoEduc compilée. Code source : dépôt privé `numeduc-pictos`,
  dossier `generateur-ia/`. Pour la mettre à jour : `npm run build:numeduc` dans ce dossier, puis remplacer
  `public/pictoeduc-app/` par le contenu de `dist-numeduc/`.
- L'API de PictoEduc (images et bibliothèque) est servie par pictoeduc.numeduc.fr (dépôt `numeduc-pictos`), plus par ce site.

## ExoEduc (/exoeduc-app, /api/exoeduc)
- ExoEduc est en ligne sur numeduc.fr : carte d’accueil, fiche de la page Applications et onglet du bandeau, générés par `tools/build.py`, tous pointent vers `/exoeduc-app/`. L’adresse `/exoeduc` y renvoie.
- `public/exoeduc-app/` : l'application compilée (déploiement séparé, ne pas l’écraser depuis ce dépôt). Code source : dépôt `ExoEduc` (`npm run build`, puis copier `dist/` ici).
- `src/exoeduc/` : `POST /api/exoeduc`. Reçoit une `DemandeGeneration` (ExoEduc, `shared/exercice.ts`), appelle Mistral
  (clé `MISTRAL_API_KEY`, la même que Scan Manuscrit ; modèle `EXOEDUC_MODELE`), vérifie l'exercice comme
  `shared/valider.ts` (un second essai si la forme est fausse) et répond `{ exercice }` ou `{ erreur }`.
  Limite d'utilisation : les crédits du compte (`src/credits.js`), et rien d'autre.
- `src/exoeduc/programme.json` : copie du référentiel d'ExoEduc. À refaire quand il change :
  `npm i --no-save esbuild && node tools/exoeduc-programme.mjs ../ExoEduc`.
- Accès avec un compte NumEduc, comme les autres applis. Pour la réserver de nouveau aux testeurs : `ACCES` = « testeurs » dans le
  `wrangler.jsonc` du dépôt ExoEduc (exoeduc.numeduc.fr) et `EXOEDUC_ACCES` ici (`/api/exoeduc`). La préversion n'est pas concernée.
- Préversion de test : `.github/workflows/preversion.yml` publie le Worker séparé `numeduc-preview` sur
  https://test.numeduc.fr (et son adresse workers.dev) ; numeduc.fr n'est pas touché, pages non indexées à chaque push sur une branche de préversion.

## Comptes (/inscription, /connexion, /connexion-pro, /compte-etablissement, /mon-compte, /api/compte)
- `src/comptes.js` : compte sans mot de passe, lien reçu par mail, toute adresse vérifiée. Suppression par la personne sur `/mon-compte`.
- Interrupteur de `/admin` (`reglage:acces`) : « tous », « inscrits » (compte obligatoire) ou « testeurs ». Une appli dont
  la copie de `src/acces-testeurs.js` ne connaît pas « inscrits » reste ouverte à tous : publier les applis avant de l'activer.
- `src/acces-testeurs.js` est recopié tel quel dans ExoEduc, docadapt et numeduc-pictos.

## Compte établissement (logiciel PC)
- Une école, une institution ou une entreprise a un seul compte. `/admin/utilisateurs` > « Gérer » > « En faire un compte établissement ».
- `/compte-etablissement` (`public/etablissement.js`) montre l'offre lue sur `/api/offres` et enregistre la demande ; le compte s'ouvre quand le paiement est enregistré.
- Le directeur crée sur `/mon-compte` un code par collègue, à son nom ; chacun le tape une fois dans le logiciel, avec son adresse
  professionnelle. Le code est attaché à la première adresse donnée, dont seule l'empreinte est gardée
  (`POST /api/compte/activation`, `src/postes.js`). Il peut aussi le faire dans le logiciel, avec son code directeur.
- Le même code et la même adresse marchent sur tous ses appareils : logiciel PC, applis web (`/connexion-pro`) et application
  Android NumEduc (`/connexion-app/numeduc/…`, qui reçoit la session du poste, jamais celle du compte).
- Le directeur donne à l'ouverture les informations légales du devis et de la facture (`fiche.facturation`, `src/etablissement.js`). Types d'établissement : `GENRES` (`src/acheteur.js`), une ligne par type.
- Les fins d'adresse acceptées se règlent pour chaque établissement dans `/admin/utilisateurs` (`src/adresses-pro.js`).
  À l'ouverture : l'Éducation nationale ; pour un établissement médico-social, la fin d'adresse du directeur, qui ne peut pas être une
  messagerie grand public (`src/adresses-grand-public.js`).
- Le directeur voit les crédits qui restent, jamais qui les utilise : ce n'est pas enregistré.
- Un seul prix par an, crédits compris, et des recharges (`src/offres.js`). Les montants se changent dans `/admin/utilisateurs`,
  où l'administrateur enregistre aussi chaque paiement reçu. Quinze jours après la fin de l'année payée, les ordinateurs reliés
  ne créent plus rien (`etatAbonnement`). Leurs créations sont aussi refusées à zéro crédit, même en mode « compter ».
- Un ordinateur relié dépense les crédits du compte et ne peut rien gérer : `compteReconnu` l'ignore, seuls `payeurReconnu`
  et `verifierAcces` l'acceptent. Ne jamais les employer pour une action de gestion (achat, suppression…).
- `src/credits.js` et `src/acces-testeurs.js` sont à recopier dans ExoEduc, docadapt et numeduc-pictos : avec une ancienne
  copie, une application ne reconnaît pas les ordinateurs reliés.

## Devis (/admin/devis, privé)
- `src/devis.js` : création, suivi (brouillon, envoyé, accepté, refusé) et PDF (`src/pdf.js`). Tables `devis` et `devis_reglages`, base BUDGET.
- L'adresse, le téléphone et l'IBAN se saisissent dans la page : jamais dans ce dépôt, qui est public.
- Devis fait par le directeur depuis son compte (`/api/compte/devis`, `src/devis-etablissement.js`) : prix lus dans l'admin,
  même liste de suivi. Ouvert par `DEVIS_DIRECTEUR` dans `wrangler.jsonc`.
- Un devis non accepté est effacé un an après sa dernière modification (tâche horaire) ; son numéro n'est jamais redonné.
- Tests : `node --test tools/test-devis.mjs`.

## FluxEduc (/fluxeduc-app, /api/fluxeduc), en développement
- Visible dans le menu, l'accueil et la page Applications, avec les rubans « Réservé aux testeurs ! » et « En développement ». Présentation publique : `/creer-fiche-de-cours-adaptee`. L'application elle-même n'est pas indexée.
- Les 5 pages de présentation (voir `public/sitemap.xml`) sont liées seulement depuis la page À propos (`/projet`), pas depuis l’accueil ni la page Applications (choix d’Arnaud, 24/12/2026).
- Guide pratique `/adapter-cours-eleve-dyslexique` (et son mémo PDF dans `public/assets/guides/`) : lié depuis À propos et la page TextEduc seulement.
- `public/fluxeduc-app/`, `src/fluxeduc/moteur.js` et `src/fluxeduc/empreintes.js` viennent du dépôt `FluxEduc`
  (`npm run build:numeduc -- ../numeduc`) : ne pas les modifier ici.
- `src/fluxeduc/index.js` : accès et API. Utilise la clé `MISTRAL_API_KEY` du site.
- `src/fluxeduc/photo.ts` : photos des documents (`/api/scan` appelé depuis `/fluxeduc-app`), lues par un OCR simple,
  sans la correction de Scan Manuscrit (choix d'Arnaud, 26/12/2026, pour le coût). Comprises dans le prix de la fiche.
- Accès et crédits : un compte NumEduc, comme les autres applis (`FLUXEDUC_ACCES` = « testeurs » la réserve de nouveau),
  puis les crédits du compte, seule limite d'utilisation. Compteur Budget : `fluxeduc-web`.

## EViC-Adapt et BCN : outils réservés aux testeurs
- `public/evic-adapt-app` et `public/bcn-app`, copiés d'afapf.github.io le 02/01/2027 (Chart.js 4.4.0 servi ici, nom d'auteur retiré,
  mode hors ligne de BCN coupé : il garderait l'appli ouverte après un retrait d'accès). Accès : `src/outils-testeurs.js`.

## Scan Manuscrit : photo prise au téléphone depuis un ordinateur
- Sur ordinateur, « Prendre une photo » affiche un QR code. Le téléphone ouvre `/scan-manuscrit-app?relais=CODE`,
  prend la photo et l'envoie ; l'ordinateur la relève toutes les 2 secondes et passe au cadrage.
- `src/scan-manuscrit/relais.ts` : `/api/scan/relais` (POST ouvre, PUT envoie, GET relève), un Durable Object
  `RelaisPhoto` par code (lecture immédiate, contrairement au KV). Photo effacée dès qu'elle est relevée, relais effacé
  30 min après la dernière activité. JPEG de 1,9 Mo au plus (le téléphone réduit la photo).
- `public/scan-manuscrit-app/qrcode.js` : générateur de QR code de Kazuhiko Arase (licence MIT), servi tel quel.
