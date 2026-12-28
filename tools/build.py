import re
#!/usr/bin/env python3
"""Génère les pages HTML du site NumEduc dans /home/user/site."""
import json
from pathlib import Path

import os
OUT = Path(os.environ.get("OUT", str(Path(__file__).resolve().parent.parent / "public")))
BASE = "https://numeduc.fr"
NUMADAPT_URL_PUBLIC = "https://texteduc.numeduc.fr"  # TextEduc (anciennement NumAdapt)
PICTOEDUC_URL_PUBLIC = "https://pictoeduc.numeduc.fr"
EXOEDUC_URL_PUBLIC = "https://exoeduc.numeduc.fr"
FORM_HTML = Path(__file__).with_name("contact-form.html").read_text(encoding="utf-8")
FORM_HTML = FORM_HTML[FORM_HTML.index('<div class="ne-form">'):]

# ---------------------------------------------------------------- icônes
def icon(name, cls=""):
    paths = {
        "scolaire": '<path d="M3 9l9-5 9 5-9 5-9-5z"/><path d="M7 11.5V16c0 1.5 2.5 3 5 3s5-1.5 5-3v-4.5"/><path d="M21 9v5"/>',
        "adultes": '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 13.6c2.9 0 5 1.9 5 4.9"/>',
        "securite": '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6L12 3z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.4"/>',
        "ia": '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"/>',
        "file": '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h7M9.5 16.5h5"/>',
        "people": '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 13.6c2.9 0 5 1.9 5 4.9"/>',
        "app": '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M9.5 7.5h5M9.5 11h5"/>',
    }
    c = f' class="{cls}"' if cls else ""
    return (f'<svg{c} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>')

LOGO = '<img src="/assets/logo/numeduc-logo-icone.svg" alt="" width="48" height="48">'

CATS = {
    "scolaire": ("Scolaire &amp; familles", "Élèves, enseignants et parents."),
    "adultes": ("Seniors", "Garder le lien, à son rythme."),
    "securite": ("Sécurité numérique", "Arnaques, piratage, jeux en ligne, réseaux sociaux."),
    "ia": ("Intelligence artificielle", "Créer un agent IA, utiliser l’IA au quotidien."),
}

NAV = [("/", "Accueil"), ("/formations", "Formation"), ("/references", "Références"), ("/projet", "À propos"), ("/contact", "Contact")]
APP_NAV = [
    ("/creation-applications", "Applications", "", "Applications"),
    (PICTOEDUC_URL_PUBLIC, '<span class="app-pre">Picto</span><span class="app-educ">Educ</span>', "app-link app-picto", "PictoEduc"),
    (NUMADAPT_URL_PUBLIC, '<span class="app-pre">Text</span><span class="app-educ">Educ</span>', "app-link app-texte", "TextEduc"),
    ("/scan-manuscrit-app", '<span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span>', "app-link app-scan", "Scan Manuscrit"),
    (EXOEDUC_URL_PUBLIC, '<span class="app-pre">Exo</span><span class="app-educ">Educ</span>', "app-link app-exo", "ExoEduc"),
]

ANTIFLASH = """<script>
(function (r) {
  try {
    var s = parseInt(localStorage.getItem("numeduc-text-size"), 10);
    if (s >= -1 && s <= 3 && s !== 0) { r.setAttribute("data-text-size", String(s)); }
    if (localStorage.getItem("numeduc-contrast") === "high") { r.setAttribute("data-contrast", "high"); }
  } catch (e) { /* stockage indisponible */ }
  r.classList.add("js");
})(document.documentElement);
</script>"""

ORG_ID = BASE + "/#numeduc"
AREA = [
    {"@type": "City", "name": "Verdun", "containedInPlace": {"@type": "AdministrativeArea", "name": "Meuse"}},
    {"@type": "AdministrativeArea", "name": "Meuse"},
    {"@type": "AdministrativeArea", "name": "Grand Est"},
]
ORG = {
    "@type": "ProfessionalService",
    "@id": ORG_ID,
    "name": "NumEduc",
    "url": BASE + "/",
    "logo": BASE + "/assets/logo/numeduc-logo-google-720.png",
    "image": BASE + "/assets/og-image.png",
    "description": "Projet numérique participatif à Verdun (Meuse) : formations au numérique pour élèves (dont troubles DYS), enseignants, parents, seniors et EHPAD, sécurité numérique, intelligence artificielle, et création de sites et d’applications.",
    "slogan": "Un petit clic. Un grand pas vers l’autonomie.",
    "taxID": "52493706700030",
    "address": {"@type": "PostalAddress", "addressLocality": "Verdun", "addressRegion": "Grand Est", "addressCountry": "FR"},
    "areaServed": AREA,
    "knowsAbout": ["Inclusion numérique", "Troubles DYS", "Plan d’accompagnement personnalisé (PAP)", "Ordinateur en classe", "Sécurité numérique", "Intelligence artificielle", "Création d’applications"],
    "contactPoint": {"@type": "ContactPoint", "contactType": "customer service", "url": BASE + "/contact", "availableLanguage": "fr"},
}
ORG_REF = {"@id": ORG_ID}
WEBSITE = {"@type": "WebSite", "@id": BASE + "/#site", "url": BASE + "/", "name": "NumEduc", "inLanguage": "fr-FR", "publisher": ORG_REF}

def service(name, desc, path, types, audience=None):
    d = {"@type": "Service", "@id": BASE + path + "#service", "name": name, "description": desc, "url": BASE + path,
         "serviceType": types, "provider": ORG_REF, "areaServed": AREA}
    if audience:
        d["audience"] = [{"@type": "Audience", "audienceType": a} for a in audience]
    return d

def jsonld(path, title, nodes):
    graph = list(nodes)
    if path != "/":
        crumb = title.replace(" – NumEduc", "").replace("&amp;", "&")
        graph.append({"@type": "BreadcrumbList", "@id": BASE + path + "#fil", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Accueil", "item": BASE + "/"},
            {"@type": "ListItem", "position": 2, "name": crumb, "item": BASE + path}]})
    data = {"@context": "https://schema.org", "@graph": graph}
    out = json.dumps(data, ensure_ascii=False)
    json.loads(out)
    return '<script type="application/ld+json">' + out.replace("</", "<\\/") + "</script>"

def page(path, filename, title, description, body, active=None, extra_head="", extra_scripts="", ld=None, noindex=False, body_class="warm", ld_html=None):
    canonical = BASE + path
    if ld_html is None:
        if ld is True or ld is None:
            ld = [] if not noindex else None
        ld_html = jsonld(path, title, ld) if ld is not None else ""
    title = title.replace("&", "&amp;")
    description = description.replace("&", "&amp;")
    nav = []
    for href, label in NAV:
        cur = ' aria-current="page"' if label == active else ""
        nav.append(f'<li><a href="{href}"{cur}>{label}</a></li>')
    app_nav = []
    for href, label, cls, name in APP_NAV:
        cur = ' aria-current="page"' if name == active else ""
        klass = f' class="{cls}"' if cls else ""
        app_nav.append(f'<li><a href="{href}"{klass}{cur}>{label}</a></li>')
    robots = '<meta name="robots" content="noindex">\n' if noindex else ""
    canon = "" if noindex else f'<link rel="canonical" href="{canonical}">\n'
    html = f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
{robots}{canon}<meta name="theme-color" content="#582f87">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="NumEduc">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{BASE}/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/favicon.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
{ANTIFLASH}
<link rel="stylesheet" href="/a11y.css">
<link rel="stylesheet" href="/style.css">
{extra_head}<script src="/a11y.js" defer></script>
<script src="/anim.js" defer></script>
<script src="/nav.js" defer></script>
{extra_scripts}{ld_html + chr(10) if ld_html else ""}</head>
<body{(' class="' + body_class + '"') if body_class else ""}>
<a class="skip-link" href="#contenu">Aller au contenu</a>
<header class="site-header">
  <div class="container header-inner">
    <a class="brand brand--logo" href="/">{LOGO}<span class="visually-hidden">NumEduc – accueil. </span><span class="brand-phrase"><span>Un petit clic, </span><span>un grand pas </span><span>vers l’autonomie</span></span></a>
    <nav class="main-nav" aria-label="Navigation principale"><ul>{"".join(nav)}</ul></nav>
    <div class="a11y">
      <button type="button" class="a11y-toggle" aria-expanded="false" aria-controls="a11y-options"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg> Affichage</button>
      <div class="a11y-bar" id="a11y-options" role="group" aria-label="Options d’accessibilité">
        <button type="button" data-a11y="smaller">A−<span class="visually-hidden"> : réduire le texte</span></button>
        <button type="button" data-a11y="larger">A+<span class="visually-hidden"> : agrandir le texte</span></button>
        <button type="button" data-a11y="contrast" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg> Contraste</button>
        <button type="button" data-a11y="reset">Réinitialiser</button>
        <span class="visually-hidden" role="status" aria-live="polite" data-a11y-status></span>
      </div>
    </div>
  </div>
  <nav class="app-nav" aria-label="Applications"><div class="container"><ul>{"".join(app_nav)}</ul></div></nav>
</header>
<main id="contenu" tabindex="-1">
{body}
</main>
<footer class="site-footer">
  <div class="container footer-inner">
    <p>© 2026 NumEduc. Tous droits réservés.</p>
    <nav aria-label="Informations légales"><ul>
      <li><a href="/mentions-legales">Mentions légales</a></li>
      <li><a href="/confidentialite">Confidentialité</a></li>
      <li><a href="/contact">Contact</a></li>
    </ul></nav>
  </div>
</footer>
</body>
</html>
"""
    html = "\n".join(l.rstrip() for l in html.split("\n"))
    (OUT / filename).write_text(html, encoding="utf-8")

def ul(items):
    return "<ul>" + "".join(f"<li>{i}</li>" for i in items) + "</ul>"

def cat_chips(linked=True):
    out = ['<ul class="cat-chips">']
    for key, (label, hook) in CATS.items():
        inner = f'<span class="icon">{icon(key)}</span><span><strong>{label}</strong><span>{hook}</span></span>'
        if linked:
            out.append(f'<li class="cat cat--{key}"><a class="cat-chip" href="/accompagnement#{key}">{inner}</a></li>')
        else:
            out.append(f'<li class="cat cat--{key}"><div class="cat-chip">{inner}</div></li>')
    out.append("</ul>")
    return "".join(out)

# ---------------------------------------------------------------- blocs partagés
DEMO_STEPS = [
    ("Scanner", "Je récupère mon document.", "Une fiche papier ? Je la scanne pour pouvoir travailler dessus.", "Mon exercice.pdf", "Prêt à être ouvert"),
    ("Compléter", "Je complète mon exercice.", "J’écris mes réponses et j’annote la fiche avec les outils adaptés.", "Mon exercice — réponses.pdf", "Mes réponses sont ajoutées"),
    ("Enregistrer", "Je retrouve mon travail.", "Je donne un nom clair à mon fichier et je le range dans le bon dossier.", "Maths — exercice terminé.pdf", "Enregistré dans mon dossier Maths"),
    ("Transmettre", "Je transmets à mon enseignant.", "Je choisis le bon fichier et je le transmets avec l’outil utilisé en classe.", "Maths — exercice terminé.pdf", "Prêt à être transmis en classe"),
]

def demo():
    tabs = "".join(
        f'<button type="button" class="demo__tab" role="tab" id="tab-etape-{i}" aria-controls="etape-{i}" aria-selected="{"true" if i == 1 else "false"}"{"" if i == 1 else " tabindex=\"-1\""}>'
        f'<span class="demo__tab-num" aria-hidden="true">{i}</span><span class="demo__tab-label">{name}</span></button>'
        for i, (name, *_rest) in enumerate(DEMO_STEPS, 1))
    panels = "".join(
        f'<div class="demo__panel" id="etape-{i}">'
        f'<div><p class="step">Étape {i} · {name}</p><h3>{h}</h3><p>{t}</p></div>'
        f'<div class="file">{icon("file")}<div><strong>{f}</strong><span>{s}</span></div></div></div>'
        for i, (name, h, t, f, s) in enumerate(DEMO_STEPS, 1))
    return f"""<section class="section" aria-labelledby="demo-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Démonstration</p>
      <h2 id="demo-titre">La classe, ça se pratique</h2>
      <p class="lead">Choisissez une étape : voilà ce que nous apprenons ensemble.</p>
    </div>
    <div class="demo" data-demo>
      <div class="demo__tabs" role="tablist" aria-labelledby="demo-titre" hidden>{tabs}</div>
      <div class="demo__panels">{panels}</div>
    </div>
  </div>
</section>"""

DEMARCHE = """<section class="section" aria-labelledby="demarche-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">La démarche</p>
      <h2 id="demarche-titre">Apprendre en faisant</h2>
      <p class="lead">On essaie. On recommence. Et un jour, on sait faire.</p>
    </div>
    <ol class="steps">
      <li><h3>Partir de vous</h3><p>Identifier vos besoins, vos acquis et une action utile à réussir.</p></li>
      <li><h3>Essayer ensemble</h3><p>Pratiquer avec des explications et des supports adaptés.</p></li>
      <li><h3>Faire avec moins d’aide</h3><p>Répéter les gestes et vérifier que vous savez les réutiliser.</p></li>
    </ol>
    <p class="callout">Un accompagnement éducatif et pédagogique, complémentaire des professionnels qui vous suivent. Aucun diagnostic ni acte de rééducation.</p>
  </div>
</section>"""

TRAVEL = "Frais de déplacement en supplément : <strong>0,80 €/km</strong> au départ de <strong>Verdun (55100)</strong>."

# ================================================================ PAGES DU SITE
# Les gabarits ci-dessous correspondent aux pages actuellement publiées.
# public/ est régénéré à partir de ces contenus, du bandeau commun et des métadonnées.

PAGE_0 = r"""<section class="hero h-hero">
  <div class="container hero-grid">
    <div>
      <h1>Des élèves à besoins particuliers en classe ? Adaptez vos supports en quelques minutes.</h1>
      <ul class="h-plans" aria-label="Plans d’accompagnement concernés">
        <li>PAP</li><li>PPRE</li><li>PPS</li><li>Troubles DYS</li>
      </ul>
      <p class="lead">Textes à trous, exercices aérés, consignes en pictogrammes : des outils simples, pensés pour les enseignants et professeurs, de l’école au lycée, les éducateurs et les parents. Et une formation qui ouvre un an d’accès illimité aux applications.</p>
      <div class="btn-row">
        <a class="btn" href="/projet">En savoir plus sur NumEduc</a>
      </div>
    </div>
    <blockquote class="g-quote h-objectif"><p>Mon objectif pour NumEduc est simple : que numeduc.fr devienne un vrai appui pour adapter les supports, afin que ce travail ne repose plus uniquement sur les soirées des enseignants et sur leurs compétences en informatique.</p></blockquote>
    <div class="h-visuel">
    <div class="h-compteur" id="compteur-generations" hidden>
      <span class="h-compteur__feuille h-compteur__feuille--1" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--2" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--3" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--4" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--5" aria-hidden="true"></span>
      <p class="h-compteur__carte">
        <strong class="h-compteur__nombre" data-nombre>0</strong>
        <span class="h-compteur__texte">documents créés avec NumEduc</span>
      </p>
    </div>
    <div class="h-shots">
      <figure class="h-screen h-shot h-shot--back couleur-appli app-exo" aria-hidden="true">
        <span class="h-screen-bar"><i></i><i></i><i></i></span>
        <img src="/assets/video/exoeduc.webp" alt="" width="960" height="600" loading="eager">
      </figure>
      <figure class="h-screen h-shot h-shot--front couleur-appli app-texte">
        <span class="h-screen-bar" aria-hidden="true"><i></i><i></i><i></i></span>
        <img src="/assets/video/texteduc.webp" alt="Capture de TextEduc : la leçon « Le cycle de l’eau » transformée en texte à trous avec boîte à mots." width="960" height="600" loading="eager">
      </figure>
    </div>
    </div>
  </div>
</section>

<section class="section section--alt" aria-labelledby="apps-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Les outils en vidéo</p>
      <h2 id="apps-titre">Quatre outils pour préparer vos supports adaptés</h2>
    </div>
    <div class="grid grid--2 h-apps">
      <article class="card h-demo couleur-appli app-texte">
  <figure class="h-screen">
    <span class="h-screen-bar" aria-hidden="true"><i></i><i></i><i></i></span>
    <video class="h-video" muted loop playsinline preload="none" width="960" height="600" poster="/assets/video/texteduc.webp">
      <source src="/assets/video/texteduc.mp4" type="video/mp4">
    </video>
    <p class="visually-hidden">Démonstration de TextEduc : un texte collé devient en un clic un texte à trous avec boîte à mots et première lettre ; un mot touché devient un trou ; le corrigé ; puis la fiche est adaptée (police OpenDyslexic, taille, interlignage).</p>
    <button type="button" class="h-play" aria-pressed="false" hidden>Pause</button>
  </figure>
  <h3 class="app-logo"><img class="app-icone" src="/assets/logo/applis/texteduc.svg" alt="" width="48" height="48"><span class="app-pre">Text</span><span class="app-educ">Educ</span></h3>
  <p>Adapter un cours, une leçon, un texte ou une fiche de lecture en quelques clics : texte à trous, QCM, police, taille et couleurs.</p>
  <div class="actions"><a class="btn" href="https://texteduc.numeduc.fr">Essayer TextEduc</a></div>
</article>
      <article class="card h-demo couleur-appli app-picto">
  <figure class="h-screen">
    <span class="h-screen-bar" aria-hidden="true"><i></i><i></i><i></i></span>
    <video class="h-video" muted loop playsinline preload="none" width="960" height="600" poster="/assets/video/pictoeduc.webp">
      <source src="/assets/video/pictoeduc.mp4" type="video/mp4">
    </video>
    <p class="visually-hidden">Démonstration de PictoEduc : la page de création, le choix parmi sept styles, le type de consigne, le texte sous l’image et la taille d’impression.</p>
    <button type="button" class="h-play" aria-pressed="false" hidden>Pause</button>
  </figure>
  <h3 class="app-logo"><img class="app-icone" src="/assets/logo/applis/pictoeduc.svg" alt="" width="48" height="48"><span class="app-pre">Picto</span><span class="app-educ">Educ</span></h3>
  <p>Créer un pictogramme adapté, en décrivant la situation avec précision pour obtenir exactement ce que vous souhaitez. Le mot s’affiche dessous, prêt à imprimer, dans l’un des sept styles, du dessin simple au noir et blanc.</p>
  <div class="actions"><a class="btn" href="https://pictoeduc.numeduc.fr">Essayer PictoEduc</a></div>
</article>
      <article class="card h-demo couleur-appli app-exo">
  <figure class="h-screen">
    <span class="h-screen-bar" aria-hidden="true"><i></i><i></i><i></i></span>
    <video class="h-video" muted loop playsinline preload="none" width="960" height="600" poster="/assets/video/exoeduc.webp">
      <source src="/assets/video/exoeduc.mp4" type="video/mp4">
    </video>
    <p class="visually-hidden">Démonstration d’ExoEduc : le choix d’une compétence du programme de CE1, le réglage du type d’exercice, puis la fiche adaptée qui s’affiche avec les coups de pouce et le corrigé.</p>
    <button type="button" class="h-play" aria-pressed="false" hidden>Pause</button>
  </figure>
  <h3 class="app-logo"><img class="app-icone" src="/assets/logo/applis/exoeduc.svg" alt="" width="48" height="48"><span class="app-pre">Exo</span><span class="app-educ">Educ</span></h3>
  <p>Générer et modifier des exercices scolaires adaptés aux élèves DYS, du CP à la Terminale : 12 types d’exercices, programmes officiels, mise en page aérée, polices DYS, export imprimable A4 et Word.</p>
  <div class="actions"><a class="btn" href="https://exoeduc.numeduc.fr">Essayer ExoEduc</a></div>
</article>
      <article class="card h-demo couleur-appli app-scan">
  <figure class="h-screen">
    <span class="h-screen-bar" aria-hidden="true"><i></i><i></i><i></i></span>
    <video class="h-video" muted loop playsinline preload="none" width="960" height="600" poster="/assets/video/scan-manuscrit.webp?v=2">
      <source src="/assets/video/scan-manuscrit.mp4?v=2" type="video/mp4">
    </video>
    <p class="visually-hidden">Démonstration de Scan Manuscrit : la photo d’une page écrite en cursive, prise au téléphone grâce à un QR code, est recadrée, puis lue en texte numérique, avec un mot douteux à vérifier.</p>
    <button type="button" class="h-play" aria-pressed="false" hidden>Pause</button>
  </figure>
  <h3 class="app-logo"><img class="app-icone" src="/assets/logo/applis/scan-manuscrit.svg" alt="" width="48" height="48"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></h3>
  <p>Transformer une page écrite à la main, même en cursive, en texte numérique à corriger, copier ou partager.</p>
  <div class="actions"><a class="btn" href="/scan-manuscrit-app">Essayer Scan Manuscrit</a></div>
</article>
    </div>
    <div class="testeur-boutons" role="group" aria-label="Devenir testeur des applications">
      <a class="testeur-bouton testeur-bouton--educnat" href="/testeur#educ-nat"><span class="testeur-bouton__titre">Devenir testeur Éducation nationale</span><span class="testeur-bouton__sous">Enseignants et AESH</span></a>
      <a class="testeur-bouton testeur-bouton--apf" href="/testeur#apf"><span class="testeur-bouton__titre">Devenir testeur APF France handicap</span><span class="testeur-bouton__sous">Éducateurs et professionnels</span></a>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="portes-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">La formation</p>
      <h2 id="portes-titre">Deux jours pour adapter vos supports</h2>
    </div>
    <div class="h-doors h-doors--stack">
      <article class="card h-door h-door--form" id="formations">
        <p class="h-door-tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 13.6c2.9 0 5 1.9 5 4.9"/></svg> La formation</p>
        <h3>Une formation pour tous</h3>
        <p>Pour les <strong>enseignants et professeurs</strong>, les <strong>éducateurs et AESH</strong> et les <strong>parents</strong>, en groupes de <strong>2 à 10 personnes</strong>.</p>
        <div class="h-form-cols">
          <div><ul class="h-door-list">
          <li><strong>Prise en main des outils NumEduc</strong> : TextEduc, ExoEduc, PictoEduc et Scan Manuscrit, avec de la pratique concrète.</li>
          <li>Formation de <strong>2 jours</strong>.</li>
          <li>Temps d’échanges sur les pratiques, retours d’expérience sur les matériels pédagogiques adaptés (MPA) en classe.</li>
          <li><strong>Apportez vos cours, leçons et exercices</strong> : vous repartez avec des documents prêts à l’emploi.</li>
          <li>Prérequis : un ordinateur et une connexion internet.</li>
        </ul></div>
          <div class="h-form-side"><div class="h-pass">
          <p class="h-pass-title">Inclus : 1 an d’accès illimité aux applications</p>
          <p>Mises à jour et améliorations des applications existantes, et accès aux nouvelles applications en cours de développement.</p>
        </div>
          <div class="actions"><a class="btn" href="/contact?sujet=formation">Demander la formation</a></div></div>
        </div>
      </article>
    </div>
  </div>
</section>

<section class="section section--alt" aria-labelledby="projet-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Un projet participatif</p>
      <h2 id="projet-titre">Pensés en classe. Améliorés par vos retours.</h2>
    </div>
    <ol class="steps">
      <li><h3>Vous essayez</h3><p>Les outils sont en ligne, sans installation.</p></li>
      <li><h3>Vous nous dites ce qui manque</h3><p>Un bouton qui gêne, une option utile, un besoin de votre classe.</p></li>
      <li><h3>L’outil évolue</h3><p>Vos retours guident chaque nouvelle version.</p></li>
    </ol>
    <div class="h-soutien">
      <h3>Un projet sans publicité, qui vit de votre soutien</h3>
      <p>Serveurs, sécurité du site, respect du RGPD, coût de chaque exercice ou pictogramme généré : tout est aujourd’hui financé par une seule personne. Un don, même petit, permet de garder les outils en ligne et sans publicité.</p>
      <div class="btn-row"><a class="btn" href="https://revolut.me/numeduc" target="_blank" rel="noopener noreferrer">Faire un don<span class="visually-hidden"> (ouvre Revolut dans un nouvel onglet)</span></a><a class="btn btn--ghost" href="/projet">À propos du projet</a><a class="btn btn--ghost" href="/testeur">Devenir testeur</a></div>
    </div>
  </div>
</section>

<section class="section pro-section pro-section--alt" id="sur-mesure" aria-labelledby="sur-mesure-titre">
  <div class="container">
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">Création sur mesure</p>
      <h2 id="sur-mesure-titre">Un site ou un outil adapté à votre structure</h2>
      <p>Sites internet, applications mobiles et web, outils pour une structure, un cabinet ou un établissement.</p>
    </div>
    <div class="svc-method">
      <div>
        <ul class="services services--compact">
          <li><span class="svc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h7M9.5 16.5h5"/></svg></span><h3>Sites internet</h3><p>Clairs, accessibles et faciles à faire évoluer.</p></li>
          <li><span class="svc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M9.5 7.5h5M9.5 11h5"/></svg></span><h3>Applications mobiles et web</h3><p>Téléphone et ordinateur, avec ou sans compte.</p></li>
          <li><span class="svc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 13.6c2.9 0 5 1.9 5 4.9"/></svg></span><h3>Outils sur mesure</h3><p>Pour une structure, un cabinet ou un établissement.</p></li>
        </ul>
      </div>
      <div>
        <p class="pro-eyebrow pro-eyebrow--dark">Méthode</p>
        <h3>Du besoin à la mise en ligne</h3>
        <ol class="process process--compact">
          <li><h3>Comprendre votre besoin</h3></li>
          <li><h3>Proposer une maquette</h3></li>
          <li><h3>Développer et tester</h3></li>
          <li><h3>Mettre en ligne et faire évoluer</h3></li>
        </ol>
      </div>
    </div>
    <div class="pro-cta">
      <h3>Besoin d’une création adaptée à votre activité ?</h3>
      <p>Je conçois des solutions personnalisées, simples à utiliser au quotidien.</p>
      <div class="btn-row"><a class="btn btn--light" href="/contact?sujet=application">Demander une création</a></div>
    </div>
  </div>
</section>"""

page('/', 'index.html', 'NumEduc – Outils pour adapter cours et exercices aux élèves DYS et à besoins particuliers', 'Des outils simples pour adapter cours, leçons et exercices aux élèves DYS et à besoins éducatifs particuliers (PAP, PPRE, PPS), et des formations de 2 à 10 personnes. Projet participatif à Verdun (Meuse).',
     PAGE_0, active='Accueil', extra_head='<link rel="stylesheet" href="/testeur.css">\n', extra_scripts='<script src="/compteur.js" defer></script>\n', ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "ProfessionalService", "@id": "https://numeduc.fr/#numeduc", "name": "NumEduc", "url": "https://numeduc.fr/", "logo": "https://numeduc.fr/assets/logo/numeduc-logo-google-720.png", "image": "https://numeduc.fr/assets/og-image.png", "description": "Projet numérique participatif à Verdun (Meuse) : formations au numérique pour élèves (dont troubles DYS), enseignants, parents, seniors et EHPAD, sécurité numérique, intelligence artificielle, et création de sites et d’applications.", "slogan": "Un petit clic. Un grand pas vers l’autonomie.", "taxID": "52493706700030", "address": {"@type": "PostalAddress", "addressLocality": "Verdun", "addressRegion": "Grand Est", "addressCountry": "FR"}, "areaServed": [{"@type": "City", "name": "Verdun", "containedInPlace": {"@type": "AdministrativeArea", "name": "Meuse"}}, {"@type": "AdministrativeArea", "name": "Meuse"}, {"@type": "AdministrativeArea", "name": "Grand Est"}], "knowsAbout": ["Inclusion numérique", "Troubles DYS", "Plan d’accompagnement personnalisé (PAP)", "Ordinateur en classe", "Sécurité numérique", "Intelligence artificielle", "Création d’applications"], "contactPoint": {"@type": "ContactPoint", "contactType": "customer service", "url": "https://numeduc.fr/contact", "availableLanguage": "fr"}}, {"@type": "WebSite", "@id": "https://numeduc.fr/#site", "url": "https://numeduc.fr/", "name": "NumEduc", "inLanguage": "fr-FR", "publisher": {"@id": "https://numeduc.fr/#numeduc"}}]}</script>')

PAGE_1 = r"""<section class="page-hero g-hero">
  <div class="container g-hero-grid">
    <div>
      <p class="eyebrow">Formation</p>
      <h1>Une formation pour tous, pour adapter vos supports</h1>
      <p class="lead">Deux jours : prise en main des outils NumEduc, des temps d’échange, et vos propres cours, leçons et exercices adaptés ensemble.</p>
      <div class="btn-row"><a class="btn" href="/contact?sujet=formation">Demander la formation</a></div>
    </div>
    <ul class="g-facts" aria-label="La formation en bref">
      <li><strong>2 à 10</strong><span>participants</span></li>
      <li><strong>2 jours</strong><span>de formation</span></li>
      <li><strong>1 an</strong><span>d’accès illimité aux applications</span></li>
      <li><strong>Prérequis</strong><span>un ordinateur et une connexion internet</span></li>
    </ul>
  </div>
</section>

<section class="section" aria-labelledby="pourqui-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Pour qui</p>
      <h2 id="pourqui-titre">Une même formation, pour tous ceux qui accompagnent l’élève</h2>
      <p>Enseignants, éducateurs, AESH et parents se forment ensemble ou séparément : chacun repart avec les mêmes outils et un langage commun.</p>
    </div>
    <ul class="g-fonct f-pourqui"><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 9l9-5 9 5-9 5-9-5z"/><path d="M7 11.5V16c0 1.5 2.5 3 5 3s5-1.5 5-3v-4.5"/><path d="M21 9v5"/></svg></span><h3>Enseignants et professeurs</h3><p>Adapter vos fiches pour les élèves à PAP, PPRE ou PPS sans y passer vos soirées, et accueillir sereinement les élèves équipés d’un ordinateur.</p></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 13.6c2.9 0 5 1.9 5 4.9"/></svg></span><h3>Éducateurs et AESH</h3><p>Préparer des supports et des consignes visibles, aider l’élève à utiliser son ordinateur en classe, en lien avec l’enseignant.</p></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg></span><h3>Parents</h3><p>Reprendre une leçon dans une version plus lisible, aider aux devoirs sans faire à sa place, comprendre les outils utilisés en classe.</p></li></ul>
  </div>
</section>

<section class="section section--alt" aria-labelledby="programme-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Le programme</p>
      <h2 id="programme-titre">Prise en main des outils NumEduc, avec de la pratique</h2>
      <p>Deux jours pour découvrir les outils, puis les utiliser sur des supports concrets.</p>
      <p>Temps d’échanges sur les pratiques, retours d’expérience sur les matériels pédagogiques adaptés (MPA) en classe.</p>
    </div>
    <ol class="g-timeline f-jours">
      <li><h3>TextEduc</h3>
        <ul class="f-list">
          <li>Adapter un cours ou une leçon : texte à trous, boîte à mots, QCM, police et couleurs.</li>
          <li>Chacun travaille un document de son quotidien, pour repartir avec une fiche déjà utilisable.</li>
        </ul></li>
      <li><h3>ExoEduc</h3>
        <ul class="f-list">
          <li>Créer un exercice adapté : type, niveau, coups de pouce, corrigé, export A4 ou Word.</li>
          <li>Relire ensemble une fiche produite pendant l’atelier, et ajuster ce qui aide vraiment l’élève.</li>
        </ul></li>
      <li><h3>PictoEduc</h3>
        <ul class="f-list">
          <li>Rédiger une consigne en pictogrammes, choisir le style et la taille d’impression.</li>
          <li>Préparer une consigne utile pour la classe, le groupe ou la maison.</li>
        </ul></li>
      <li><h3>Scan Manuscrit</h3>
        <ul class="f-list">
          <li>Photographier une page écrite à la main, relire le texte obtenu, corriger et partager.</li>
          <li>Relier l’outil au travail de l’élève et au suivi, sans perdre le temps de la relecture.</li>
        </ul></li>
    </ol>
    <p class="callout">Une formation pédagogique, complémentaire de l’équipe éducative et des professionnels qui suivent l’enfant. Elle met en pratique les aménagements décidés pour l’élève (PAP, PPRE, PPS).</p>
  </div>
</section>

<section class="section" aria-labelledby="echanges-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Échanger</p>
      <h2 id="echanges-titre">Partager ses pratiques et choisir les adaptations</h2>
      <p>Chacun apporte des situations de classe, de suivi ou de maison, pour comparer ce qui aide vraiment l’élève.</p>
    </div>
    <ul class="g-fonct f-pourqui">
      <li><h3>Partager ses pratiques</h3><p>Chacun apporte des situations de classe, de suivi ou de maison. On compare les façons de préparer un support, de donner une consigne et d’accompagner l’élève.</p></li>
      <li><h3>Choisir l’adaptation</h3><p>Troubles DYS, PAP, PPRE, PPS : on voit comment choisir une adaptation utile, sans multiplier les aménagements inutiles.</p></li>
      <li><h3>Travailler ses propres supports</h3><p><strong>Apportez vos cours, leçons et exercices.</strong> On les adapte ensemble, pour repartir avec des documents prêts à l’emploi.</p></li>
    </ul>
  </div>
</section>

<section class="section section--alt" aria-labelledby="apports-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Ce que vous emportez</p>
      <h2 id="apports-titre">Des apports concrets, tout de suite utiles</h2>
    </div>
    <ul class="g-fonct f-pourqui">
      <li><h3>Des documents prêts</h3><p>Imprimer, partager et réutiliser les fiches adaptées pendant la formation, puis les reprendre ensuite avec les applications.</p></li>
    </ul>
  </div>
</section>

<section class="section" aria-labelledby="acces-titre">
  <div class="container">
    <div class="g-don f-acces">
      <span class="g-don-ico f-acces-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg></span>
      <div>
        <h2 id="acces-titre">Inclus : 1 an d’accès illimité aux applications</h2>
        <p>Après la formation, vous gardez la main pendant un an sur toutes les applications NumEduc, sans limite d’utilisation.</p>
        <ul class="f-acces-list">
          <li>Les mises à jour et les améliorations des applications existantes.</li>
          <li>L’accès aux nouvelles applications en cours de développement.</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="section section--alt" aria-labelledby="deroule-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Comment ça se passe</p>
      <h2 id="deroule-titre">En quatre étapes</h2>
    </div>
    <ol class="steps">
      <li><h3>Vous écrivez</h3><p>Via le formulaire de contact : votre groupe, vos besoins, vos disponibilités.</p></li>
      <li><h3>On s’organise</h3><p>Dates et lieu fixés ensemble, dans votre établissement ou à Verdun.</p></li>
      <li><h3>Deux jours de formation</h3><p>Avec prise en main des outils NumEduc et vos propres supports.</p></li>
      <li><h3>Un an d’accès</h3><p>Les applications restent à votre disposition, sans limite.</p></li>
    </ol>
    <div class="btn-row f-cta"><a class="btn" href="/contact?sujet=formation">Demander la formation</a></div>
  </div>
</section>"""

page('/formations', 'formations.html', 'Une formation pour adapter ses supports – NumEduc', 'Une formation de 2 jours (2 à 10 personnes) pour les enseignants, éducateurs, AESH et parents : prise en main des outils NumEduc, des temps d’échange, et vos propres supports adaptés. Inclus : 1 an d’accès illimité aux applications.',
     PAGE_1, ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "Course", "@id": "https://numeduc.fr/formations#formation", "name": "Adapter ses supports avec les outils NumEduc", "description": "Une formation de 2 jours (2 à 10 personnes) pour les enseignants, éducateurs, AESH et parents : prise en main des outils NumEduc et adaptation de ses propres cours. Inclus : 1 an d’accès illimité aux applications.", "inLanguage": "fr-FR", "url": "https://numeduc.fr/formations", "provider": {"@id": "https://numeduc.fr/#numeduc"}, "audience": {"@type": "EducationalAudience", "educationalRole": ["enseignant", "éducateur", "AESH", "parent"]}, "hasCourseInstance": {"@type": "CourseInstance", "courseMode": "onsite", "duration": "P2D", "location": {"@type": "Place", "address": {"@type": "PostalAddress", "addressLocality": "Verdun", "addressRegion": "Grand Est", "addressCountry": "FR"}}}}, {"@type": "BreadcrumbList", "@id": "https://numeduc.fr/formations#fil", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Accueil", "item": "https://numeduc.fr/"}, {"@type": "ListItem", "position": 2, "name": "Formation", "item": "https://numeduc.fr/formations"}]}]}</script>')

PAGE_2 = r"""<section class="pro-hero pro-hero--besoins">
  <div class="container">
    <h1>Que voulez-vous préparer pour vos élèves ?</h1>
    <ul class="apps-besoins">
      <li><a class="besoin app-exo" href="#exoeduc"><span class="besoin-action">Créer des exercices par compétences recherchées</span><span class="besoin-outil"><span class="visually-hidden">avec </span><span class="app-nom app-exo"><span class="app-pre">Exo</span><span class="app-educ">Educ</span></span></span></a></li>
      <li><a class="besoin app-texte" href="#numadapt"><span class="besoin-action">Adapter un cours et/ou créer un texte à trous</span><span class="besoin-pied"><span class="besoin-outil"><span class="visually-hidden">avec </span><span class="app-nom app-texte"><span class="app-pre">Text</span><span class="app-educ">Educ</span></span></span><svg class="icone-tel" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5.5" y="2" width="13" height="20" rx="2.5"/><path d="M8.5 9.5h1.3l.9-1.5h2.6l.9 1.5h1.3v5.5h-7z"/><circle cx="12" cy="12.2" r="1.4"/><path d="M11 19h2"/></svg><span class="visually-hidden"> (photo au téléphone possible)</span></span></a></li>
      <li><a class="besoin app-picto" href="#pictoeduc"><span class="besoin-action">Créer des pictos personnalisés dans les moindres détails</span><span class="besoin-outil"><span class="visually-hidden">avec </span><span class="app-nom app-picto"><span class="app-pre">Picto</span><span class="app-educ">Educ</span></span></span></a></li>
      <li><a class="besoin app-scan" href="#scan-manuscrit"><span class="besoin-action">Numériser une page manuscrite</span><span class="besoin-pied"><span class="besoin-outil"><span class="visually-hidden">avec </span><span class="app-nom app-scan"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></span></span><svg class="icone-tel" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5.5" y="2" width="13" height="20" rx="2.5"/><path d="M8.5 9.5h1.3l.9-1.5h2.6l.9 1.5h1.3v5.5h-7z"/><circle cx="12" cy="12.2" r="1.4"/><path d="M11 19h2"/></svg><span class="visually-hidden"> (photo au téléphone possible)</span></span></a></li>
      <li><a class="besoin app-flux" href="#fluxeduc"><span class="besoin-action">Préparer une fiche de cours adaptée, avec ou sans exercices</span><span class="besoin-outil"><span class="visually-hidden">avec </span><span class="app-nom app-flux"><span class="app-pre">Flux</span><span class="app-educ">Educ</span></span></span></a></li>
    </ul>
    <p class="besoins-legende"><svg class="icone-tel" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5.5" y="2" width="13" height="20" rx="2.5"/><path d="M8.5 9.5h1.3l.9-1.5h2.6l.9 1.5h1.3v5.5h-7z"/><circle cx="12" cy="12.2" r="1.4"/><path d="M11 19h2"/></svg> <span>Prenez votre texte en photo avec votre téléphone, même si vous travaillez sur un ordinateur.</span></p>
  </div>
</section>

<section class="section pro-section" id="outils" aria-labelledby="outils-titre">
  <div class="container outils-tete">
    <div class="h-compteur" id="compteur-generations" hidden>
      <span class="h-compteur__feuille h-compteur__feuille--1" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--2" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--3" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--4" aria-hidden="true"></span>
      <span class="h-compteur__feuille h-compteur__feuille--5" aria-hidden="true"></span>
      <p class="h-compteur__carte">
        <strong class="h-compteur__nombre" data-nombre>0</strong>
        <span class="h-compteur__texte">documents créés avec NumEduc</span>
      </p>
    </div>
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">École, DYS et besoins particuliers</p>
      <h2 id="outils-titre">Les outils NumEduc</h2>
      <p>Adapter un document, générer un exercice, créer un pictogramme ou numériser un texte écrit à la main.</p>
    </div>
    <div class="app-grid app-grid--tools" id="ecole">
<article class="app-card couleur-appli app-texte" id="numadapt" aria-labelledby="numadapt-titre">
  <div class="ac-visual"><picture><source srcset="/assets/img/apps/numadapt.webp" type="image/webp"><img src="/assets/img/apps/numadapt.svg" alt="" width="1280" height="800" loading="lazy" decoding="async"></picture></div>
  <div class="ac-body">
    <h3 id="numadapt-titre" class="app-logo"><img class="app-icone" src="/assets/logo/applis/texteduc.svg" alt="" width="48" height="48"><span class="app-pre">Text</span><span class="app-educ">Educ</span></h3>
    <p class="ac-plat">Web</p>
    <p>Adapter un cours ou un exercice : texte à trous, QCM et lecture à voix haute.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de TextEduc</span></summary><div class="ac-detail"><p>TextEduc adapte en quelques clics un document de cours ou un exercice pour un élève à besoins particuliers, notamment dans le cadre d’un PAP. On choisit l’adaptation, on envoie le document, et l’on obtient une version prête à imprimer ou à enregistrer.</p><div class="ac-col"><h4>Pour qui</h4><p>Les enseignants, AESH et parents qui préparent des supports pour des élèves DYS ou en difficulté de lecture et d’écriture.</p></div><div class="ac-col"><h4>Fonctionnalités principales</h4><ul><li><strong>Texte à trous</strong> sur les mots-clés, avec le corrigé.</li><li><strong>QCM et questions de compréhension</strong> à partir du texte.</li><li><strong>Écouter</strong> : le texte lu à voix haute, phrase par phrase, avec une vitesse réglable et une mise en page aérée.</li><li>Police, taille et interlignage adaptés pour chaque fiche.</li><li>Documents acceptés : Word, PDF, texte, ou une photo de la fiche papier.</li></ul></div><div class="ac-col ac-wide"><h4>Exemple</h4><p class="example">Une enseignante de 6e photographie sa leçon de sciences. TextEduc en tire le texte, prépare un texte à trous sur les mots-clés et son corrigé. Elle l’imprime pour l’élève qui a un PAP, et le reste de la classe garde la fiche habituelle.</p></div><div class="ac-col ac-wide"><h4>Vos données</h4><p>TextEduc ne conserve aucun document. N’importez pas de documents contenant des données personnelles d’élèves.</p></div></div></details>
    <div class="ac-actions"><a class="btn" href="https://texteduc.numeduc.fr">Utiliser TextEduc</a></div>
  </div>
</article><article class="app-card couleur-appli app-picto" id="pictoeduc" aria-labelledby="pictoeduc-titre">
  <div class="ac-visual"><picture><source srcset="/assets/img/apps/pictoeduc.webp" type="image/webp"><img src="/assets/img/apps/pictoeduc.svg" alt="" width="1280" height="800" loading="lazy" decoding="async"></picture></div>
  <div class="ac-body">
    <h3 id="pictoeduc-titre" class="app-logo"><img class="app-icone" src="/assets/logo/applis/pictoeduc.svg" alt="" width="48" height="48"><span class="app-pre">Picto</span><span class="app-educ">Educ</span></h3>
    <p class="ac-plat">Web</p>
    <p>Créer un pictogramme sur mesure, avec le mot dessous, prêt à imprimer.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de PictoEduc</span></summary><div class="ac-detail"><p>PictoEduc crée des pictogrammes sur mesure, prêts à imprimer. On décrit ce que l’image doit montrer, on choisit un style, et l’intelligence artificielle (Gemini, de Google) dessine le pictogramme. PictoEduc ajoute ensuite le mot ou la phrase en dessous, sans faute, au format carré de 5, 7, 10 ou 15 cm.</p><div class="ac-col"><h4>Pour qui</h4><p>Les éducateurs spécialisés, les enseignants et les professionnels du paramédical qui ont besoin d’un pictogramme introuvable dans les banques d’images : une consigne précise, une règle de vie, une situation du quotidien.</p></div><div class="ac-col"><h4>Fonctionnalités principales</h4><ul><li><strong>Quatre styles</strong> : semi-réaliste doux, dessin simple, réaliste, noir et blanc, et la possibilité de joindre des images d’exemple dont le style sera copié.</li><li><strong>Personnage</strong> (garçon, fille, enfant, adulte) et <strong>type de consigne</strong> : neutre, interdiction (cercle rouge barré) ou consigne positive.</li><li><strong>Texte sous l’image</strong> : un mot ou une phrase, avec une traduction au choix (anglais, arabe, turc, ukrainien…).</li><li><strong>Format d’impression</strong> : toujours carré, texte compris, en 5 × 5 cm ou 7 × 7 cm, et une planche A4 en un clic.</li><li><strong>Bibliothèque partagée</strong> : tous les pictogrammes déjà créés, à reprendre avec son propre texte, sans attendre ni les refaire.</li></ul></div><div class="ac-col ac-wide"><h4>Exemple</h4><p class="example">Un éducateur prépare une règle de vie pour un groupe : il écrit « un enfant qui tire les cheveux d’une camarade », choisit « Interdiction » et la phrase « Je ne tire pas les cheveux ». PictoEduc lui propose le pictogramme, qu’il imprime en 7 cm pour l’afficher, et en 5 cm pour le classeur de l’enfant.</p></div><div class="ac-col ac-wide"><h4>Vos données</h4><p>La description est envoyée à Google pour dessiner l’image. Chaque image créée rejoint la bibliothèque partagée, visible par tous les utilisateurs de PictoEduc. N’écrivez ni le nom ni des informations personnelles d’un enfant.</p></div></div></details>
    <div class="ac-actions"><a class="btn" href="https://pictoeduc.numeduc.fr">Utiliser PictoEduc</a></div>
  </div>
</article><article class="app-card couleur-appli app-exo" id="exoeduc" aria-labelledby="exoeduc-titre">
  <div class="ac-visual"><picture><source srcset="/assets/img/apps/exoeduc.webp" type="image/webp"><img src="/assets/img/apps/exoeduc.svg" alt="" width="1280" height="800" loading="lazy" decoding="async"></picture></div>
  <div class="ac-body">
    <h3 id="exoeduc-titre" class="app-logo"><img class="app-icone" src="/assets/logo/applis/exoeduc.svg" alt="" width="48" height="48"><span class="app-pre">Exo</span><span class="app-educ">Educ</span></h3>
    <p class="ac-plat">Web</p>
    <p>Générer un exercice adapté, du CP à la 3e, prêt à imprimer ou à enregistrer.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> d’ExoEduc</span></summary><div class="ac-detail"><p>ExoEduc génère des exercices scolaires adaptés aux élèves DYS, du CP à la 3e. On choisit le niveau et une notion des programmes officiels : l’application prépare l’exercice, avec une mise en page aérée et des polices adaptées, prêt à imprimer en A4 ou à enregistrer au format Word (.docx).</p><div class="ac-col"><h4>Pour qui</h4><p>Les enseignants, AESH et parents qui préparent des exercices pour des élèves DYS, du CP à la 3e.</p></div><div class="ac-col"><h4>Fonctionnalités principales</h4><ul><li><strong>Programmes officiels</strong>, du CP à la 3e.</li><li><strong>Mise en page aérée</strong> et polices adaptées aux élèves DYS.</li><li><strong>Export</strong> imprimable au format A4, et fichier Word (.docx).</li></ul></div><div class="ac-col ac-wide"><h4>Exemple</h4><p class="example">Un enseignant de CE2 choisit une notion de français au programme. ExoEduc prépare l’exercice, aéré, en police adaptée. Il l’imprime en A4 pour la séance, ou l’enregistre en Word pour l’ajuster.</p></div><div class="ac-col ac-wide"><h4>Vos données</h4><p>ExoEduc ne conserve pas l’exercice produit. N’indiquez pas le nom d’un élève.</p></div></div></details>
    <div class="ac-actions"><a class="btn" href="https://exoeduc.numeduc.fr">Utiliser ExoEduc</a></div>
  </div>
</article><article class="app-card couleur-appli app-scan" id="scan-manuscrit" aria-labelledby="scan-manuscrit-titre">
  <div class="ac-visual"><picture><source srcset="/assets/img/apps/scan-manuscrit.webp" type="image/webp"><img src="/assets/img/apps/scan-manuscrit.svg" alt="" width="1280" height="800" loading="lazy" decoding="async"></picture></div>
  <div class="ac-body">
    <h3 id="scan-manuscrit-titre" class="app-logo"><img class="app-icone" src="/assets/logo/applis/scan-manuscrit.svg" alt="" width="48" height="48"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></h3>
    <p class="ac-plat">Web et Android</p>
    <p>Transformer une page écrite à la main en texte numérique, même en cursive.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de Scan Manuscrit</span></summary><div class="ac-detail"><p>Scan Manuscrit transforme une page écrite à la main en texte numérique, y compris en écriture cursive. On photographie la feuille : l’application détecte et recadre la page, puis propose un texte propre en quelques secondes, prêt à copier ou à partager.</p><div class="ac-col"><h4>Pour qui</h4><p>Les enseignants, les étudiants et les professionnels qui prennent beaucoup de notes à la main, ainsi que toute personne qui souhaite retaper une lettre ou un carnet sans tout ressaisir.</p></div><div class="ac-col ac-wide"><h4>Exemple</h4><p class="example">Une enseignante photographie ses notes de conseil de classe. L’application en extrait le texte, souligne les mots douteux pour qu’elle les corrige d’un toucher, et retient les prénoms de ses élèves pour les proposer automatiquement la fois suivante. La photo est enregistrée dans sa galerie, puis supprimée des serveurs.</p></div><div class="ac-col ac-wide"><h4>Vos données</h4><p>La photo est transmise de façon chiffrée pour lire l’écriture, sans être enregistrée par numeduc.fr. Le texte et les mots retenus restent sur votre appareil.</p></div></div></details>
    <div class="ac-actions"><a class="btn" href="/scan-manuscrit-app">Utiliser Scan Manuscrit</a><a class="btn btn--ghost" href="/contact?sujet=application">Application Android</a></div>
  </div>
</article>
    </div>
    <div class="testeur-boutons" role="group" aria-label="Devenir testeur des applications">
      <a class="testeur-bouton testeur-bouton--educnat" href="/testeur#educ-nat"><span class="testeur-bouton__titre">Devenir testeur Éducation nationale</span><span class="testeur-bouton__sous">Enseignants et AESH</span></a>
      <a class="testeur-bouton testeur-bouton--apf" href="/testeur#apf"><span class="testeur-bouton__titre">Devenir testeur APF France handicap</span><span class="testeur-bouton__sous">Éducateurs et professionnels</span></a>
    </div>
  </div>
</section>

<section class="section pro-section pro-section--alt" id="evaluation" aria-labelledby="evaluation-titre">
  <div class="container">
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">Repérage et entraînement</p>
      <h2 id="evaluation-titre">Outils d’évaluation</h2>
      <p>Deux outils en accès libre pour observer l’usage de l’ordinateur et des outils numériques de l’école.</p>
    </div>
    <div class="app-grid app-grid--tools">
<article class="app-card" id="evic-adapt" aria-labelledby="evic-adapt-titre">
  <div class="ac-visual ac-visual--tool" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h7M9.5 16.5h5"/></svg><span>EViC-Adapt</span></div>
  <div class="ac-body">
    <p class="ac-tag">Outil d’évaluation</p><h3 id="evic-adapt-titre">EViC-Adapt</h3>
    <p class="ac-plat">Web, accès libre</p>
    <p>Évaluer l’usage de l’ordinateur : souris, clavier, attention et mémoire.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de EViC-Adapt</span></summary><div class="ac-detail"><div class="ac-col"><h4>Souris et geste</h4><ul><li>Pointage de cibles</li><li>Glisser-déposer</li><li>Double-clic et clic droit</li><li>Tracé de précision</li><li>Points à relier</li></ul></div><div class="ac-col"><h4>Clavier</h4><ul><li>Copie de texte</li><li>Répétition d’un mot</li><li>Dictée de nombres</li></ul></div><div class="ac-col"><h4>Raisonnement et calcul</h4><ul><li>Calcul mental</li><li>Problèmes</li><li>Suite logique (alternance chiffres et lettres)</li></ul></div><div class="ac-col"><h4>Attention, perception et mémoire</h4><ul><li>Cherche et trouve</li><li>Identique (repérer l’image identique)</li><li>Assemblage de formes</li><li>Mémorisation visuelle</li></ul></div><div class="ac-col"><h4>Le bilan</h4><ul><li>Score sur 10 par épreuve et graphique</li><li>Comparaison de la vitesse de frappe aux repères du niveau scolaire</li><li>Observations de l’adulte pour chaque épreuve</li><li>Choix des épreuves à inclure dans le rapport</li></ul></div><p class="ac-data"><strong>Vos données :</strong> rien n’est envoyé à un serveur. Les profils et les résultats restent enregistrés sur votre appareil, dans le navigateur.</p><p class="note ac-wide">Un outil de repérage pour adapter l’apprentissage du clavier et l’équipement de l’élève, pas un diagnostic médical.</p></div></details>
    <div class="ac-actions"><a class="btn" href="https://afapf.github.io/EViC-Adapt-/" target="_blank" rel="noopener">Ouvrir EViC-Adapt<span class="visually-hidden"> (nouvel onglet)</span></a></div>
  </div>
</article><article class="app-card" id="bcn" aria-labelledby="bcn-titre">
  <div class="ac-visual ac-visual--tool" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6L12 3z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.4"/></svg><span>BCN</span></div>
  <div class="ac-body">
    <p class="ac-tag">Outil d’évaluation</p><h3 id="bcn-titre">BCN – Bilan de Capacité Numérique</h3>
    <p class="ac-plat">Web, accès libre</p>
    <p>Observer comment un jeune se sert des outils numériques de l’école.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de BCN – Bilan de Capacité Numérique</span></summary><div class="ac-detail"><div class="ac-col"><h4>Les 8 missions, au choix</h4><ul><li>Interface : retrouver les commandes principales</li><li>Explorateur : suivre cinq chemins et ouvrir le bon fichier</li><li>Traitement de texte : reconnaître les outils d’édition (enregistrer, gras, listes, copier-coller, annuler, imprimer…)</li><li>Internet : choisir les commandes du navigateur</li><li>Messagerie : pièces jointes, réponse et envoi</li><li>Sécurité : reconnaître les protections et les alertes</li><li>Dépannage : choisir l’outil adapté au problème</li><li>Adaptation : identifier les aides numériques</li></ul></div><div class="ac-col"><h4>Pour tous les élèves</h4><ul><li>Consignes écrites et lues à voix haute</li><li>Mêmes commandes au clic ou au toucher, sans clavier obligatoire</li><li>Ordinateur, tablette ou smartphone</li></ul></div><div class="ac-col"><h4>Le suivi</h4><ul><li>Un dossier par élève et l’historique des passations</li><li>Une courbe de progression</li><li>Un bilan imprimable en PDF</li><li>Une mission peut être interrompue puis reprise</li></ul></div><p class="ac-data"><strong>Vos données :</strong> rien n’est envoyé à un serveur. Les profils et les résultats restent enregistrés sur votre appareil, dans le navigateur.</p><p class="note ac-wide">Version expérimentale en cours de validation, à utiliser avec des données fictives. Ce n’est pas un diagnostic et ne remplace pas une évaluation spécialisée.</p></div></details>
    <div class="ac-actions"><a class="btn" href="https://afapf.github.io/BCN-Bilan-Capacite-Numerique/" target="_blank" rel="noopener">Ouvrir BCN<span class="visually-hidden"> (nouvel onglet)</span></a></div>
  </div>
</article>
    </div>
    <p class="callout app-rgpd"><strong>Protection des données :</strong> toutes les applications respectent le RGPD. EViC-Adapt et BCN n’envoient aucune donnée : tout reste sur votre appareil.</p>
    <p class="note">EViC-Adapt et BCN servent à repérer et à entraîner : ils ne remplacent pas un bilan réalisé par un professionnel.</p>
  </div>
</section>

<section class="section pro-section" id="autres" aria-labelledby="autres-titre">
  <div class="container">
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">Autres réalisations</p>
      <h2 id="autres-titre">Applications du quotidien</h2>
      <p>Des applications déjà réalisées pour des usages professionnels ou personnels.</p>
    </div>
    <div class="app-grid app-grid--tools app-grid--small">
<article class="app-card app-card--small" id="pratilio" aria-labelledby="pratilio-titre">
  <div class="ac-visual"><picture><source srcset="/assets/img/apps/pratilio.webp" type="image/webp"><img src="/assets/img/apps/pratilio.svg" alt="" width="1280" height="800" loading="lazy" decoding="async"></picture></div>
  <div class="ac-body">
    <h3 id="pratilio-titre">Pratilio</h3>
    <p class="ac-plat">Android et web</p>
    <p>Gérer un cabinet paramédical : agenda, patients, facturation et recettes.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de Pratilio</span></summary><div class="ac-detail"><p>Pratilio est une application de gestion de cabinet pour les professionnels paramédicaux libéraux, en particulier les ergothérapeutes et les psychomotriciens. Chaque professionnel a son propre compte, avec des données strictement isolées et synchronisées entre le téléphone et le web.</p>
<p>L’application web s’installe depuis <a href="https://pratilio.web.app/">https://pratilio.web.app/</a>.</p><div class="ac-col"><h4>Fonctionnalités principales</h4><ul><li><strong>Agenda</strong> — rendez-vous et déplacements, avec calcul de la distance aller-retour et des frais kilométriques.</li><li><strong>Patients</strong> — un dossier par personne, avec coordonnées, rendez-vous et documents.</li><li><strong>Facturation</strong> — devis, factures et avoirs numérotés, TVA exonérée par défaut pour les auto-entrepreneurs, affichage en TTC au choix, envoi par Gmail.</li><li><strong>Recettes</strong> — suivi des encaissements : chaque facture payée est inscrite au mois où elle est encaissée.</li><li><strong>Réglages</strong> — profil, prestations propres à chaque profession, horaires, messages préremplis, export et import. Chaque enregistrement demande une confirmation.</li></ul></div><div class="ac-col ac-wide"><h4>Exemple</h4><p class="example">Une ergothérapeute de Verdun planifie une évaluation à domicile, établit le devis, puis la facture avec les frais de déplacement, et voit le paiement apparaître dans les recettes du mois, depuis son téléphone.</p>
<p class="note">L’hébergement des données de santé (certification HDS) est en cours de déploiement.</p></div></div></details>
    <div class="ac-actions"><a class="btn btn--ghost" href="/contact?sujet=application">Demander un accès</a></div>
  </div>
</article><article class="app-card app-card--small" id="mes-rdv" aria-labelledby="mes-rdv-titre">
  <div class="ac-visual"><picture><source srcset="/assets/img/apps/mes-rdv.webp" type="image/webp"><img src="/assets/img/apps/mes-rdv.svg" alt="" width="1280" height="800" loading="lazy" decoding="async"></picture></div>
  <div class="ac-body">
    <h3 id="mes-rdv-titre">Mes RDV</h3>
    <p class="ac-plat">Android et navigateur</p>
    <p>Prendre des rendez-vous en ligne pour un commerce ou un indépendant.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de Mes RDV</span></summary><div class="ac-detail"><p>Mes RDV est une application de prise de rendez-vous en ligne pour les petits commerces et les indépendants. Elle rassemble l’agenda, les fiches clients et la réservation en ligne. Le nom reste provisoire.</p><div class="ac-col"><h4>Pour qui</h4><p>Les professionnels qui travaillent sur rendez-vous, seuls ou en petite équipe : coiffeurs, barbiers, esthéticiennes, praticiens. Chacun crée son compte avec son e-mail ou Google et retrouve ses données sur tous ses appareils. On peut ajouter des collègues qui partagent les clients et les réglages, chacun avec son propre agenda.</p></div><div class="ac-col ac-wide"><h4>Exemple</h4><p class="example">Un barbier partage le lien de sa page de réservation sur Instagram. Un client y choisit une coupe et une barbe, puis prend un créneau libre, sans risque de doublon. Le rendez-vous arrive dans l’agenda. Le barbier envoie le rappel par SMS depuis son téléphone, en un clic, et peut voir le récapitulatif de la journée de ses collègues. Si le client annule avec son lien, le créneau se libère tout seul.</p></div></div></details>
    <div class="ac-actions"><a class="btn btn--ghost" href="/contact?sujet=application">Demander un accès</a></div>
  </div>
</article><article class="app-card app-card--small" id="babeltech" aria-labelledby="babeltech-titre">
  <div class="ac-visual"><picture><source srcset="/assets/img/apps/babeltech.webp" type="image/webp"><img src="/assets/img/apps/babeltech.svg" alt="" width="1280" height="800" loading="lazy" decoding="async"></picture></div>
  <div class="ac-body">
    <h3 id="babeltech-titre">BabelTech</h3>
    <p class="ac-plat">Android</p>
    <p>Cataloguer films, livres, CD et vinyles, et suivre les prêts.</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> de BabelTech</span></summary><div class="ac-detail"><p>BabelTech sert à cataloguer une collection physique directement sur le téléphone : films (DVD, Blu-ray, 4K), livres, CD et vinyles. Toutes les données restent sur l’appareil.</p><div class="ac-col"><h4>Pour qui</h4><p>Les collectionneurs qui ont des centaines, voire des milliers d’objets, et qui veulent savoir ce qu’ils possèdent et à qui ils ont prêté quoi.</p></div><div class="ac-col"><h4>Fonctionnalités principales</h4><ul><li>Ajout par photo de la pochette ou scan du code-barres : la fiche se remplit toute seule, et reste entièrement modifiable.</li><li>Bibliothèque filtrable (Films, Livres, Musique), suivi des prêts et statistiques.</li><li>Sauvegarde au format ZIP pour ne rien perdre.</li></ul></div><div class="ac-col ac-wide"><h4>Exemple</h4><p class="example">En brocante, vous tombez sur un Blu-ray. Vous cherchez le titre dans votre bibliothèque, et en deux secondes vous savez si vous l’avez déjà. Le soir, un ami vous emprunte un vinyle : sur sa fiche, vous indiquez « Prêté » et son prénom. Il apparaît dans l’onglet Prêts. Quand il vous le rend, vous repassez la fiche sur « En stock ».</p></div></div></details>
    <div class="ac-actions"><a class="btn btn--ghost" href="/contact?sujet=application">Demander un accès</a></div>
  </div>
</article>
    </div>
    <div class="callout app-access">
      <p><strong>Accès aux applications :</strong> pour demander l’accès à l’une de ces applications, contactez-moi. Je vous explique comment l’utiliser et je vous accompagne.</p>
      <a class="btn" href="/contact?sujet=application">Demander un accès</a>
    </div>
  </div>
</section>

<section class="section pro-section pro-section--alt" id="sur-mesure" aria-labelledby="sur-mesure-titre">
  <div class="container">
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">Création sur mesure</p>
      <h2 id="sur-mesure-titre">Un site ou un outil adapté à votre structure</h2>
      <p>Sites internet, applications mobiles et web, outils pour une structure, un cabinet ou un établissement.</p>
    </div>
    <div class="svc-method">
      <div>
        <ul class="services services--compact">
          <li><span class="svc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9.5 13h7M9.5 16.5h5"/></svg></span><h3>Sites internet</h3><p>Clairs, accessibles et faciles à faire évoluer.</p></li>
          <li><span class="svc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M9.5 7.5h5M9.5 11h5"/></svg></span><h3>Applications mobiles et web</h3><p>Téléphone et ordinateur, avec ou sans compte.</p></li>
          <li><span class="svc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 13.6c2.9 0 5 1.9 5 4.9"/></svg></span><h3>Outils sur mesure</h3><p>Pour une structure, un cabinet ou un établissement.</p></li>
        </ul>
      </div>
      <div>
        <p class="pro-eyebrow pro-eyebrow--dark">Méthode</p>
        <h3>Du besoin à la mise en ligne</h3>
        <ol class="process process--compact">
          <li><h3>Comprendre votre besoin</h3></li>
          <li><h3>Proposer une maquette</h3></li>
          <li><h3>Développer et tester</h3></li>
          <li><h3>Mettre en ligne et faire évoluer</h3></li>
        </ol>
      </div>
    </div>
    <div class="pro-cta pro-cta--creation">
      <h3>Besoin d’une création adaptée à votre activité ?</h3>
      <p>Je conçois des solutions personnalisées, simples à utiliser au quotidien.</p>
      <div class="btn-row"><a class="btn btn--light" href="/contact?sujet=application">Demander une création</a></div>
    </div>
  </div>
</section>"""

page('/creation-applications', 'creation-applications.html', 'Création de sites internet et d’applications – NumEduc', 'Création de sites internet, d’applications mobiles et web et d’outils sur mesure à Verdun. Réalisations : TextEduc, PictoEduc, ExoEduc, Pratilio, BabelTech, Mes RDV.',
     PAGE_2, active='Applications', extra_scripts='<script src="/compteur.js" defer></script>\n', extra_head='<link rel="stylesheet" href="/testeur.css">\n', body_class='warm pro', ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "Service", "@id": "https://numeduc.fr/creation-applications#service", "name": "Création de sites internet et d’applications", "description": "Conception de sites internet, d’applications mobiles et web et d’outils numériques sur mesure pour les structures, les cabinets, les indépendants et les établissements.", "url": "https://numeduc.fr/creation-applications", "serviceType": ["Création de sites internet", "Développement d’applications mobiles", "Développement d’applications web"], "provider": {"@id": "https://numeduc.fr/#numeduc"}, "areaServed": [{"@type": "City", "name": "Verdun", "containedInPlace": {"@type": "AdministrativeArea", "name": "Meuse"}}, {"@type": "AdministrativeArea", "name": "Meuse"}, {"@type": "AdministrativeArea", "name": "Grand Est"}]}, {"@type": "WebApplication", "@id": "https://numeduc.fr/creation-applications#numadapt", "name": "TextEduc", "applicationCategory": "EducationalApplication", "operatingSystem": "Web (navigateur), Android, iOS, Windows", "description": "Adapter un cours ou un exercice pour un élève à PAP : texte à trous, QCM et compréhension, lecture à voix haute.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}, "url": "https://texteduc.numeduc.fr"}, {"@type": "WebApplication", "@id": "https://numeduc.fr/creation-applications#pictoeduc", "name": "PictoEduc", "applicationCategory": "EducationalApplication", "operatingSystem": "Web (navigateur)", "description": "Créer un pictogramme sur mesure avec l’IA, avec le mot ou la phrase dessous, prêt à imprimer en 5, 7, 10 ou 15 cm.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}, "url": "https://pictoeduc.numeduc.fr/"}, {"@type": "WebApplication", "@id": "https://numeduc.fr/creation-applications#exoeduc", "name": "ExoEduc", "applicationCategory": "EducationalApplication", "operatingSystem": "Web (navigateur)", "description": "Générer un exercice scolaire adapté aux élèves DYS, du CP à la 3e : programmes officiels, mise en page aérée, polices DYS, export A4 et Word.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}, "url": "https://exoeduc.numeduc.fr/"}, {"@type": "SoftwareApplication", "@id": "https://numeduc.fr/creation-applications#scan-manuscrit", "name": "Scan Manuscrit", "applicationCategory": "UtilitiesApplication", "operatingSystem": "Web (navigateur), Android", "description": "Transformer une page écrite à la main en texte numérique, même en cursive.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}, "url": "https://numeduc.fr/scan-manuscrit-app"}, {"@type": "WebApplication", "@id": "https://numeduc.fr/creation-applications#evic-adapt", "name": "EViC-Adapt", "applicationCategory": "EducationalApplication", "operatingSystem": "Web (navigateur)", "description": "Outil en accès libre de repérage pour adapter l’apprentissage du clavier et l’équipement de l’élève.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}, "url": "https://afapf.github.io/EViC-Adapt-/"}, {"@type": "WebApplication", "@id": "https://numeduc.fr/creation-applications#bcn", "name": "BCN – Bilan de Capacité Numérique", "applicationCategory": "EducationalApplication", "operatingSystem": "Web (navigateur)", "description": "Outil en accès libre pour observer comment un jeune de 8 à 18 ans se sert des outils numériques de l’école.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}, "url": "https://afapf.github.io/BCN-Bilan-Capacite-Numerique/"}, {"@type": "SoftwareApplication", "@id": "https://numeduc.fr/creation-applications#pratilio", "name": "Pratilio", "applicationCategory": "BusinessApplication", "operatingSystem": "Android, Web", "description": "La gestion de cabinet pour les paramédicaux libéraux : agenda, patients, facturation, recettes.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}, "url": "https://pratilio.web.app/"}, {"@type": "SoftwareApplication", "@id": "https://numeduc.fr/creation-applications#mes-rdv", "name": "Mes RDV", "applicationCategory": "BusinessApplication", "operatingSystem": "Android, Web", "description": "La prise de rendez-vous en ligne pour les petits commerces et les indépendants.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}}, {"@type": "MobileApplication", "@id": "https://numeduc.fr/creation-applications#babeltech", "name": "BabelTech", "applicationCategory": "LifestyleApplication", "operatingSystem": "Android", "description": "Cataloguer une collection de films, livres, CD et vinyles sur son téléphone, et suivre les prêts.", "inLanguage": "fr", "author": {"@id": "https://numeduc.fr/#numeduc"}, "publisher": {"@id": "https://numeduc.fr/#numeduc"}}, {"@type": "BreadcrumbList", "@id": "https://numeduc.fr/creation-applications#fil", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Accueil", "item": "https://numeduc.fr/"}, {"@type": "ListItem", "position": 2, "name": "Création de sites internet et d’applications", "item": "https://numeduc.fr/creation-applications"}]}]}</script>')

PAGE_3 = r"""<section class="page-hero g-hero">
  <div class="container g-hero-grid">
    <div>
      <p class="eyebrow">Le projet</p>
      <h1><span class="h1-marque"><span class="h1-num">Num</span><span class="h1-educ">Educ</span></span>, né en classe, pensé pour les enseignants</h1>
      <p class="lead">D’où vient le projet, qui le porte, et comment il fonctionne au quotidien. Un projet participatif, sans publicité, qui vit grâce à votre soutien.</p>
    </div>
    <ul class="g-facts" aria-label="NumEduc en bref">
      <li><strong>Septembre 2026</strong><span>début du projet</span></li>
      <li><strong>Verdun</strong><span>Meuse</span></li>
      <li><strong>4 applications</strong><span>pour adapter les supports</span></li>
      <li><strong>0 publicité</strong><span>sur le site et les applis</span></li>
    </ul>
  </div>
</section>

<section class="section" aria-labelledby="origine-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">01 · Au départ</p>
      <h2 id="origine-titre">Un besoin repéré en classe</h2>
    </div>
    <div class="g-split">
      <div class="g-text">
        <p>Le projet NumEduc et ses applications ont commencé en <strong>septembre 2026</strong>, sur le terrain, au contact d’élèves à besoins éducatifs particuliers.</p>
        <p>Certains élèves disposent d’un ordinateur pour compenser leurs difficultés. Mais beaucoup ne sont pas encore à l’aise avec l’outil, et pour d’autres, comme les élèves DYS qui ont aussi un trouble de l’attention, rester concentré sur un écran en classe est très difficile.</p>
      </div>
      <div>
        <h3 class="g-sub">Les freins à l’utilisation d’un ordinateur en classe</h3>
        <ul class="g-freins"><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></span><strong>Le regard des autres</strong><span>Être le seul élève de la classe avec un ordinateur.</span></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="7.5" r="3.2"/><path d="M6 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M3 4l18 16" opacity=".5"/></svg></span><strong>Le sentiment d’isolement</strong><span>Travailler sur un autre support que ses camarades.</span></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="7" y="7" width="10" height="12" rx="5"/><path d="M12 7V4M9 4l1.5 2M15 4l-1.5 2M3 12h4M17 12h4M4 7l3 2M20 7l-3 2M4 18l3-2M20 18l-3-2"/></svg></span><strong>Les pannes et les bugs</strong><span>Une batterie vide ou un logiciel bloqué, et la séance est perdue.</span></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 9a8 8 0 0 1 8-5M20 15a8 8 0 0 1-8 5"/><path d="M4 4v5h5M20 20v-5h-5"/></svg></span><strong>La double tâche</strong><span>Écouter l’enseignant et taper en même temps.</span></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg></span><strong>Le manque de maîtrise du clavier</strong><span>Taper trop lentement pour suivre le rythme.</span></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></span><strong>La gestion des fichiers</strong><span>Enregistrer, retrouver et rendre ses documents.</span></li></ul>
      </div>
    </div>
    <div class="g-conclusion">
      <p><strong>L’ordinateur ne suffit donc pas :</strong> les leçons et les exercices sur papier doivent eux aussi être adaptés. Or les enseignants manquent de temps et d’outils simples pour adapter chaque texte, chaque leçon, chaque exercice.</p>
    </div>
  </div>
</section>

<section class="section section--alt" aria-labelledby="apps-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">02 · La réponse</p>
      <h2 id="apps-titre">Des outils simples, nés de ce constat</h2>
      <p>De ce constat sont nées les premières applications : des outils simples, que j’ai construits et testés moi-même, puis partagés avec des enseignants, des parents et des éducateurs, pour leur faire gagner du temps sur l’adaptation et la personnalisation des supports.</p>
    </div>
    <ol class="g-timeline">
      <li><span class="g-date">Septembre 2026</span><h3>Les premiers outils</h3><p>Construits et testés sur le terrain.</p></li>
      <li><span class="g-date">Décembre 2026</span><h3>Quatre applications en ligne</h3><p class="g-apps"><a class="app-link app-texte" href="https://texteduc.numeduc.fr"><span class="app-pre">Text</span><span class="app-educ">Educ</span></a> <a class="app-link app-picto" href="https://pictoeduc.numeduc.fr"><span class="app-pre">Picto</span><span class="app-educ">Educ</span></a> <a class="app-link app-exo" href="https://exoeduc.numeduc.fr"><span class="app-pre">Exo</span><span class="app-educ">Educ</span></a> <a class="app-link app-scan" href="/scan-manuscrit-app"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></a></p></li>
      <li><span class="g-date">Prochainement</span><h3>Le Play Store</h3><p>Les applications sur téléphone et tablette.</p></li>
    </ol>
  </div>
</section>

<section class="section" aria-labelledby="moi-titre">
  <div class="container">
    <div class="g-person">
      <div class="g-avatar" aria-hidden="true">NE</div>
      <div>
        <p class="eyebrow">03 · Qui est derrière NumEduc</p>
        <h2 id="moi-titre">Un projet participatif, porté par la passion de l’informatique</h2>
        <p>NumEduc est conçu et financé par une seule personne. Ses applications sont pensées et testées avec un objectif constant : répondre aux besoins réels des élèves DYS et à besoins particuliers.</p>
        <blockquote class="g-quote"><p>Mon objectif pour NumEduc est simple : que numeduc.fr devienne un vrai appui pour adapter les supports, afin que ce travail ne repose plus uniquement sur les soirées des enseignants et sur leurs compétences en informatique.</p></blockquote>
      </div>
    </div>
  </div>
</section>

<section class="section section--alt" aria-labelledby="fonctionnement-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">04 · Comment ça fonctionne</p>
      <h2 id="fonctionnement-titre">Ce qui se cache derrière le site et les applications</h2>
      <p>Pour que le site et les applications restent rapides, sûrs et respectueux de vos données, plusieurs services sont nécessaires.</p>
    </div>
    <ul class="g-fonct"><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/></svg></span><h3>Des serveurs loués</h3><p>Le site et chaque application sont hébergés sur des serveurs loués, pour rester disponibles à toute heure, partout.</p></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6L12 3z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.4"/></svg></span><h3>La sécurité du site</h3><p>Des services dédiés protègent le site : connexions chiffrées, protection contre les robots, mises à jour régulières.</p></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span><h3>Le respect du RGPD</h3><p>Pas de compte à créer, pas de cookies publicitaires, le moins de données possible : vos informations sont protégées.</p></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z"/></svg></span><h3>Le coût des générations</h3><p>Chaque pictogramme dessiné, chaque exercice ou page générés par intelligence artificielle a un coût, payé à chaque utilisation.</p></li><li><span class="g-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg></span><h3>Bientôt sur le Play Store</h3><p>Les applications arrivent prochainement sur le Play Store. Chacune y coûte aussi de l’argent pour être publiée et maintenue.</p></li></ul>
  </div>
</section>

<section class="section" aria-labelledby="soutenir-titre">
  <div class="container">
    <div class="g-don">
      <span class="g-don-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></span>
      <div>
        <h2 id="soutenir-titre">Un budget que j’assume seul</h2>
        <p>Aujourd’hui, l’ensemble de ces frais est assumé par une seule personne. Pour vous éviter la publicité sur le site et dans les applications, NumEduc compte sur vous.</p>
        <p><strong>Vos dons sont indispensables à la pérennité de NumEduc et de ses applications.</strong></p>
        <div class="btn-row"><a class="btn g-btn-don" href="https://revolut.me/numeduc" target="_blank" rel="noopener noreferrer">Faire un don<span class="visually-hidden"> (ouvre Revolut dans un nouvel onglet)</span></a><a class="btn btn--ghost g-btn-ghost" href="/contact?sujet=application">Proposer une idée d’outil</a></div>
      </div>
    </div>
  </div>
</section>"""

page('/projet', 'projet.html', 'NumEduc, né en classe, pensé pour les enseignants – À propos', 'D’où vient NumEduc, qui le porte et comment il fonctionne : serveurs, sécurité, RGPD, coût des générations. Un projet participatif, sans publicité, qui vit grâce à vos dons.',
     PAGE_3, ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "BreadcrumbList", "@id": "https://numeduc.fr/projet#fil", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Accueil", "item": "https://numeduc.fr/"}, {"@type": "ListItem", "position": 2, "name": "À propos de NumEduc", "item": "https://numeduc.fr/projet"}]}]}</script>')

PAGE_4 = r"""<section class="page-hero">
  <div class="container">
    <p class="eyebrow">Références</p>
    <h1>Mes inspirations pédagogiques et autres liens</h1>
    <p class="lead">Des textes officiels, des ressources sur les troubles DYS et l’école inclusive, les outils numériques de l’école et les démarches qui inspirent mon travail.</p>
    <nav aria-label="Catégories de la page"><ul class="ref-nav"><li><a href="#cadre">Scolarité et école inclusive</a></li><li><a href="#dys">Troubles DYS</a></li><li><a href="#outils">Les outils numériques de l’école</a></li><li><a href="#inspirations">Mes inspirations pédagogiques</a></li></ul></nav>
  </div>
</section>
<section class="section" id="cadre" aria-labelledby="ref-cadre-titre">
  <div class="container">
    <div class="section-head"><h2 id="ref-cadre-titre">Scolarité et école inclusive</h2><p>Les textes officiels et les dispositifs pour adapter la scolarité d’un élève.</p></div>
    <ul class="ref-grid"><li class="ref-card"><a href="https://www.education.gouv.fr/bo/2025/Hebdo33/MENE2520651C" target="_blank" rel="noopener">Bulletin officiel : déploiement des pôles d’appui à la scolarité<span class="visually-hidden"> (nouvel onglet)</span></a><p>Circulaire du 1er septembre 2025 qui organise les pôles d’appui à la scolarité (PAS), interlocuteurs des familles et des équipes pour adapter la scolarité d’un élève.</p><span class="ref-host" aria-hidden="true">education.gouv.fr</span></li><li class="ref-card"><a href="https://www.enfant-different.org/scolarite/les-poles-dappui-a-la-scolarite-pas/" target="_blank" rel="noopener">Enfant différent : les pôles d’appui à la scolarité<span class="visually-hidden"> (nouvel onglet)</span></a><p>Ce qu’est un PAS, qui le compose, comment le solliciter et combien de temps il intervient, expliqué simplement pour les parents.</p><span class="ref-host" aria-hidden="true">enfant-different.org</span></li></ul>
  </div>
</section>
<section class="section section--alt" id="dys" aria-labelledby="ref-dys-titre">
  <div class="container">
    <div class="section-head"><h2 id="ref-dys-titre">Troubles DYS</h2><p>Comprendre les troubles DYS et les aménagements auxquels un élève a droit.</p></div>
    <ul class="ref-grid"><li class="ref-card"><a href="https://www.monparcourshandicap.gouv.fr/actualite/troubles-dys-quels-amenagements-pour-la-scolarite" target="_blank" rel="noopener">Mon parcours handicap : troubles DYS, quels aménagements pour la scolarité ?<span class="visually-hidden"> (nouvel onglet)</span></a><p>Le site public présente les troubles DYS et les aides possibles à l’école : PAP, PPS, matériel pédagogique adapté, AESH.</p><span class="ref-host" aria-hidden="true">monparcourshandicap.gouv.fr</span></li><li class="ref-card"><a href="https://blog.lexidys.com/2025/04/02/amenagements-scolaires-dys-loi/" target="_blank" rel="noopener">Lexidys : aménagements scolaires pour les DYS, que dit la loi ?<span class="visually-hidden"> (nouvel onglet)</span></a><p>Les textes qui encadrent les aménagements, les plans d’accompagnement (PAP, PPS) et les aménagements d’examens.</p><span class="ref-host" aria-hidden="true">blog.lexidys.com</span></li><li class="ref-card"><a href="https://www.ffdys.com/" target="_blank" rel="noopener">Fédération Française des DYS (FFDys)<span class="visually-hidden"> (nouvel onglet)</span></a><p>Fédération d’associations : informations sur les troubles DYS, la scolarité, les examens et l’emploi.</p><span class="ref-host" aria-hidden="true">ffdys.com</span></li></ul>
  </div>
</section>
<section class="section" id="outils" aria-labelledby="ref-outils-titre">
  <div class="container">
    <div class="section-head"><h2 id="ref-outils-titre">Les outils numériques de l’école</h2><p>Les plateformes que les élèves, les parents et les enseignants utilisent au quotidien, et que j’aide à prendre en main.</p></div>
    <ul class="ref-grid"><li class="ref-card"><a href="https://pix.fr/" target="_blank" rel="noopener">Pix<span class="visually-hidden"> (nouvel onglet)</span></a><p>Le service public pour évaluer, développer et certifier ses compétences numériques, du collège à l’âge adulte.</p><span class="ref-host" aria-hidden="true">pix.fr</span></li><li class="ref-card"><a href="https://www.monbureaunumerique.fr/" target="_blank" rel="noopener">Mon Bureau Numérique<span class="visually-hidden"> (nouvel onglet)</span></a><p>L’espace numérique de travail (ENT) des collèges et lycées du Grand Est : cours, devoirs, messagerie et ressources.</p><span class="ref-host" aria-hidden="true">monbureaunumerique.fr</span></li><li class="ref-card"><a href="https://swie.index-education.com/fr/logiciel-gestion-vie-scolaire.php" target="_blank" rel="noopener">Pronote<span class="visually-hidden"> (nouvel onglet)</span></a><p>Le logiciel de vie scolaire utilisé par les établissements : notes, devoirs, absences et échanges entre l’école et les familles.</p><span class="ref-host" aria-hidden="true">swie.index-education.com</span></li><li class="ref-card"><a href="https://eduscol.education.gouv.fr/5520/evaluer-developper-et-certifier-les-competences-numeriques" target="_blank" rel="noopener">Éduscol : compétences numériques<span class="visually-hidden"> (nouvel onglet)</span></a><p>Le cadre officiel pour évaluer, développer et certifier les compétences numériques des élèves.</p><span class="ref-host" aria-hidden="true">eduscol.education.gouv.fr</span></li></ul>
  </div>
</section>
<section class="section section--alt" id="inspirations" aria-labelledby="ref-inspirations-titre">
  <div class="container">
    <div class="section-head"><h2 id="ref-inspirations-titre">Mes inspirations pédagogiques</h2><p>La relation de confiance, le jeu et la protection de la vie privée nourrissent ma démarche.</p></div>
    <ul class="ref-grid"><li class="ref-card"><a href="https://www.promeneursdunet.fr/" target="_blank" rel="noopener">Promeneurs du Net<span class="visually-hidden"> (nouvel onglet)</span></a><p>Écoute et présence éducative en ligne auprès des jeunes.</p><span class="ref-host" aria-hidden="true">promeneursdunet.fr</span></li><li class="ref-card"><a href="https://www.education.gouv.fr/l-odyssee-du-numerique-450604" target="_blank" rel="noopener">L’Odyssée du numérique<span class="visually-hidden"> (nouvel onglet)</span></a><p>Un jeu pour dialoguer en famille sur les usages du numérique.</p><span class="ref-host" aria-hidden="true">education.gouv.fr</span></li><li class="ref-card"><a href="https://www.cnil.fr/fr/education" target="_blank" rel="noopener">CNIL<span class="visually-hidden"> (nouvel onglet)</span></a><p>Données personnelles et vie privée : ressources pour éduquer au numérique.</p><span class="ref-host" aria-hidden="true">cnil.fr</span></li></ul>
  </div>
</section>
<section class="section"><div class="container"><p class="note">Ces sites sont cités à titre d’information. Cette rubrique ne constitue pas une affiliation, un agrément ou un partenariat officiel.</p></div></section>"""

page('/references', 'references.html', 'Références : inspirations pédagogiques et liens utiles – NumEduc', 'Textes officiels, école inclusive, troubles DYS, outils numériques de l’école (Pix, Mon Bureau Numérique, Pronote) et inspirations pédagogiques de NumEduc.',
     PAGE_4, active='Références', ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "BreadcrumbList", "@id": "https://numeduc.fr/references#fil", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Accueil", "item": "https://numeduc.fr/"}, {"@type": "ListItem", "position": 2, "name": "Références : inspirations pédagogiques et liens utiles", "item": "https://numeduc.fr/references"}]}]}</script>')

PAGE_5 = r"""<section class="page-hero">
  <div class="container">
    <p class="eyebrow">Écrire à NumEduc</p>
    <h1>Contact</h1>
    <p class="lead">NumEduc – Un projet numérique participatif</p>
  </div>
</section>
<section class="section section--flush">
  <div class="container contact-grid">
    <div>
      <h2>Comment ça se passe</h2>
      <ol class="contact-steps">
        <li><strong>Vous décrivez votre besoin</strong> dans le formulaire : formation en groupe, application ou autre question.</li>
        <li><strong>Je vous recontacte</strong> par e-mail, ou par téléphone au jour et au créneau choisis si vous le souhaitez.</li>
        <li><strong>On convient ensemble</strong> du format, du lieu et de la durée qui vous conviennent.</li>
      </ol>
      <h2>Pour préparer votre demande</h2>
      <ul class="contact-links">
        <li><a href="/formations">Les formations en groupe</a> : de 2 à 10 participants, sur 2 jours.</li>
        <li><a href="/creation-applications">Les applications</a> : demander un accès ou un projet sur mesure.</li>
        <li><a href="/testeur">Devenir testeur</a> : enseignants, AESH et professionnels de l’APF.</li>
      </ul>
    </div>
    <div class="form">
<div class="ne-form">
  <!-- Message de statut après envoi (rempli par contact-form.js selon ?status=) -->
  <div id="ne-form-status" class="ne-form__status" role="status" aria-live="polite" tabindex="-1"></div>

  <form id="ne-contact-form" action="/api/contact" method="post" accept-charset="UTF-8">
    <p class="ne-form__legend-note">Les champs marqués <span class="ne-form__req" aria-hidden="true">*</span> sont obligatoires.</p>

    <!-- Résumé des erreurs (rempli par contact-form.js) -->
    <div id="ne-form-errors" class="ne-form__summary" tabindex="-1" hidden>
      <h2 class="ne-form__summary-title">Le formulaire contient des erreurs</h2>
      <ul></ul>
    </div>

    <!-- Honeypot anti-spam : à laisser vide -->
    <div class="ne-form__hp" aria-hidden="true">
      <label for="siteweb">Ne pas remplir ce champ</label>
      <input type="text" id="siteweb" name="siteweb" value="" tabindex="-1" autocomplete="off">
    </div>

    <div class="ne-form__field">
      <label for="sujet">Votre demande concerne <span class="ne-form__req" aria-hidden="true">*</span></label>
      <select id="sujet" name="sujet" required aria-describedby="sujet-error">
        <option value="" disabled selected>Choisissez un motif</option>
        <option value="formation">Formation en groupe</option>
        <option value="application">Application (accès ou projet sur mesure)</option>
        <option value="autre">Autre</option>
      </select>
      <p id="sujet-error" class="ne-form__error" hidden></p>
    </div>

    <div class="ne-form__field">
      <label for="nom">Nom <span class="ne-form__req" aria-hidden="true">*</span></label>
      <input type="text" id="nom" name="nom" required maxlength="200" autocomplete="name" aria-describedby="nom-error">
      <p id="nom-error" class="ne-form__error" hidden></p>
    </div>

    <div class="ne-form__field">
      <label for="email">Email <span class="ne-form__req" aria-hidden="true">*</span></label>
      <input type="email" id="email" name="email" required maxlength="254" autocomplete="email" spellcheck="false" aria-describedby="email-hint email-error">
      <p id="email-hint" class="ne-form__hint">Exemple : prenom.nom@exemple.fr</p>
      <p id="email-error" class="ne-form__error" hidden></p>
    </div>

    <div class="ne-form__field">
      <label for="message">Message <span class="ne-form__req" aria-hidden="true">*</span></label>
      <textarea id="message" name="message" required maxlength="5000" rows="8" aria-describedby="message-hint message-count message-error"></textarea>
      <p id="message-hint" class="ne-form__hint">Pour une formation, indiquez le nombre de participants et le lieu de l’intervention. <strong>Évitez d’indiquer des informations médicales ou confidentielles concernant un enfant.</strong></p>
      <p id="message-count" class="ne-form__hint ne-form__count">5000 caractères maximum.</p>
      <p id="message-error" class="ne-form__error" hidden></p>
    </div>

    <fieldset class="ne-form__fieldset">
      <legend>Planning de rappel (facultatif)</legend>
      <p class="ne-form__hint" id="rappel-hint">Indiquez un jour et un créneau si vous souhaitez être rappelé·e. Aucun outil externe n’est utilisé : ces informations sont simplement envoyées avec votre message.</p>
      <div class="ne-form__row">
        <div class="ne-form__field">
          <label for="jour">Jour préféré</label>
          <select id="jour" name="jour" aria-describedby="rappel-hint">
            <option value="">Sans préférence</option>
            <option value="lundi">Lundi</option>
            <option value="mardi">Mardi</option>
            <option value="mercredi">Mercredi</option>
            <option value="jeudi">Jeudi</option>
            <option value="vendredi">Vendredi</option>
          </select>
        </div>
        <div class="ne-form__field">
          <label for="creneau">Créneau horaire</label>
          <select id="creneau" name="creneau" aria-describedby="rappel-hint">
            <option value="">Sans préférence</option>
            <option value="matin">Matin</option>
            <option value="apres-midi">Après-midi</option>
            <option value="soir">Soir</option>
          </select>
        </div>
      </div>
    </fieldset>

    <div class="ne-form__field ne-form__check">
      <input type="checkbox" id="consentement" name="consentement" value="oui" required aria-describedby="consentement-error">
      <label for="consentement">J’accepte que mes données soient utilisées pour me recontacter, conformément à la <a href="/confidentialite">politique de confidentialité</a>. <span class="ne-form__req" aria-hidden="true">*</span></label>
      <p id="consentement-error" class="ne-form__error" hidden></p>
    </div>

    <button type="submit" class="ne-form__submit">Envoyer</button>
  </form>
</div>

<script>
(function () {
  var params = new URLSearchParams(window.location.search);
  var themes = params.getAll("theme");
  var box = document.getElementById("message");
  if (themes.length && box && !box.value) {
    box.value = "Formation à la carte. Sujets souhaités :\n- " + themes.join("\n- ") + "\n\nNombre de participants : \nLieu de l’intervention : \n";
  }
  if (themes.length && window.history && window.history.replaceState) {
    params.delete("theme");
    var q = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (q ? "?" + q : "") + window.location.hash);
  }
})();
</script>
    </div>
  </div>
</section>"""

page('/contact', 'contact.html', 'Contact – NumEduc', 'Contactez NumEduc, projet numérique participatif à Verdun (Meuse) : formation en groupe, application ou site sur mesure.',
     PAGE_5, active='Contact', extra_head='<link rel="stylesheet" href="/contact-form.css">\n', extra_scripts='<script src="/contact-form.js" defer></script>\n', ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "ContactPage", "@id": "https://numeduc.fr/contact#page", "url": "https://numeduc.fr/contact", "name": "Contact – NumEduc", "about": {"@id": "https://numeduc.fr/#numeduc"}}, {"@type": "ProfessionalService", "@id": "https://numeduc.fr/#numeduc", "name": "NumEduc", "url": "https://numeduc.fr/", "logo": "https://numeduc.fr/assets/logo/numeduc-logo-google-720.png", "image": "https://numeduc.fr/assets/og-image.png", "description": "Projet numérique participatif à Verdun (Meuse) : formations au numérique pour élèves (dont troubles DYS), enseignants, parents, seniors et EHPAD, sécurité numérique, intelligence artificielle, et création de sites et d’applications.", "slogan": "Un petit clic. Un grand pas vers l’autonomie.", "taxID": "52493706700030", "address": {"@type": "PostalAddress", "addressLocality": "Verdun", "addressRegion": "Grand Est", "addressCountry": "FR"}, "areaServed": [{"@type": "City", "name": "Verdun", "containedInPlace": {"@type": "AdministrativeArea", "name": "Meuse"}}, {"@type": "AdministrativeArea", "name": "Meuse"}, {"@type": "AdministrativeArea", "name": "Grand Est"}], "knowsAbout": ["Inclusion numérique", "Troubles DYS", "Plan d’accompagnement personnalisé (PAP)", "Ordinateur en classe", "Sécurité numérique", "Intelligence artificielle", "Création d’applications"], "contactPoint": {"@type": "ContactPoint", "contactType": "customer service", "url": "https://numeduc.fr/contact", "availableLanguage": "fr"}}, {"@type": "BreadcrumbList", "@id": "https://numeduc.fr/contact#fil", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Accueil", "item": "https://numeduc.fr/"}, {"@type": "ListItem", "position": 2, "name": "Contact", "item": "https://numeduc.fr/contact"}]}]}</script>')

PAGE_6 = r"""<section class="page-hero"><div class="container narrow"><p class="eyebrow">Informations légales</p><h1>Mentions légales</h1></div></section>
<section class="section legal section--flush"><div class="container narrow">
<h2>Éditeur du site</h2>
<p>Le site numeduc.fr est édité par :</p>
<ul>
<li>Éditeur : Arnaud Fourcade, pour NumEduc</li>
<li>Statut juridique : entrepreneur individuel (EI)</li>
<li>SIRET : 524 937 067 00030</li>
<li>SIREN : 524 937 067</li>
<li>Siège : Verdun (Meuse). L’adresse postale n’est pas publiée sur le site ; elle est communiquée sur demande via le <a href="/contact">formulaire de contact</a>.</li>
<li>Contact : via le <a href="/contact">formulaire de contact</a></li>
</ul>
<h2>Directeur de la publication</h2>
<p>Arnaud Fourcade</p>
<h2>Hébergement</h2>
<p>Le site est hébergé par :</p>
<address>Cloudflare, Inc.<br>101 Townsend St<br>San Francisco, CA 94107<br>États-Unis<br><a href="https://www.cloudflare.com/fr-fr/">www.cloudflare.com</a></address>
<h2>Propriété intellectuelle</h2>
<p>L’ensemble des contenus de ce site (textes, visuels, logo, structure) est protégé par le droit d’auteur. Toute reproduction non autorisée est interdite, sauf usage privé ou citation courte avec mention de la source.</p>
<h2>Responsabilité</h2>
<p>Les informations publiées le sont à titre indicatif. Malgré le soin apporté à leur exactitude, l’éditeur ne saurait être tenu responsable d’éventuelles omissions ou d’une utilisation des contenus du site.</p>
<h2>Données personnelles</h2>
<p>Le traitement des données collectées via le formulaire de contact est décrit dans la <a href="/confidentialite">politique de confidentialité</a>.</p>
</div></section>"""

page('/mentions-legales', 'mentions-legales.html', 'Mentions légales – NumEduc', 'Mentions légales du site numeduc.fr : éditeur, statut juridique, directeur de la publication, hébergement, propriété intellectuelle.',
     PAGE_6, ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "BreadcrumbList", "@id": "https://numeduc.fr/mentions-legales#fil", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Accueil", "item": "https://numeduc.fr/"}, {"@type": "ListItem", "position": 2, "name": "Mentions légales", "item": "https://numeduc.fr/mentions-legales"}]}]}</script>')

PAGE_7 = r"""<section class="page-hero"><div class="container narrow"><p class="eyebrow">Vos données</p><h1>Politique de confidentialité</h1>
<p class="lead">Quelles données NumEduc utilise, pourquoi, et combien de temps.</p></div></section>
<section class="section legal section--flush"><div class="container narrow">
<h2>Responsable du traitement</h2>
<p>Arnaud Fourcade, entrepreneur individuel (EI)<br>Contact : via le <a href="/contact">formulaire de contact</a></p>
<h2 id="services">Qui reçoit vos données</h2>
<p>NumEduc, et les services dont le site et ses applications ont besoin :</p>
<ul>
<li><strong>Cloudflare</strong> (États-Unis) : hébergement, stockage des comptes et des bibliothèques partagées, envoi des messages du formulaire.</li>
<li><strong>Brevo</strong> (France) : envoi des liens de connexion.</li>
<li><strong>Mistral AI</strong> (France) : <span class="app-nom app-exo"><span class="app-pre">Exo</span><span class="app-educ">Educ</span></span>, <span class="app-nom app-texte"><span class="app-pre">Text</span><span class="app-educ">Educ</span></span>, <span class="app-nom app-flux"><span class="app-pre">Flux</span><span class="app-educ">Educ</span></span> et <span class="app-nom app-scan"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></span>.</li>
<li><strong>Google</strong> : images de <span class="app-nom app-picto"><span class="app-pre">Picto</span><span class="app-educ">Educ</span></span> (Gemini, États-Unis) et serveur de l’application Android <span class="app-nom app-scan"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></span> (Belgique).</li>
</ul>
<p>Cloudflare et Google sont certifiés au cadre de protection des données UE–États-Unis (Data Privacy Framework). Vos données ne sont jamais vendues et ne servent pas à la publicité.</p>
<h2>Formulaire de contact</h2>
<p>Votre nom, votre adresse email, l’objet, votre message et, si vous le souhaitez, un créneau de rappel servent uniquement à vous répondre. Base légale : votre consentement. Les messages sont gardés <strong>12 mois au plus</strong>.</p>
<h2 id="applications">Applications</h2>
<p><strong>N’indiquez jamais le nom, la photo ou une information permettant de reconnaître un élève.</strong></p>
<p>Ce que vous envoyez est transmis au service indiqué, puis le résultat vous revient. NumEduc n’en garde pas de copie, sauf dans les bibliothèques partagées décrites ci-dessous. Mistral AI peut garder les données 30 jours au plus, pour détecter les abus.</p>
<p><strong>Base légale : l’exécution du service que vous demandez. Vos données sont traitées uniquement pour créer ou adapter la fiche, l’image ou le texte demandé.</strong></p>
<ul>
<li id="exoeduc"><span class="app-nom app-exo"><span class="app-pre">Exo</span><span class="app-educ">Educ</span></span> : niveau, matière et notion, envoyés à Mistral AI. Chaque fiche créée est rangée dans la <strong>Bibliothèque partagée</strong>, visible par tous les utilisateurs, sans information sur vous. Vous pouvez la retirer depuis l’appareil qui l’a créée, ou nous le demander.</li>
<li id="texteduc"><span class="app-nom app-texte"><span class="app-pre">Text</span><span class="app-educ">Educ</span></span> : texte ou photo de votre document, envoyés à Mistral AI.</li>
<li id="pictoeduc"><span class="app-nom app-picto"><span class="app-pre">Picto</span><span class="app-educ">Educ</span></span> : description, style et images de référence, envoyés à Google, qui ne les utilise pas pour améliorer ses produits et les garde pour une durée limitée, pour détecter les abus. Chaque image créée est rangée, avec sa description, dans la <strong>Bibliothèque partagée</strong>, visible par tous les utilisateurs. Vous pouvez nous demander de la retirer.</li>
<li id="scan-manuscrit"><span class="app-nom app-scan"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></span> (version web) : photo de la page et liste « Mes mots », envoyées à Mistral AI.</li>
<li id="fluxeduc"><span class="app-nom app-flux"><span class="app-pre">Flux</span><span class="app-educ">Educ</span></span> (en développement) : classe, matière, notions, et texte ou photo de vos documents, envoyés à Mistral AI.</li>
</ul>
<h2 id="comptes">Compte NumEduc</h2>
<p><strong>Votre fiche</strong> contient votre prénom, votre nom, votre adresse email, vos dates d’inscription et de dernière connexion et, après une formation, vos dates d’accès illimité. Elle sert à gérer votre compte et à vous ouvrir les applications. Base légale : votre consentement. Elle est effacée après 2 ans sans nouvelle connexion par lien, ou après 48 heures si l’adresse n’est pas confirmée. Vous pouvez supprimer votre compte à tout moment depuis <a href="/mon-compte">Mon compte</a>.</p>
<p><strong>Le suivi des crédits</strong> note, avec votre adresse email, la date, l’application, les crédits et la quantité de calcul de chaque génération ou document importé, jamais leur contenu. Il est gardé 12 mois et effacé avec votre compte. Après une suppression, seuls restent, pendant 2 ans, le nombre de crédits gratuits utilisés et une empreinte de votre adresse email, pour ne pas offrir deux fois les crédits d’inscription. Une empreinte de l’adresse IP est aussi gardée une heure pour limiter les demandes répétées. Base légale : l’intérêt légitime de NumEduc à limiter les abus et les coûts.</p>
<p><strong>L’application Android <span class="app-nom app-scan"><span class="app-pre">Scan</span> <span class="app-educ">Manuscrit</span></span></strong>, si vous la reliez à votre compte, reçoit votre adresse email et votre solde, et ses scans sont comptés dans vos crédits. Son serveur garde l’adresse et une clé d’accès jusqu’à ce que vous sépariez les deux, ou que vous supprimiez le compte de l’application. Base légale : votre consentement.</p>
<h2 id="testeurs">Testeurs</h2>
<p>Devenir testeur ajoute à votre compte votre adresse professionnelle, vos réponses (fonction, matières, classes et département, ou structure, ville et métier) et votre accord pour utiliser des outils en développement. Ces données servent uniquement à vérifier que vous êtes un professionnel de l’Éducation nationale ou d’APF France handicap et à vous ouvrir l’accès. Base légale : votre consentement. Elles sont gardées tant que vous êtes testeur, et supprimées depuis <a href="/mon-compte">Mon compte</a> ou sur demande.</p>
<h2 id="cookies">Cookie et stockage local</h2>
<p>Un cookie technique, « numeduc_testeur » (1 an), garde votre connexion sur numeduc.fr et ses applications. Vos réglages et vos travaux en cours restent dans votre navigateur ; vous pouvez les effacer à tout moment.</p>
<h2 id="droits">Vos droits</h2>
<p>Vous pouvez demander l’accès à vos données, leur rectification, leur effacement, leur limitation ou leur portabilité, vous opposer à leur traitement et retirer votre consentement à tout moment, par le <a href="/contact">formulaire de contact</a>. Vous pouvez aussi adresser une réclamation à la <a href="https://www.cnil.fr/">CNIL</a>.</p>
</div></section>"""

page('/confidentialite', 'confidentialite.html', 'Politique de confidentialité – NumEduc', 'Politique de confidentialité de numeduc.fr : données collectées par le formulaire de contact, finalités, conservation 12 mois, vos droits.',
     PAGE_7, ld_html='<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "BreadcrumbList", "@id": "https://numeduc.fr/confidentialite#fil", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Accueil", "item": "https://numeduc.fr/"}, {"@type": "ListItem", "position": 2, "name": "Politique de confidentialité", "item": "https://numeduc.fr/confidentialite"}]}]}</script>')

PAGE_8 = r"""<section class="notfound"><div class="container narrow">
<p class="eyebrow">Erreur 404</p>
<h1>Cette page est introuvable</h1>
<p class="lead">Le lien est peut-être ancien, ou l’adresse contient une faute de frappe.</p>
<div class="btn-row btn-row--center"><a class="btn" href="/">Retour à l’accueil</a><a class="btn btn--ghost" href="/contact">Contact</a></div>
</div></section>"""

page('/404', '404.html', 'Page introuvable – NumEduc', 'Cette page n’existe pas ou plus sur numeduc.fr.',
     PAGE_8, noindex=True, ld_html="")

# ================================================================ robots, sitemap, llms
ROBOTS = '# numeduc.fr : tout le site est ouvert aux moteurs de recherche et aux assistants IA.\nUser-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n\nUser-agent: Googlebot\nUser-agent: Bingbot\nUser-agent: OAI-SearchBot\nUser-agent: ChatGPT-User\nUser-agent: Claude-SearchBot\nUser-agent: Claude-User\nUser-agent: PerplexityBot\nUser-agent: Perplexity-User\nUser-agent: Meta-WebIndexer\nUser-agent: Applebot\nUser-agent: DuckDuckBot\nUser-agent: Qwantbot\nAllow: /\nDisallow: /api/\n\nSitemap: https://numeduc.fr/sitemap.xml\n'
(OUT / "robots.txt").write_text(ROBOTS, encoding="utf-8")
SITEMAP = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://numeduc.fr/</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/formations</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/references</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/creation-applications</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/scan-manuscrit-app</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/testeur</loc><lastmod>2026-12-20</lastmod></url>\n  <url><loc>https://numeduc.fr/contact</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/mentions-legales</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/confidentialite</loc><lastmod>2026-12-17</lastmod></url>\n  <url><loc>https://numeduc.fr/projet</loc><lastmod>2026-12-20</lastmod></url>\n</urlset>\n'
(OUT / "sitemap.xml").write_text(SITEMAP, encoding="utf-8")
LLMS = '# NumEduc\n\n> NumEduc : projet numérique participatif à Verdun (Meuse, Grand Est). Formations au numérique (élèves dont troubles DYS et PAP, enseignants, parents, seniors, EHPAD, sécurité numérique, intelligence artificielle), et création de sites internet et d’applications. Contact uniquement via le formulaire du site.\n\n## Pages principales\n\n- [Accueil](https://numeduc.fr/) : présentation du projet NumEduc et de ses trois volets.\n- [Formations](https://numeduc.fr/formations) : formation de 2 jours en groupe de 2 à 10 participants (enseignants, éducateurs, AESH et parents), avec prise en main des outils NumEduc.\n- [Création de sites et d’applications](https://numeduc.fr/creation-applications) : réalisations (TextEduc, PictoEduc, ExoEduc, Pratilio, BabelTech, Mes RDV, Scan Manuscrit) et création sur mesure.\n- [TextEduc](https://texteduc.numeduc.fr) : adapter un cours ou un exercice pour un élève à PAP.\n- [PictoEduc](https://pictoeduc.numeduc.fr) : créer des pictogrammes sur mesure, prêts à imprimer en 5, 7, 10 ou 15 cm.\n- [ExoEduc](https://exoeduc.numeduc.fr) : générer un exercice scolaire adapté aux élèves DYS, du CP à la 3e, à imprimer en A4 ou à enregistrer en Word.\n- [Scan Manuscrit](https://numeduc.fr/scan-manuscrit-app) : transformer une page écrite à la main en texte numérique.\n- [Références](https://numeduc.fr/references) : textes officiels, troubles DYS, outils numériques de l’école.\n- [Contact](https://numeduc.fr/contact) : formulaire de contact.\n\n## Informations légales\n\n- [Mentions légales](https://numeduc.fr/mentions-legales)\n- [Confidentialité](https://numeduc.fr/confidentialite)\n'
(OUT / "llms.txt").write_text(LLMS, encoding="utf-8")
# Ancienne page Accompagnement : ne plus la régénérer.
ancien = OUT / "accompagnement.html"
if ancien.exists():
    ancien.unlink()
print("ok")
