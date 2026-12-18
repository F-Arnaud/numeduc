"""Publie dans la bibliothèque partagée de numeduc.fr chaque fiche de fiches/ pas encore publiée."""
import json, os, glob, urllib.request

URL = "https://numeduc.fr/api/exoeduc/bibliotheque/fiche"
ICI = os.path.dirname(os.path.abspath(__file__))
chemin_pub = os.path.join(ICI, "publiees.json")
pub = json.load(open(chemin_pub)) if os.path.exists(chemin_pub) else {}
for f in sorted(glob.glob(os.path.join(ICI, "fiches", "*.json"))):
    nom = os.path.basename(f)
    if nom in pub:
        continue
    req = urllib.request.Request(URL, data=open(f, "rb").read(), headers={"content-type": "application/json", "user-agent": "exemples-exoeduc"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            pub[nom] = {"id": json.load(r)["id"]}  # le jeton n'est pas gardé : l'administrateur peut retirer la fiche
        print(f"::notice title=Publiée::{nom} -> {pub[nom]['id']}")
    except urllib.error.HTTPError as e:
        print(f"::error title={nom}::HTTP {e.code} {e.read()[:300]!r}")
json.dump(pub, open(chemin_pub, "w"), indent=1)
