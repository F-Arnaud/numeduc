# Fabrique src/charte-pdf.js : police Nunito et logo du site, prêts à être intégrés aux devis et factures (src/pdf.js).
#   pip install fonttools brotli && python3 tools/charte-pdf.py
# À relancer seulement si le logo ou la police du site change. La police (licence OFL) est réduite aux signes de Windows-1252.
import base64, io, json, re, zlib
from pathlib import Path
from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

RACINE = Path(__file__).resolve().parent.parent
LATIN = RACINE / "public/assets/fonts/nunito-latin-wght-normal.woff2"
# Š, Ž, Ÿ… : dans le fichier « latin étendu » de PictoEduc.
ETENDU = next((RACINE / "public/pictoeduc-app/assets").glob("nunito-latin-ext-wght-normal-*.woff2"))
SIGNES = {c: ord(bytes([c]).decode("cp1252")) for c in range(32, 256) if c not in (127, 129, 141, 143, 144, 157)}


def reduire(chemin, graisse, signes):
    f = instantiateVariableFont(TTFont(chemin), {"wght": graisse})
    o = Options()
    o.hinting, o.layout_features, o.notdef_outline = False, [], True
    o.drop_tables += ["GSUB", "GPOS", "GDEF", "STAT", "DSIG", "gasp", "meta"]
    s = Subsetter(o)
    s.populate(unicodes=signes)
    s.subset(f)
    f.flavor = None
    return f


def police(nom, graisse):
    voulus = set(SIGNES.values())
    connus = set(TTFont(LATIN).getBestCmap())
    f = reduire(LATIN, graisse, voulus & connus)
    if voulus - connus:
        fichiers = []
        for i, x in enumerate((f, reduire(ETENDU, graisse, voulus - connus))):
            fichiers.append(f"/tmp/nunito-{graisse}-{i}.ttf")
            x.save(fichiers[-1])
        f = Merger().merge(fichiers)
    for t in ("GSUB", "GPOS", "GDEF"):
        if t in f:
            del f[t]
    cmap, em = f.getBestCmap(), f["head"].unitsPerEm
    absents = [chr(u) for u in voulus if u not in cmap]
    print(nom, "signes absents :", absents)
    echelle = lambda v: round(v * 1000 / em)
    largeurs = [echelle(f["hmtx"][cmap[SIGNES[c]]][0]) if c in SIGNES and SIGNES[c] in cmap else 0 for c in range(32, 256)]
    sortie = io.BytesIO()
    f.save(sortie)
    brut = sortie.getvalue()
    t = f["head"]
    return {
        "nom": "NUMEDU+" + nom, "largeurs": largeurs, "cadre": [echelle(v) for v in (t.xMin, t.yMin, t.xMax, t.yMax)],
        "haut": echelle(f["hhea"].ascent), "bas": echelle(f["hhea"].descent), "capitales": echelle(getattr(f["OS/2"], "sCapHeight", 705)),
        "taille": len(brut), "fichier": base64.b64encode(zlib.compress(brut, 9)).decode(),
    }


def logo():
    """Dessin du logo en ordres PDF, dans le repère du SVG (carré de 1955, coin en 46, 46)."""
    svg = (RACINE / "public/assets/logo/numeduc-logo-icone.svg").read_text()
    assert 'viewBox="46 46 1955 1955"' in svg
    teinte = lambda h: " ".join(f"{int(h[i:i + 2], 16) / 255:.3f}".rstrip("0").rstrip(".") for i in (1, 3, 5)) if len(h) == 7 else "1 1 1"

    def cadre(x, y, l, h, r):
        k = r * 0.4477
        X, Y = x + l, y + h
        return (f"{x + r} {y} m {X - r} {y} l {X - k:.0f} {y} {X} {y + k:.0f} {X} {y + r} c {X} {Y - r} l {X} {Y - k:.0f} {X - k:.0f} {Y} {X - r} {Y} c "
                f"{x + r} {Y} l {x + k:.0f} {Y} {x} {Y - k:.0f} {x} {Y - r} c {x} {y + r} l {x} {y + k:.0f} {x + k:.0f} {y} {x + r} {y} c h")

    ordres = []
    for balise in re.findall(r"<(?:rect|path)[^>]*>", svg):
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', balise))
        if balise.startswith("<rect"):
            chemin = cadre(*(float(a[c]) for c in ("x", "y", "width", "height", "rx")))
        else:
            jetons, chemin, i, ordre = re.findall(r"[A-Za-z]|-?[\d.]+", a["d"]), [], 0, ""
            while i < len(jetons):
                if jetons[i].isalpha():
                    ordre = jetons[i]
                    i += 1
                    if ordre == "M" and chemin:
                        chemin.append("h")
                    continue
                n = {"M": 2, "L": 2, "C": 6}[ordre]
                chemin.append(" ".join(f"{float(v):.0f}" for v in jetons[i:i + n]) + {"M": " m", "L": " l", "C": " c"}[ordre])
                i += n
                ordre = "L" if ordre == "M" else ordre
            chemin = " ".join(chemin) + " h"
        if a.get("fill") not in (None, "none"):
            ordres.append(f"{teinte(a['fill'])} rg {chemin} f*")
        if a.get("stroke") and a.get("fill") == "none":
            ordres.append(f"{teinte(a['stroke'])} RG {a['stroke-width']} w {chemin} S")
    return "\n".join(ordres)


donnees = {"normal": police("Nunito-Regular", 400), "gras": police("Nunito-ExtraBold", 800)}
(RACINE / "src/charte-pdf.js").write_text(
    "// Fichier fabriqué par tools/charte-pdf.py : ne pas modifier à la main.\n"
    "// Police Nunito (licence OFL), réduite, et logo du site, en ordres de dessin PDF.\n"
    f"export const NUNITO = {json.dumps(donnees, separators=(',', ':'))};\n"
    f"export const LOGO = {{ x: 46, y: 46, cote: 1955, ordres: {json.dumps(logo())} }};\n")
