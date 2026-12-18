"""Génère sur la préversion chaque exercice demandé qui n'a pas encore de résultat (sortie/<fiche>-<n>.json).
Pour refaire un exercice : supprimer son fichier et pousser."""
import json, os, time, urllib.request, concurrent.futures as cf

URL = "https://test.numeduc.fr/api/exoeduc"
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, "sortie")
os.makedirs(SORTIE, exist_ok=True)

def un(x):
    chemin = os.path.join(SORTIE, f"{x['fiche']}-{x['n']}.json")
    if os.path.exists(chemin):
        return
    for essai in range(3):
        debut = time.time()
        try:
            req = urllib.request.Request(URL, data=json.dumps(x["demande"]).encode(), headers={"content-type": "application/json", "user-agent": "exemples-exoeduc"})
            with urllib.request.urlopen(req, timeout=240) as r:
                rep = json.load(r)
        except urllib.error.HTTPError as e:
            rep = {"erreur": f"HTTP {e.code} {e.read()[:300]!r}"}
        except Exception as e:
            rep = {"erreur": repr(e)}
        duree = round(time.time() - debut)
        if "exercice" in rep:
            json.dump(rep["exercice"], open(chemin, "w"), ensure_ascii=False, indent=1)
            print(f"::notice title={x['fiche']}-{x['n']}::{x['demande']['notionId']} {x['demande']['type']} ok en {duree} s")
            return
        print(f"::warning title={x['fiche']}-{x['n']} essai {essai+1}::{rep.get('erreur')}")
        time.sleep(5)

demandes = json.load(open(os.path.join(ICI, "demandes.json")))
with cf.ThreadPoolExecutor(3) as ex:
    list(ex.map(un, demandes))
