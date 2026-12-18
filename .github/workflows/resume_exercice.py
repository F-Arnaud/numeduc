# Résume un exercice renvoyé par /api/exoeduc en une annotation lisible (questions, réponses, explications).
import json, os, sys

d = json.load(open(sys.argv[1]))
if "erreur" in d:
    print("::warning title=Test /api/exoeduc::erreur : " + d["erreur"])
    sys.exit(0)
e = d["exercice"]
lignes = [f"{e['type']} | {e['niveau']} | {e['notion']['id']} | {e['titre']} | leçon : {e.get('lecon', {}).get('titre', '-')} | {len(e['items'])} items | {os.environ.get('DUREE', '?')} s",
          "Consigne : " + e["consigne"]["texte"] + (" | Exemple : " + e["consigne"]["exemple"] if e["consigne"].get("exemple") else "")]
for it in e["items"]:
    t = e["type"]
    if t == "texte_a_trous":
        q = "".join(s if isinstance(s, str) else "[" + s["trou"] + ("|" + "|".join(s.get("variantes") or []) if s.get("variantes") else "") + "]" for s in it["segments"])
    elif t == "qcm":
        q = it["question"] + " : " + " / ".join(("*" if i in it["bonnes"] else "") + c for i, c in enumerate(it["choix"]))
    elif t == "calcul":
        q = it["operation"] + " = " + it["reponse"]
    elif t == "vrai_faux":
        q = it["affirmation"] + " -> " + ("VRAI" if it["reponse"] else "FAUX")
    elif t in ("association", "frise", "legende"):
        q = " ; ".join(it["gauche"][g] + " = " + it["droite"][dd] for g, dd in it["paires"])
    elif t == "entourer":
        q = it["question"] + " : " + " / ".join(("*" if i in it["bonnes"] else "") + c for i, c in enumerate(it["choix"]))
    elif t == "surligner":
        q = "".join(s if isinstance(s, str) else "[" + s["cible"] + "]" for s in it["segments"])
    elif t == "barrer_intrus":
        q = " / ".join(("X" if i == it["intrus"] else "") + c for i, c in enumerate(it["liste"]))
    elif t == "colorier":
        q = " ; ".join(c + "=" + it["code"][r]["couleur"] for c, r in zip(it["elements"], it["reponses"]))
    else:
        q = it["question"] + " -> " + it["reponse"] + (" (" + "|".join(it.get("variantes") or []) + ")" if it.get("variantes") else "")
    lignes.append(f"{it['id']}. {q}  [expl. {it.get('explication', '')}]" + (f" [source {it['source']}]" if it.get("source") else ""))
texte = "%0A".join(l.replace("%", "%25").replace("\n", " ") for l in lignes)
print("::notice title=Test /api/exoeduc::" + texte)
