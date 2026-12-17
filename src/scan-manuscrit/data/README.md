# Données des indices lexicaux (`src/mistral/lexicon.ts`)

Listes compressées (gzip, une entrée par ligne, UTF-8), chargées une fois par instance. Taille totale : environ 1,3 Mo.
Elles servent uniquement à proposer au modèle de correction des mots proches d'un mot mal lu. Rien n'est remplacé automatiquement.

| Fichier | Entrées | Source | Licence | Filtre |
|---|---|---|---|---|
| `fr-mots.txt.gz` | 214 285 | Lexique Grammalecte v7.7, formes fléchies (https://grammalecte.net/dic/lexique-grammalecte-fr-v7.7.zip, © Olivier R., Dicollecte) | **MPL 2.0** (https://www.mozilla.org/MPL/2.0/) | sous-dictionnaires `*`, `M`, `R`, `C` ; formes en minuscules, lettres seules ; sans noms propres (`npr`, `prn`, `patr`) ; indice de fréquence ≥ 3 ; tri par nombre total d'occurrences décroissant |
| `fr-prenoms.txt.gz` | 13 393 | INSEE, fichier des prénoms 2025, national (https://www.insee.fr/fr/statistiques/fichier/8595130/prenoms-2025-nat_csv.zip) | Licence Ouverte 2.0 (Etalab) | prénoms donnés au moins 100 fois depuis 1900, tri par fréquence |
| `fr-noms.txt.gz` | 21 818 | INSEE, noms de famille 2008 (https://www.insee.fr/fr/statistiques/fichier/3536630/noms2008nat_txt.zip) | Licence Ouverte 2.0 (Etalab) | au moins 500 naissances 1891–2000, tri par fréquence |
| `fr-communes.txt.gz` | 32 486 | INSEE, Code officiel géographique 2025, communes (https://www.insee.fr/fr/statistiques/fichier/8377162/v_commune_2025.csv) | Licence Ouverte 2.0 (Etalab) | `TYPECOM = COM`, nom en typographie riche (`NCCENR`) |
| `fr-abreviations.txt.gz` | 173 | liste propre au projet (`scripts/lexicon/abreviations.txt`) | celle du projet | sigles et abréviations courants : scolaire (DM, SVT, CDI, PAP, AESH, ENT…), administratif, prise de notes (RDV, tps, pbl, Mme…) |

Attributions :
- Lexique Grammalecte : fichier non modifié dans son contenu, seulement filtré et trié ; source disponible à l'adresse ci-dessus,
  sous Mozilla Public License 2.0.
- INSEE : « Source : Insee, fichier des prénoms (édition 2025), fichier des noms de famille (2008), Code officiel géographique 2025 », réutilisés
  sous Licence Ouverte 2.0 ; extraits filtrés le 4 novembre 2026.

Reconstruction (dans `functions/scripts/lexicon/`, après avoir téléchargé et décompressé les sources ci-dessus dans ce dossier) :
```bash
python3 rank_words.py          # lexique-grammalecte-fr-v7.7.txt -> fr_idx3_ranked.txt
python3 build_data.py          # écrit ../../data/*.txt.gz (gzip déterministe, mtime 0)
```
