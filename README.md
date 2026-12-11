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
