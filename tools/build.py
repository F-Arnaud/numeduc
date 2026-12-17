import re
#!/usr/bin/env python3
"""Génère les pages HTML du site NumEduc dans /home/user/site."""
import json
from pathlib import Path

import os
OUT = Path(os.environ.get("OUT", str(Path(__file__).resolve().parent.parent / "public")))
BASE = "https://numeduc.fr"
NUMADAPT_URL_PUBLIC = "https://numadapt.numeduc.fr"
PICTOEDUC_URL_PUBLIC = "https://numeduc.fr/pictoeduc-app"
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

NAV = [("/", "Accueil"), ("/references", "Références"), ("/contact", "Contact")]
APP_NAV = [
    ("/creation-applications", "Applications"),
    ("/pictoeduc-app", "PictoEduc"),
    (NUMADAPT_URL_PUBLIC, "NumAdapt"),
    ("/scan-manuscrit-app", "Scan Manuscrit"),
    ("/exoeduc-app/", "ExoEduc"),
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
    "description": "Projet numérique participatif et solidaire à Verdun (Meuse) : accompagnement individuel et formations au numérique pour élèves (dont troubles DYS), enseignants, parents, seniors et EHPAD, sécurité numérique, intelligence artificielle, et création de sites et d’applications.",
    "slogan": "Un petit clic. Un grand pas vers l’autonomie.",
    "taxID": "25869745821458",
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

def page(path, filename, title, description, body, active=None, extra_head="", extra_scripts="", ld=None, noindex=False, body_class="warm"):
    canonical = BASE + path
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
    for href, label in APP_NAV:
        cur = ' aria-current="page"' if label == active else ""
        app_nav.append(f'<li><a href="{href}"{cur}>{label}</a></li>')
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
    <a class="brand" href="/">{LOGO}<span><span class="brand-name">Num<span class="brand-educ">Educ</span></span><span class="brand-sub">Éducateur &amp; formateur numérique</span></span><span class="visually-hidden"> – accueil</span></a>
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

# ================================================================ ACCUEIL
NEEDS = '<ul class="needs">' + "".join(f"<li>{n}</li>" for n in ["Troubles DYS", "Difficultés de lecture", "Difficultés d’écriture", "Allophonie"]) + "</ul>"

def demo_card(slug, name, text, label, href):
    return f"""<article class="card h-demo">
  <figure class="h-screen">
    <span class="h-screen-bar" aria-hidden="true"><i></i><i></i><i></i></span>
    <video class="h-video" muted loop playsinline preload="none" width="960" height="600" poster="/assets/video/{slug}.webp" aria-label="{label}">
      <source src="/assets/video/{slug}.mp4" type="video/mp4">
    </video>
    <button type="button" class="h-play" aria-pressed="false" hidden>Pause</button>
  </figure>
  <h3>{name}</h3>
  <p>{text}</p>
  <div class="actions"><a class="btn" href="{href}">Essayer {name}</a></div>
</article>"""

def exo_card():
    return """<article class="card h-demo">
  <figure class="h-screen" aria-hidden="true">
    <span class="h-screen-bar"><i></i><i></i><i></i></span>
    <div class="h-exo">
      <p class="h-exo-kicker">Français · CE2</p>
      <p class="h-exo-line"><span class="s1">Le</span> <span class="s2">chat</span> <span class="s3">dort</span> sur le <span class="h-exo-blank"></span>.</p>
      <p class="h-exo-meta"><span>Police DYS</span><span>Page aérée</span><span>A4</span><span>Word</span></p>
    </div>
  </figure>
  <h3>ExoEduc</h3>
  <p>Générer un exercice scolaire adapté aux élèves DYS, du CP à la 3e : programmes officiels, mise en page aérée, polices DYS, export imprimable A4 et Word.</p>
  <div class="actions"><a class="btn" href="/exoeduc-app/">Essayer ExoEduc</a></div>
</article>"""

def h_card(icon_name, tag, title, items, links):
    lis = "".join(f"<li>{i}</li>" for i in items)
    btns = "".join(f'<a class="btn{" btn--ghost" if k else ""}" href="{h}">{t}</a>' for k, (t, h) in enumerate(links))
    return f"""<article class="card h-who">
  <p class="h-who-tag">{icon(icon_name)} {tag}</p>
  <h3>{title}</h3>
  <ul>{lis}</ul>
  <div class="actions">{btns}</div>
</article>"""

home = f"""<section class="hero h-hero">
  <div class="container hero-grid">
    <div>
      <p class="identity">Projet participatif et solidaire · Verdun</p>
      <h1>L’ordinateur, un vrai appui pour apprendre.</h1>
      <p class="lead">NumEduc aide les enfants à maîtriser l’ordinateur à l’école. Et facilite le travail d’adaptation des cours des enseignants, grâce à des applications simples à utiliser.</p>
      <div class="btn-row">
        <a class="btn" href="/creation-applications#ecole">Découvrir les applications</a>
        <a class="btn btn--ghost" href="/contact">Échanger avec NumEduc</a>
      </div>
      <ul class="h-for" aria-label="Pour qui">
        <li>Parents</li><li>Enseignants</li><li>Éducateurs</li>
      </ul>
    </div>
    <div class="h-visual" aria-hidden="true">
      <div class="h-sheet h-before">
        <p class="h-sheet-title">Fiche d’origine</p>
        <p class="h-small">Le chat dort sur le canapé du salon pendant que la pluie tombe sur les vitres de la maison depuis le matin.</p>
        <i></i><i></i><i class="short"></i>
      </div>
      <div class="h-arrow"><span>En quelques clics</span></div>
      <div class="h-sheet h-after">
        <p class="h-sheet-title">Fiche adaptée</p>
        <p class="h-big"><b class="s1">Le</b> <b class="s2">chat</b> <b class="s3">dort</b> <b class="s1">sur</b> <b class="s2">le</b> <b class="s3">ca</b><b class="s1">na</b><b class="s2">pé</b>.</p>
        <p class="h-gap">La <span>pluie</span> tombe.</p>
        <p class="h-chips"><span>Police large</span><span>Interligne +</span><span>Lu à voix haute</span></p>
      </div>
    </div>
  </div>
</section>

<section class="section" aria-labelledby="piliers-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Deux façons d’aider</p>
      <h2 id="piliers-titre">Apprendre à s’en servir. Et gagner du temps pour adapter.</h2>
    </div>
    <div class="grid grid--2 h-pillars">
      <article class="card activity h-pillar h-pillar--learn">
        <div class="icon-lg">{icon("scolaire")}</div>
        <h3>Maîtriser l’ordinateur en classe</h3>
        <p>Un ordinateur ne suffit pas : il faut apprendre à s’en servir. Taper, retrouver un fichier, suivre le rythme de la classe. On s’entraîne en vraies situations, pas à pas, jusqu’à l’autonomie.</p>
        <div class="actions"><a class="btn" href="/accompagnement#eleve">Accompagnement des élèves</a><a class="btn btn--ghost" href="/formations">Formations</a></div>
      </article>
      <article class="card activity h-pillar h-pillar--apps">
        <div class="icon-lg">{icon("app")}</div>
        <h3>Adapter les supports facilement</h3>
        <p>Adapter chaque texte et chaque exercice prend du temps. Les applications NumEduc le font en quelques clics : exercices adaptés, texte à trous, lecture à voix haute, pictogrammes.</p>
        <div class="actions"><a class="btn" href="/creation-applications#ecole">Voir les applications</a></div>
      </article>
    </div>
  </div>
</section>

<section class="section section--alt" aria-labelledby="projet-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Participatif et solidaire</p>
      <h2 id="projet-titre">Un projet construit avec celles et ceux qui s’en servent</h2>
    </div>
    <ol class="steps">
      <li><h3>Un besoin</h3><p>Repéré en classe, à la maison ou en établissement.</p></li>
      <li><h3>Un outil simple</h3><p>Construit et testé avec les élèves, parents et professionnels.</p></li>
      <li><h3>Partagé</h3><p>Mis à disposition de tous, pour aider le plus grand nombre.</p></li>
    </ol>
    <p class="callout">Un accompagnement éducatif et pédagogique, complémentaire des professionnels qui suivent l’élève. Aucun diagnostic ni acte de rééducation.</p>
  </div>
</section>

<section class="section" aria-labelledby="apps-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Les applications</p>
      <h2 id="apps-titre">Des outils nés en classe, simples à prendre en main</h2>
      <p>Chaque application part d’un vrai besoin repéré sur le terrain.</p>
    </div>
    <div class="grid grid--2 h-apps">
      {demo_card("numadapt", "NumAdapt", "Adapter un cours ou un exercice en quelques clics : texte à trous, QCM, lecture à voix haute, police et couleurs.", "Démonstration de NumAdapt : un texte collé devient un texte à trous avec boîte à mots, première lettre donnée, et son corrigé.", NUMADAPT_URL_PUBLIC)}
      {demo_card("pictoeduc", "PictoEduc", "Créer un pictogramme sur mesure, avec le mot dessous, prêt à imprimer. Sept styles au choix, du dessin simple au noir et blanc.", "Démonstration de PictoEduc : la page de création, le choix parmi sept styles, le type de consigne, le texte sous l’image et la taille d’impression.", "/pictoeduc-app")}
      {exo_card()}
    </div>
    <p class="h-also"><strong>Et aussi :</strong> <a href="/creation-applications#scan-manuscrit">Scan Manuscrit</a>, pour transformer une page écrite à la main en texte numérique.</p>
    <div class="btn-row"><a class="btn btn--ghost" href="/creation-applications">Toutes les applications</a></div>
  </div>
</section>

<section class="section section--alt" aria-labelledby="besoins-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Besoins éducatifs particuliers</p>
      <h2 id="besoins-titre">Troubles DYS et besoins éducatifs particuliers</h2>
      <p>NumEduc accompagne les élèves qui utilisent un ordinateur pour compenser leurs difficultés, avec les outils prévus pour eux et ceux autorisés par leur établissement, y compris dans le cadre d’un PAP.</p>
    </div>
    {NEEDS}
    <div class="grid grid--2 h-duo">
      <article class="card"><h3>Avec l’élève</h3><p>Prendre en main le clavier, la lecture audio, la dictée vocale et les outils d’adaptation des documents. Puis s’entraîner sur des tâches proches de celles de sa classe, à son rythme.</p></article>
      <article class="card"><h3>Avec l’enseignant et la famille</h3><p>Préparer des supports faciles à compléter, installer des routines que l’élève peut suivre seul, et garder les mêmes habitudes à la maison.</p></article>
    </div>
    <div class="btn-row"><a class="btn btn--ghost" href="/accompagnement#besoins">Voir l’accompagnement</a></div>
  </div>
</section>

<section class="section section--flush-bottom" aria-labelledby="pourqui-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Pour qui</p>
      <h2 id="pourqui-titre">Vous accompagnez un enfant ? NumEduc est pour vous.</h2>
    </div>
    <div class="grid grid--3">
      {h_card("people", "Parents", "Aider votre enfant à devenir autonome", ["Comprendre l’ordinateur et les outils de votre enfant.", "L’aider pour les devoirs, sans faire à sa place.", "Des séances à Verdun et alentour."], [("Accompagnement des familles", "/accompagnement#parent")])}
      {h_card("scolaire", "Enseignants et AESH", "Adapter sans y passer vos soirées", ["Une fiche adaptée pour un élève à PAP, en quelques minutes.", "Des méthodes simples pour l’ordinateur en classe.", "Des formations en petit groupe."], [("Essayer NumAdapt", NUMADAPT_URL_PUBLIC), ("Formations", "/formations")])}
      {h_card("adultes", "Éducateurs", "Rendre les consignes visibles", ["Des pictogrammes sur mesure pour une consigne ou une règle de vie.", "Le mot écrit dessous, sans faute.", "Prêts à imprimer en 5, 7, 10 ou 15 cm."], [("Essayer PictoEduc", "/pictoeduc-app")])}
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="cta-band">
      <h2>Parlons de votre élève ou de votre classe</h2>
      <p>Un besoin, une idée d’outil, une question : écrivez, on cherche ensemble la solution la plus simple.</p>
      <div class="btn-row"><a class="btn" href="/contact">Échanger avec NumEduc</a></div>
    </div>
  </div>
</section>"""

page("/", "index.html", "NumEduc – Projet numérique participatif et solidaire à Verdun (Meuse)",
     "Aider les enfants à maîtriser l’ordinateur à l’école, et des applications simples pour adapter exercices et textes : pour parents, enseignants et éducateurs, à Verdun et en Meuse.",
     home, active="Accueil", ld=[ORG, WEBSITE], body_class="warm")

# ================================================================ ACCOMPAGNEMENT
def formation(title, hook, items, note=None, tag=None, for_who=None, more=None, extra_link=None, list_label="Ce que vous apprendrez", cta="Demander cette formation", security=None, anchor=None):
    parts = [f'<article class="card"{f' id="{anchor}"' if anchor else ''}>']
    if tag:
        parts.append(f'<p class="tag">{tag}</p>')
    parts.append(f"<h3>{title}</h3><p class=\"hook\">{hook}</p>")
    parts.append(f'<p class="subhead">{list_label}</p>{ul(items)}')
    if note:
        parts.append(f'<p class="note">{note}</p>')
    if security:
        parts.append(f'<div class="sec-chapter"><p class="sec-title">{icon("securite")} Chapitre sécurité</p>{ul(security)}</div>')
    if for_who:
        parts.append(f'<p class="for"><strong>Pour qui ?</strong> {for_who}</p>')
    if more:
        summary, body = more
        parts.append(f'<details><summary>En savoir plus : {summary}</summary><div class="details-body">{body}</div></details>')
    links = ""
    if extra_link:
        links += f'<a class="btn btn--ghost" href="{extra_link[0]}">{extra_link[1]}</a>'
    parts.append(f'<div class="actions"><a class="btn" href="/contact?sujet=formation">{cta}<span class="visually-hidden"> : {title}</span></a>{links}</div>')
    parts.append("</article>")
    return "".join(parts)

def cat_section(key, banner, cards, after=""):
    label = CATS[key][0]
    return f"""<section class="section cat cat--{key} cat-section" id="{key}" aria-labelledby="{key}-titre">
  <div class="container">
    <div class="cat-banner"><h2 id="{key}-titre">{icon(key)}{label}</h2><p>{banner}</p></div>
    <div class="grid">{"".join(cards)}</div>
    {after}
  </div>
</section>"""

more_arnaques = ("Arnaques, piratage et services officiels", """
<h4>Arnaques abordées</h4>""" + ul([
    "Hameçonnage (phishing) par e-mail, faux SMS ou faux avis de colis.",
    "Faux support technique, faux conseiller bancaire.",
    "Arnaques aux sentiments, faux placements financiers, faux sites de vente."]) + """
<h4>Piratage de compte</h4>""" + ul([
    "Comment il arrive, comment s’en apercevoir, comment reprendre la main.",
    "Mises à jour, applications fiables, sauvegardes régulières."]) + """
<h4>Si l’on est victime : les réflexes</h4>""" + ul([
    "Ne payez rien de plus, ne donnez ni code ni mot de passe, gardez les preuves (captures d’écran, messages).",
    "Changez vite les mots de passe concernés. Prévenez votre banque si une carte ou un compte est concerné."]) + """
<h4>Services officiels</h4>""" + ul([
    '<a href="https://17cyber.gouv.fr/">17Cyber</a> (voir aussi <a href="https://www.cybermalveillance.gouv.fr/17cyber">cybermalveillance.gouv.fr</a>) : service public gratuit de diagnostic en ligne, avec tchat avec un policier ou un gendarme si besoin.',
    '<a href="https://www.33700.fr/">33700</a> : signaler un SMS ou un appel indésirable.',
    '<a href="https://internet-signalement.gouv.fr/">Pharos</a> : signaler un contenu illicite sur internet. En urgence, composez le 17.',
    "Info Escroqueries : 0 805 805 817 (gratuit, du lundi au vendredi, de 9 h à 18 h 30)."]))

more_jeux = ("Détails, signalétique PEGI et aide", """
<h4>Ce qui est abordé</h4>""" + ul([
    "Pseudo et avatar prudents, réglages de confidentialité.",
    "Inconnus qui demandent un secret, des photos ou de changer de messagerie : savoir dire non et en parler.",
    "Monnaie virtuelle, contenus aléatoires payants, protection de la carte bancaire.",
    "Pauses et règles réalistes fixées ensemble."]) + """
<h4>Signalétique PEGI</h4>""" + ul([
    "Les classes d’âge 3, 7, 12, 16 et 18 indiquent si un jeu est adapté à l’âge du joueur. Elles ne mesurent pas la difficulté.",
    "Des pictogrammes signalent les contenus sensibles : violence, langage grossier, peur, drogue, sexe, discrimination, jeux de hasard, achats intégrés."]) + """
<h4>En cas de harcèlement</h4>""" + ul([
    "Bloquer, signaler, garder des preuves. Le 3018 (gratuit et confidentiel) accompagne les jeunes, leurs parents et les professionnels."]))

more_agent = ("Exemples de tâches, limites et données", """
<h4>Exemples de tâches</h4>""" + ul([
    "Trier et préparer des réponses aux e-mails.",
    "Résumer et classer des documents, rédiger des comptes rendus.",
    "Aider à la prise de rendez-vous, programmer des rappels."]) + """
<h4>Bonnes pratiques et limites</h4>""" + ul([
    "L’IA peut se tromper ou inventer : on relit et on garde la décision finale.",
    "Certaines tâches ne se confient pas à une IA.",
    "Données personnelles et informations confidentielles : savoir ce que l’on peut transmettre à un outil, et régler sa confidentialité (RGPD)."]))


besoins = f"""<aside class="besoins" id="besoins" aria-labelledby="besoins-titre">
  <h3 id="besoins-titre">Troubles DYS et besoins éducatifs particuliers</h3>
  <p>J’accompagne les élèves qui utilisent un ordinateur pour compenser leurs difficultés, avec les outils prévus pour eux et ceux autorisés par leur établissement, y compris dans le cadre d’un PAP.</p>
  {NEEDS}
  <div class="besoins-cols">
    <div><h4>Avec l’élève</h4><p>Prendre en main le clavier, la lecture audio, la dictée vocale et les outils d’adaptation des documents, puis s’entraîner sur des tâches proches de celles de sa classe, à son rythme.</p></div>
    <div><h4>Avec l’enseignant et la famille</h4><p>Préparer des supports faciles à compléter, installer des routines que l’élève peut suivre seul et garder les mêmes habitudes à la maison.</p></div>
  </div>
  <p class="note">Un accompagnement éducatif et pédagogique, complémentaire des professionnels qui vous suivent. Aucun diagnostic ni acte de rééducation.</p>
  <div class="btn-row"><a class="btn" href="/contact?sujet=formation">En parler ensemble</a></div>
</aside>"""

# ---------- Accompagnement + Formations (remplace l'ancienne page unique)
def tarifs_acc():
    return f"""<section class="section" id="tarifs" aria-labelledby="tarifs-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Accompagnement</p>
      <h2 id="tarifs-titre">L’accompagnement individuel</h2>
      <p class="lead">Pour un élève, un parent ou un senior : à la séance, ou au forfait pour un suivi dans la durée.</p>
    </div>
    <div class="prices">
      <article class="price price--violet">
        <h3>À la séance</h3>
        <p class="amount">50 € <span class="unit">/ heure</span></p>
        <p>Une séance centrée sur vos besoins et votre rythme.</p>
        <a class="btn" href="/contact?sujet=formation">Demander une séance</a>
      </article>
      <article class="price price--orange">
        <h3>Forfait 10 heures</h3>
        <p class="amount">350 € <span class="unit">les 10 heures</span></p>
        <p>Pour un suivi dans la durée, à répartir en plusieurs séances, soit 35&nbsp;€ de l’heure.</p>
        <a class="btn" href="/contact?sujet=formation">Demander le forfait</a>
      </article>
    </div>
    <p class="note">{TRAVEL}</p>
    <p class="note">Pour un groupe de 2 à 10 personnes, voir le tarif des <a href="#tarifs-formations">formations</a> ci-dessous.</p>
  </div>
</section>"""

PREREQ = "Avoir un ordinateur et une connexion internet."

def tarifs_form():
    return f"""<section class="section" id="tarifs-formations" aria-labelledby="tarifs-formations-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Formations</p>
      <h2 id="tarifs-formations-titre">Le tarif des formations</h2>
      <p class="lead">Des formations en groupe de 2 à 10 participants, sur 2 jours.</p>
    </div>
    <div class="prices prices--one">
      <article class="price price--orange">
        <h3>Formation en groupe</h3>
        <p class="amount">125 € <span class="unit">/ personne / jour</span></p>
        <p>Formation sur <strong>2 jours</strong>, pour <strong>2 à 10 participants</strong>, soit 250 € par personne pour la formation complète.</p>
        <p class="travel"><strong>Prérequis :</strong> {PREREQ}</p>
        <a class="btn" href="/contact?sujet=formation">Demander une formation</a>
      </article>
    </div>
  </div>
</section>"""

def cta_band(text, label="Échangeons", href="/contact?sujet=formation"):
    return f"""<section class="section">
  <div class="container">
    <div class="cta-band">
      <h2>Un premier échange pour avancer</h2>
      {text}
      <div class="btn-row"><a class="btn" href="{href}">{label}</a></div>
    </div>
  </div>
</section>"""

INSPIRATIONS = """<section class="section section--alt" aria-labelledby="inspirations-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Références</p>
      <h2 id="inspirations-titre">Mes inspirations pédagogiques</h2>
      <p>La relation de confiance, le jeu, la protection de la vie privée et la progression des compétences nourrissent ma démarche.</p>
    </div>
    <ul class="links-list">
      <li><a href="https://www.promeneursdunet.fr/">Promeneurs du Net</a><p>Écoute et présence éducative.</p></li>
      <li><a href="https://www.education.gouv.fr/l-odyssee-du-numerique-450604">L’Odyssée du numérique</a><p>Jeu et dialogue en famille.</p></li>
      <li><a href="https://www.cnil.fr/fr/education">CNIL</a><p>Données personnelles et vie privée.</p></li>
      <li><a href="https://eduscol.education.gouv.fr/5520/evaluer-developper-et-certifier-les-competences-numeriques">Éducation nationale</a><p>Compétences et citoyenneté numériques.</p></li>
    </ul>
    <p class="note">Ces organismes sont cités comme références pédagogiques. Cette rubrique ne constitue pas une affiliation, un agrément ou un partenariat officiel.</p>
  </div>
</section>"""

OUTILS_ELEVE_GROUPS = [
    ("doc", "Adapter les documents de l’enseignant", "Transformer une fiche, une leçon ou un exercice pour qu’il soit facile à lire et à compléter.", [
        ("Numériser une fiche papier", "une photo ou un scan suffit pour obtenir un document modifiable."),
        ("Police et taille du texte", "choisir une police lisible, agrandir les caractères."),
        ("Espacements", "écarter les lettres, les mots et les lignes pour moins se perdre."),
        ("Couleurs de lecture", "colorer les syllabes, alterner la couleur des lignes, changer la couleur du fond."),
        ("Surligner, masquer, annoter", "mettre en valeur l’essentiel et cacher ce qui gêne."),
        ("Répondre directement sur le document", "écrire dans les cases et sur les pointillés, sans recopier l’énoncé.")]),
    ("ecrire", "Écrire et comprendre", "Des aides pour rédiger avec moins de fautes et comprendre chaque mot.", [
        ("Correcteur orthographique", "repérer et corriger les fautes au fil de l’écriture."),
        ("Prédicteur de mots", "proposer les mots probables, y compris quand ils sont écrits « comme ils se prononcent »."),
        ("Traducteur", "traduire un mot ou un passage dans plus de 50 langues."),
        ("Dictionnaire", "afficher la définition d’un mot simplement en le surlignant.")]),
    ("voix", "Lire et écrire avec la voix", "La voix prend le relais quand lire ou écrire demande trop d’effort.", [
        ("Lecture vocale", "faire lire un texte à voix haute en un clic, à la vitesse qui convient."),
        ("Dictée vocale", "dicter un texte qui s’écrit tout seul dans le cahier numérique.")]),
    ("maths", "Mathématiques", "Se concentrer sur le raisonnement plutôt que sur la mise en page.", [
        ("Opérations posées", "additions, soustractions, multiplications et divisions posées automatiquement."),
        ("Formules", "écrire une formule en toutes lettres, en la dessinant ou en la dictant."),
        ("Géométrie", "tracer figures, droites et cercles avec des outils simples."),
        ("Fonctions", "tracer et manipuler des courbes.")]),
    ("pratique", "Outils pratiques", "Travailler sans jongler entre les fenêtres.", [
        ("Visionneuse de fichiers", "garder un document ou une autre leçon ouvert à côté du cahier."),
        ("Capture d’écran", "photographier le travail en cours et l’insérer dans le cahier.")]),
    ("orga", "S’organiser", "Savoir quoi faire, quand, et retrouver ses documents.", [
        ("Emploi du temps", "par matière, avec des semaines types."),
        ("Planification des devoirs", "tous les devoirs au même endroit, classés par matière."),
        ("Classement automatique", "notes et documents rangés par cahier, matière et chapitre.")]),
]

def outils_eleve():
    cards = []
    for key, title, intro, items in OUTILS_ELEVE_GROUPS:
        lis = "".join(f"<li><strong>{n}</strong> : {d}</li>" for n, d in items)
        cards.append(f'<article class="card tool-card tool-card--{key}"><h3>{title}</h3><p>{intro}</p><ul>{lis}</ul></article>')
    return f"""<section class="section" id="outils-eleve" aria-labelledby="outils-eleve-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Accompagnement de l’élève</p>
      <h2 id="outils-eleve-titre">Toutes les fonctionnalités que l’élève apprend à utiliser</h2>
      <p class="lead">Selon ses besoins et les outils autorisés par son établissement, l’élève apprend à se servir de chacune de ces aides, jusqu’à les utiliser seul en classe et à la maison.</p>
    </div>
    <div class="grid grid--3">{"".join(cards)}</div>
    <p class="note">Je m’adapte aux logiciels déjà utilisés par l’élève et son établissement : ces fonctionnalités existent dans plusieurs outils d’aide, gratuits ou payants.</p>
  </div>
</section>"""

SENIOR_USAGES = [
    ("Garder le lien avec la famille", ["Appeler ses enfants et petits-enfants en vidéo, même à plusieurs.", "Envoyer un message vocal quand écrire est fatigant.", "Rejoindre le groupe de discussion de la famille."]),
    ("Les photos et les souvenirs", ["Recevoir les photos des proches et les retrouver facilement.", "Faire de la place sur le téléphone sans rien perdre.", "Commander des tirages ou un album photo."]),
    ("La santé", ["Prendre un rendez-vous médical en ligne et recevoir le rappel.", "Consulter ses remboursements sur son compte d’assurance maladie.", "Faire une téléconsultation depuis la tablette."]),
    ("Les démarches", ["Se connecter aux sites officiels avec une identité unique (FranceConnect).", "Déclarer ses revenus, consulter sa retraite.", "Scanner et envoyer un justificatif avec le téléphone."]),
    ("L’argent, en sécurité", ["Consulter ses comptes avec l’application de sa banque.", "Valider un paiement sans jamais donner ses codes.", "Repérer un faux conseiller ou un faux site marchand."]),
    ("Le quotidien", ["Commander ses courses ou un cadeau, suivre un colis.", "Trouver un horaire de bus ou de train, acheter un billet.", "Utiliser le GPS pour se rendre à un nouveau rendez-vous."]),
    ("Les loisirs", ["Regarder un film ou une émission en replay.", "Écouter la radio, des livres audio, de la musique.", "Jouer à des jeux de mémoire ou de lettres, lire le journal."]),
    ("Le confort d’utilisation", ["Agrandir les textes et les icônes, augmenter le contraste.", "Faire lire un texte à voix haute, dicter un message.", "Simplifier l’écran d’accueil pour ne garder que l’essentiel."]),
]

def senior_section():
    cards = "".join(f'<article class="card usage-card"><h3>{t}</h3>{ul(items)}</article>' for t, items in SENIOR_USAGES)
    return f"""<section class="section cat cat--adultes cat-section" id="senior" aria-labelledby="senior-titre">
  <div class="container">
    <div class="cat-banner"><h2 id="senior-titre">{icon("adultes")}Seniors</h2><p>Prendre confiance et garder le lien, à son rythme.</p></div>
    <div class="senior-intro">
      <div>
        <p class="lead">On part de ce que vous voulez faire, sur votre propre téléphone, tablette ou ordinateur, chez vous. Chaque séance se termine par une fiche mémo pour refaire seul les gestes appris.</p>
        <ul class="senior-points">
          <li><strong>À domicile</strong>, sur votre appareil</li>
          <li><strong>Une fiche mémo</strong> après chaque séance</li>
          <li><strong>À votre rythme</strong>, avec des répétitions</li>
          <li><strong>Avec un proche</strong> si vous le souhaitez</li>
        </ul>
      </div>
      <div class="btn-row"><a class="btn" href="/contact?sujet=formation">Demander un accompagnement</a></div>
    </div>
    <h3 class="usage-title">Des exemples concrets de ce que l’on peut apprendre ensemble</h3>
    <div class="usage-grid">{cards}</div>
    <p class="note">Les arnaques visent souvent les seniors : à chaque séance, on apprend aussi à repérer les faux SMS, les faux appels et les faux sites.</p>
  </div>
</section>"""

PROFILS = f"""<section class="section section--flush-bottom" aria-labelledby="profils-titre">
  <div class="container">
    <h2 id="profils-titre" class="visually-hidden">Choisir son accompagnement</h2>
    <ul class="profils">
      <li><a href="#eleve"><span class="profil-icon">{icon("scolaire")}</span><strong>Élève</strong><span>Du CM2 au bac, dont troubles DYS</span></a></li>
      <li><a href="#parent"><span class="profil-icon">{icon("people")}</span><strong>Parent</strong><span>Repères en famille, écrans, sécurité</span></a></li>
      <li><a href="#senior"><span class="profil-icon">{icon("adultes")}</span><strong>Senior</strong><span>Famille, santé, démarches, loisirs</span></a></li>
    </ul>
  </div>
</section>"""

ACC_CTA = "Demander cet accompagnement"

acc = f"""<section class="page-hero">
  <div class="container">
    <p class="eyebrow">Accompagnement</p>
    <h1>À chacun son déclic</h1>
    <p class="lead">En classe, à la maison ou au quotidien : apprendre à utiliser ses outils, à son rythme, pour gagner en autonomie.</p>
    <p>Un accompagnement individuel, au fil des séances, à Verdun et dans la Meuse. On avance ensemble, pas à pas. Pour un groupe de 2 à 10 personnes, <a href="/formations">voir les formations</a>.</p>
    <div class="btn-row"><a class="btn" href="/contact?sujet=formation">Demander un accompagnement</a></div>
  </div>
</section>
""" + PROFILS + f"""<section class="section cat cat--scolaire cat-section" id="scolaire" aria-labelledby="scolaire-titre">
  <div class="container">
    <div class="cat-banner"><h2 id="scolaire-titre">{icon("scolaire")}Élèves</h2><p>Un ordinateur en classe, et l’autonomie pour s’en servir.</p></div>
    <div class="eleve-grid">{formation("Élève", "Utiliser son ordinateur pour réaliser toute une activité scolaire, du document reçu au devoir rendu.", [
        "Scanner ou récupérer une fiche.", "Ouvrir, compléter et annoter un document.", "Nommer, enregistrer et ranger son travail.",
        "Transmettre le bon fichier à l’enseignant.", "Retrouver sa correction et reprendre son travail."],
        note="Des séances qui simulent la classe, sur des supports proches de ceux de l’établissement. Clavier, lecture audio et dictée vocale : l’apprentissage s’adapte aux besoins et aux outils de l’élève. En milieu scolaire et à domicile.",
        tag="CM2 au bac", extra_link=("#outils-eleve", "Toutes les fonctionnalités pour l’élève"), cta=ACC_CTA, anchor="eleve")}{besoins}</div>
  </div>
</section>
""" + outils_eleve() + f"""<section class="section cat cat--scolaire cat-section section--alt" id="familles" aria-labelledby="parent-titre">
  <div class="container">
    <div class="cat-banner"><h2 id="parent-titre">{icon("people")}Parents</h2><p>Des repères en famille, sans jugement.</p></div>
    <div class="grid grid--2">{formation("Parent", "Comprendre les usages de son enfant, soutenir son autonomie et construire des repères en famille.", [
        "Conserver les habitudes scolaires à la maison.", "Régler la confidentialité et le contrôle parental.", "Encadrer les achats et les téléchargements.",
        "Parler des écrans, des réseaux sociaux et de l’IA.", "Reconnaître les risques et savoir vers qui se tourner."],
        note="Ateliers parents-enfants ou accompagnements ciblés, avec une approche sans jugement.", tag="Parents &amp; enfants", cta=ACC_CTA, anchor="parent")}<aside class="card parent-aside" aria-labelledby="parent-deroule"><h3 id="parent-deroule">Comment ça se passe</h3><ul><li>Un premier échange pour comprendre la situation de la famille.</li><li>Des séances avec le parent seul, ou parent et enfant ensemble.</li><li>Des réglages faits ensemble sur vos propres appareils.</li><li>Une fiche de repères à garder à la maison.</li></ul></aside></div>
  </div>
</section>
""" + senior_section() + "\n" + DEMARCHE.replace('class="section"', 'class="section section--alt"', 1) + "\n" + cta_band(
    "<p>Vous êtes un élève, un parent ou un senior ? Présentez votre situation et l’accompagnement que vous recherchez.</p><p>Évitez d’indiquer des informations médicales ou confidentielles concernant un enfant.</p>")

page("/accompagnement", "accompagnement.html", "Accompagnement au numérique à Verdun – NumEduc",
     "Accompagnement individuel au numérique à Verdun et en Meuse : élèves (dont troubles DYS), parents et seniors, à domicile ou en établissement, à son rythme.",
     acc, active="Accompagnement", ld=[service("Accompagnement individuel au numérique",
         "Accompagnement individuel au numérique, au fil des séances, à domicile ou en établissement scolaire : utiliser l’ordinateur en classe (dont troubles DYS et PAP), repères numériques en famille, autonomie numérique des seniors.",
         "/accompagnement", ["Accompagnement au numérique", "Aide à l’utilisation de l’ordinateur en classe", "Inclusion numérique des seniors"],
         ["Élèves du CM2 au bac", "Élèves avec troubles DYS", "Parents", "Seniors"])])

# ---------- Formations
SEC_MORE = ("Détails, services officiels et signalétique PEGI", more_arnaques[1] + """
<h4>Réseaux sociaux et vie privée</h4>""" + ul([
    "Régler la confidentialité de ses comptes.", "Réfléchir avant de publier ou de transférer.",
    "Réagir au cyberharcèlement.", "Vérifier une information avant de la partager."]) + more_jeux[1])

CARTE_THEMES = [
    ("Enseignants : l’ordinateur en classe", ["Adapter un support existant sans tout reconstruire", "Préparer des documents faciles à compléter",
        "Distribuer et récupérer les fichiers simplement", "Annoter et retourner les productions numériques", "Installer des routines que l’élève peut suivre seul",
        "Outils pour les troubles DYS (lecture vocale, dictée vocale, adaptation des documents)", "Données des élèves, mots de passe des comptes de classe et RGPD"]),
    ("EHPAD : la tablette au service du lien", ["Découvrir une tablette", "Préparer des appels vidéo avec les familles", "Consulter des photos et partager des souvenirs",
        "Accompagner une démarche simple", "Former les équipes à la prise en main du matériel", "Photos, vie privée et droit à l’image"]),
    ("Intelligence artificielle", ["Utiliser un assistant IA et bien poser sa question", "Créer des images, supports et présentations avec l’IA",
        "Garder un regard critique sur les réponses", "Créer un agent IA pour automatiser des tâches", "Droit d’auteur et données personnelles (RGPD)"]),
    ("Sécurité et vie privée", ["Arnaques : hameçonnage, faux SMS et faux supports", "Mots de passe et double authentification", "Réseaux sociaux et vie privée",
        "Jeux en ligne : inconnus, achats intégrés et « loot boxes »", "Contrôle parental et temps d’écran", "Cyberharcèlement : prévenir et réagir",
        "Savoir réagir et vers qui se tourner si l’on est victime"]),
    ("Outils du quotidien", ["Messagerie et pièces jointes", "Classer et sauvegarder ses documents", "Démarches en ligne",
        "Appels vidéo et partage de photos", "Adapter les réglages (texte, affichage)"]),
    ("Outils d’aide pour les élèves", ["Adapter un document : police, espacements, couleurs, syllabes", "Lecture vocale et dictée vocale",
        "Correcteur, prédicteur de mots, traducteur et dictionnaire", "Outils de mathématiques : opérations, formules, géométrie, fonctions",
        "S’organiser : emploi du temps, devoirs, classement des fichiers"]),
]

def carte_form():
    groups = []
    n = 0
    for legend, items in CARTE_THEMES:
        boxes = []
        for it in items:
            n += 1
            boxes.append(f'<li><input type="checkbox" id="theme-{n}" name="theme" value="{it}"><label for="theme-{n}">{it}</label></li>')
        groups.append(f'<fieldset class="carte-group"><legend>{legend}</legend><ul>{"".join(boxes)}</ul></fieldset>')
    return f"""<form class="carte" method="get" action="/contact">
  <input type="hidden" name="sujet" value="formation">
  <div class="carte-grid">{"".join(groups)}</div>
  <p class="note">Un autre sujet ? Précisez-le dans votre message à l’étape suivante.</p>
  <button type="submit" class="btn">Demander ma formation à la carte</button>
</form>"""

def fcard(cat, *a, **k):
    return f'<div class="cat cat--{cat}">' + formation(*a, **k) + "</div>"

formations_page = f"""<section class="page-hero">
  <div class="container">
    <p class="eyebrow">Formations</p>
    <h1>Se former ensemble, sur 2 jours</h1>
    <p class="lead">Des formations en groupe de 2 à 10 participants, pour une école, une association, une structure, un EHPAD ou un groupe de particuliers, à Verdun, en Meuse et dans le Grand Est.</p>
    <p>Vous cherchez un suivi individuel ? <a href="/accompagnement">Voir l’accompagnement</a>.</p>
    <div class="btn-row"><a class="btn" href="/contact?sujet=formation">Demander une formation</a><a class="btn btn--ghost" href="#a-la-carte">Composer ma formation à la carte</a></div>
  </div>
</section>
<section class="section section--flush-bottom" aria-label="Format des formations">
  <div class="container">
    <ul class="format-strip">
      <li><strong>2 à 10 participants</strong><span>en groupe</span></li>
      <li><strong>2 jours</strong><span>de formation</span></li>
      <li><strong>Prérequis</strong><span>un ordinateur et une connexion internet</span></li>
    </ul>
  </div>
</section>
<section class="section" aria-labelledby="catalogue-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Catalogue</p>
      <h2 id="catalogue-titre">Les formations</h2>
    </div>
    <div class="grid grid--2">
      {fcard("scolaire", "Enseignants : l’ordinateur en classe", "Intégrer les élèves équipés d’un ordinateur en limitant le double travail de préparation et de correction.", [
        "Adapter un support existant sans tout reconstruire.", "Préparer des documents faciles à compléter.", "Distribuer et récupérer les fichiers simplement.",
        "Annoter et retourner les productions numériques.", "Installer des routines que l’élève peut suivre seul."],
        note="Les formations partent de vos documents et des outils autorisés par votre établissement, y compris pour les élèves bénéficiant d’un PAP.",
        tag=icon("scolaire") + " Écoles &amp; établissements",
        security=["Partager et rendre des fichiers sans exposer les données des élèves.", "Gérer les mots de passe des comptes de classe.", "Respecter les règles de l’établissement et le RGPD."])}
      {fcard("adultes", "EHPAD : la tablette au service du lien", "Rapprocher les résidents de leurs familles éloignées et accompagner les usages avec les équipes.", [
        "Découvrir une tablette en individuel ou en petit groupe.", "Préparer des appels vidéo avec les familles.", "Consulter des photos et partager des souvenirs.",
        "Accompagner une démarche simple selon les besoins.", "Former les équipes à la prise en main du matériel."],
        note="Les interventions respectent les souhaits des résidents et s’organisent avec l’établissement.", tag=icon("adultes") + " Résidents &amp; équipes",
        security=["Repérer les SMS et les appels suspects.", "Protéger la tablette et les comptes des résidents.", "Partager des photos en respectant la vie privée et le droit à l’image."])}
      {fcard("ia", "L’intelligence artificielle au quotidien et pour automatiser", "Utiliser l’IA pour écrire, chercher et créer des visuels, puis construire un assistant qui prend en charge vos tâches répétitives.", [
        "Utiliser un assistant IA et bien poser sa question", "Réaliser des images, supports et présentations avec l’IA", "Garder un regard critique sur les réponses",
        "Comprendre ce qu’est un agent IA", "Choisir les tâches à automatiser : e-mails, documents, rendez-vous", "Rédiger des consignes claires",
        "Construire et tester un premier agent", "Respecter le droit d’auteur et les données personnelles (RGPD)"],
        tag=icon("ia") + " Intelligence artificielle",
        for_who="Débutants et utilisateurs avancés : enseignants, éducateurs, professionnels, indépendants, associations, particuliers. Aucune connaissance en programmation n’est demandée.", more=more_agent,
        security=["Ne pas transmettre de données personnelles ou confidentielles.", "Choisir ce que l’on peut confier ou non à un agent, et protéger ses accès.", "Repérer les fausses images et les arnaques créées avec l’IA.", "Relire et vérifier avant d’envoyer ou de partager."])}
      {fcard("securite", "Sécurité et vie privée sur Internet et dans le jeu vidéo", "Se protéger, protéger ses enfants et garder la maîtrise de ses informations, en ligne comme dans les jeux.", [
        "Reconnaître les arnaques : hameçonnage, faux SMS, faux supports", "Protéger ses comptes : mots de passe et double authentification",
        "Régler la confidentialité de ses comptes et réfléchir avant de publier", "Jeux en ligne : données personnelles, inconnus, achats intégrés et « loot boxes »",
        "Temps de jeu, cyberharcèlement et contrôle parental", "Savoir réagir et vers qui se tourner si l’on est victime"],
        tag=icon("securite") + " Sécurité numérique", for_who="Tout public : élèves et familles, jeunes joueurs, parents, seniors, salariés, équipes éducatives et équipes d’une structure.", more=SEC_MORE)}
    </div>
  </div>
</section>
<section class="section section--alt" id="a-la-carte" aria-labelledby="carte-titre">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">Sur mesure</p>
      <h2 id="carte-titre">Formation à la carte</h2>
      <p class="lead">Cochez les sujets que vous voulez aborder : je construis une formation qui correspond à votre groupe. Vos choix sont repris dans le formulaire de contact, où vous pourrez préciser le nombre de participants et le lieu.</p>
    </div>
    {carte_form()}
  </div>
</section>
""" + cta_band(
    "<p>Vous êtes une école, une association, une collectivité, une entreprise ou un EHPAD ? Indiquez le format souhaité, le nombre de participants et le lieu de l’intervention.</p>")

page("/formations", "formations.html", "Formations au numérique en groupe en Meuse – NumEduc",
     "Formations au numérique en groupe (2 à 10 personnes, 2 jours) à Verdun et en Meuse : enseignants, EHPAD, IA, sécurité en ligne, formation à la carte.",
     formations_page, active="Formations", ld=[service("Formations au numérique en groupe",
         "Formations en groupe de 2 à 10 participants, sur 2 jours : enseignants (l’ordinateur en classe), EHPAD (la tablette au service du lien), intelligence artificielle et agents IA, sécurité et vie privée sur Internet et dans le jeu vidéo, formation à la carte.",
         "/formations", ["Formation au numérique", "Formation à l’intelligence artificielle", "Formation à la sécurité numérique"],
         ["Enseignants", "Établissements scolaires", "EHPAD", "Associations", "Entreprises", "Particuliers"])])

# ================================================================ APPLICATIONS
APPS = [
    ("numadapt", "NumAdapt", "Web · ordinateur, tablette et smartphone · installable comme une application", f"""
<p>NumAdapt adapte en quelques clics un document de cours ou un exercice pour un élève à besoins particuliers, notamment dans le cadre d’un PAP. On choisit l’adaptation, on envoie le document, et l’on obtient une version prête à imprimer ou à enregistrer.</p>
<h3>Pour qui</h3><p>Les enseignants, AESH et parents qui préparent des supports pour des élèves DYS ou en difficulté de lecture et d’écriture.</p>
<h3>Fonctionnalités principales</h3>{ul(["<strong>Texte à trous</strong> sur les mots-clés, avec le corrigé.", "<strong>QCM et questions de compréhension</strong> à partir du texte.", "<strong>Écouter</strong> : le texte lu à voix haute, phrase par phrase, avec une vitesse réglable et une mise en page aérée.", "Police, taille et interlignage adaptés pour chaque fiche.", "Documents acceptés : Word, PDF, texte, ou une photo de la fiche papier."])}
<h3>Exemple</h3><p class="example">Une enseignante de 6e photographie sa leçon de sciences. NumAdapt en tire le texte, prépare un texte à trous sur les mots-clés et son corrigé. Elle l’imprime pour l’élève qui a un PAP, et le reste de la classe garde la fiche habituelle.</p>
<h3>Vos données</h3><p>NumAdapt ne conserve aucun document. N’importez pas de documents contenant des données personnelles d’élèves.</p>
<div class="btn-row"><a class="btn" href="{NUMADAPT_URL_PUBLIC}">Utiliser NumAdapt</a></div>"""),
    ("pictoeduc", "PictoEduc", "Web · ordinateur, tablette et smartphone · sans compte", f"""
<p>PictoEduc crée des pictogrammes sur mesure, prêts à imprimer. On décrit ce que l’image doit montrer, on choisit un style, et l’intelligence artificielle (Gemini, de Google) dessine le pictogramme. PictoEduc ajoute ensuite le mot ou la phrase en dessous, sans faute, au format carré de 5, 7, 10 ou 15 cm.</p>
<h3>Pour qui</h3><p>Les éducateurs spécialisés, les enseignants et les professionnels du paramédical qui ont besoin d’un pictogramme introuvable dans les banques d’images : une consigne précise, une règle de vie, une situation du quotidien.</p>
<h3>Fonctionnalités principales</h3>{ul(["<strong>Quatre styles</strong> : semi-réaliste doux, dessin simple, réaliste, noir et blanc, et la possibilité de joindre des images d’exemple dont le style sera copié.", "<strong>Personnage</strong> (garçon, fille, enfant, adulte) et <strong>type de consigne</strong> : neutre, interdiction (cercle rouge barré) ou consigne positive.", "<strong>Texte sous l’image</strong> : un mot ou une phrase, avec une traduction au choix (anglais, arabe, turc, ukrainien…).", "<strong>Format d’impression</strong> : toujours carré, texte compris, en 5 × 5 cm ou 7 × 7 cm, et une planche A4 en un clic.", "<strong>Bibliothèque partagée</strong> : tous les pictogrammes déjà créés, à reprendre avec son propre texte, sans attendre ni les refaire."])}
<h3>Exemple</h3><p class="example">Un éducateur prépare une règle de vie pour un groupe : il écrit « un enfant qui tire les cheveux d’une camarade », choisit « Interdiction » et la phrase « Je ne tire pas les cheveux ». PictoEduc lui propose le pictogramme, qu’il imprime en 7 cm pour l’afficher, et en 5 cm pour le classeur de l’enfant.</p>
<h3>Vos données</h3><p>La description est envoyée à Google pour dessiner l’image. Chaque image créée rejoint la bibliothèque partagée, visible par tous les utilisateurs de PictoEduc. N’écrivez ni le nom ni des informations personnelles d’un enfant.</p>
<div class="btn-row"><a class="btn" href="/pictoeduc-app">Utiliser PictoEduc</a></div>"""),
    ("babeltech", "BabelTech", "Android · sans compte, sans publicité, sans abonnement", f"""
<p>BabelTech sert à cataloguer une collection physique directement sur le téléphone : films (DVD, Blu-ray, 4K), livres, CD et vinyles. Toutes les données restent sur l’appareil.</p>
<h3>Pour qui</h3><p>Les collectionneurs qui ont des centaines, voire des milliers d’objets, et qui veulent savoir ce qu’ils possèdent et à qui ils ont prêté quoi.</p>
<h3>Fonctionnalités principales</h3>{ul(["Ajout par photo de la pochette ou scan du code-barres : la fiche se remplit toute seule, et reste entièrement modifiable.", "Bibliothèque filtrable (Films, Livres, Musique), suivi des prêts et statistiques.", "Sauvegarde au format ZIP pour ne rien perdre."])}
<h3>Exemple</h3><p class="example">En brocante, vous tombez sur un Blu-ray. Vous cherchez le titre dans votre bibliothèque, et en deux secondes vous savez si vous l’avez déjà. Le soir, un ami vous emprunte un vinyle : sur sa fiche, vous indiquez « Prêté » et son prénom. Il apparaît dans l’onglet Prêts. Quand il vous le rend, vous repassez la fiche sur « En stock ».</p>"""),
    ("pratilio", "Pratilio", "Android et web (également installable comme une application)", f"""
<p>Pratilio est une application de gestion de cabinet pour les professionnels paramédicaux libéraux, en particulier les ergothérapeutes et les psychomotriciens. Chaque professionnel a son propre compte, avec des données strictement isolées et synchronisées entre le téléphone et le web.</p>
<p>L’application web s’installe depuis <a href="https://pratilio.web.app/">https://pratilio.web.app/</a>.</p>
<h3>Fonctionnalités principales</h3>{ul(["<strong>Agenda</strong> — rendez-vous et déplacements, avec calcul de la distance aller-retour et des frais kilométriques.", "<strong>Patients</strong> — un dossier par personne, avec coordonnées, rendez-vous et documents.", "<strong>Facturation</strong> — devis, factures et avoirs numérotés, TVA exonérée par défaut pour les auto-entrepreneurs, affichage en TTC au choix, envoi par Gmail.", "<strong>Recettes</strong> — suivi des encaissements : chaque facture payée est inscrite au mois où elle est encaissée.", "<strong>Réglages</strong> — profil, prestations propres à chaque profession, horaires, messages préremplis, export et import. Chaque enregistrement demande une confirmation."])}
<h3>Exemple</h3><p class="example">Une ergothérapeute de Verdun planifie une évaluation à domicile, établit le devis, puis la facture avec les frais de déplacement, et voit le paiement apparaître dans les recettes du mois, depuis son téléphone.</p>
<p class="note">L’hébergement des données de santé (certification HDS) est en cours de déploiement.</p>"""),
    ("mes-rdv", "Mes RDV", "Android et navigateur (iPhone, ordinateur) · nom provisoire", f"""
<p>Mes RDV est une application de prise de rendez-vous en ligne pour les petits commerces et les indépendants. Elle rassemble l’agenda, les fiches clients et la réservation en ligne. Le nom reste provisoire.</p>
<h3>Pour qui</h3><p>Les professionnels qui travaillent sur rendez-vous, seuls ou en petite équipe : coiffeurs, barbiers, esthéticiennes, praticiens. Chacun crée son compte avec son e-mail ou Google et retrouve ses données sur tous ses appareils. On peut ajouter des collègues qui partagent les clients et les réglages, chacun avec son propre agenda.</p>
<h3>Exemple</h3><p class="example">Un barbier partage le lien de sa page de réservation sur Instagram. Un client y choisit une coupe et une barbe, puis prend un créneau libre, sans risque de doublon. Le rendez-vous arrive dans l’agenda. Le barbier envoie le rappel par SMS depuis son téléphone, en un clic, et peut voir le récapitulatif de la journée de ses collègues. Si le client annule avec son lien, le créneau se libère tout seul.</p>"""),
    ("scan-manuscrit", "Scan Manuscrit", "Web · Android", f"""
<p>Scan Manuscrit transforme une page écrite à la main en texte numérique, y compris en écriture cursive. On photographie la feuille : l’application détecte et recadre la page, puis propose un texte propre en quelques secondes, prêt à copier ou à partager.</p>
<h3>Pour qui</h3><p>Les enseignants, les étudiants et les professionnels qui prennent beaucoup de notes à la main, ainsi que toute personne qui souhaite retaper une lettre ou un carnet sans tout ressaisir.</p>
<h3>Exemple</h3><p class="example">Une enseignante photographie ses notes de conseil de classe. L’application en extrait le texte, souligne les mots douteux pour qu’elle les corrige d’un toucher, et retient les prénoms de ses élèves pour les proposer automatiquement la fois suivante. La photo est enregistrée dans sa galerie, puis supprimée des serveurs.</p>
<h3>Vos données</h3><p>La photo est transmise de façon chiffrée à Mistral AI (France) pour lire l’écriture, sans être enregistrée par numeduc.fr. Le texte et les mots retenus restent sur votre appareil.</p>
<div class="btn-row"><a class="btn" href="/scan-manuscrit-app">Utiliser Scan Manuscrit</a><a class="btn btn--ghost" href="/contact?sujet=application">Application Android</a></div>
"""),
    ("exoeduc", "ExoEduc", "Web · ordinateur, tablette et smartphone · sans compte", f"""
<p>ExoEduc génère des exercices scolaires adaptés aux élèves DYS, du CP à la 3e. On choisit le niveau et une notion des programmes officiels : l’application prépare l’exercice, avec une mise en page aérée et des polices adaptées, prêt à imprimer en A4 ou à enregistrer au format Word (.docx).</p>
<h3>Pour qui</h3><p>Les enseignants, AESH et parents qui préparent des exercices pour des élèves DYS, du CP à la 3e.</p>
<h3>Fonctionnalités principales</h3>{ul(["<strong>Programmes officiels</strong>, du CP à la 3e.", "<strong>Mise en page aérée</strong> et polices adaptées aux élèves DYS.", "<strong>Export</strong> imprimable au format A4, et fichier Word (.docx)."])}
<h3>Exemple</h3><p class="example">Un enseignant de CE2 choisit une notion de français au programme. ExoEduc prépare l’exercice, aéré, en police adaptée. Il l’imprime en A4 pour la séance, ou l’enregistre en Word pour l’ajuster.</p>
<h3>Vos données</h3><p>La demande (niveau, matière et notion) est envoyée à Mistral AI pour rédiger l’exercice. ExoEduc ne conserve pas l’exercice produit. N’indiquez pas le nom d’un élève.</p>
<div class="btn-row"><a class="btn" href="/exoeduc-app/">Utiliser ExoEduc</a></div>"""),
]

SHORT = {
    "numadapt": "Adapter un cours ou un exercice pour un élève à PAP : texte à trous, QCM et compréhension, lecture à voix haute.",
    "pictoeduc": "Créer un pictogramme sur mesure avec l’IA, avec le mot ou la phrase dessous, prêt à imprimer en 5, 7, 10 ou 15 cm.",
    "babeltech": "Cataloguer une collection de films, livres, CD et vinyles sur son téléphone, et suivre les prêts.",
    "pratilio": "La gestion de cabinet pour les paramédicaux libéraux : agenda, patients, facturation, recettes.",
    "mes-rdv": "La prise de rendez-vous en ligne pour les petits commerces et les indépendants.",
    "scan-manuscrit": "Transformer une page écrite à la main en texte numérique, même en cursive.",
    "exoeduc": "Générer un exercice scolaire adapté aux élèves DYS, du CP à la 3e : programmes officiels, mise en page aérée, polices DYS, export A4 et Word.",
}

def app_img(slug, eager=False):
    lazy = "" if eager else ' loading="lazy"'
    return (f'<picture><source srcset="/assets/img/apps/{slug}.webp" type="image/webp">'
            f'<img src="/assets/img/apps/{slug}.svg" alt="" width="1280" height="800"{lazy} decoding="async"></picture>')

portfolio = "".join(f"""<li class="work">
  <a href="#{slug}">
    {app_img(slug)}
    <span class="work-body"><strong>{name}</strong><span class="work-plat">{platform.split(" · ")[0]}</span><span class="work-desc">{SHORT[slug]}</span></span>
  </a>
</li>""" for slug, name, platform, _ in APPS)

apps_html = "".join(f"""<article class="app" id="{slug}" aria-labelledby="{slug}-titre">
  <figure>
    {app_img(slug)}
    <figcaption>Illustration de {name} (pas une capture d’écran)</figcaption>
  </figure>
  <div>
    <p class="app-kicker">Réalisation</p>
    <h3 id="{slug}-titre">{name}</h3>
    <p class="platform">{platform}</p>
    {body.replace("<h3>", "<h4>").replace("</h3>", "</h4>")}
  </div>
</article>""" for slug, name, platform, body in APPS)

# ---------- Outils en accès libre (compte GitHub AFAPF, publiés sur GitHub Pages)
OUTILS_LIBRES = [
    ("evic-adapt", "EViC-Adapt", "https://afapf.github.io/EViC-Adapt-/", "Bilan des compétences numériques · du CE1 à la 2nde",
     "Évaluer comment un élève se sert de l’ordinateur (souris, clavier, attention, mémoire) et comparer sa vitesse de frappe aux repères d’écriture à la main de son niveau.",
     [("Souris et geste", ["Pointage de cibles", "Glisser-déposer", "Double-clic et clic droit", "Tracé de précision", "Points à relier"]),
      ("Clavier", ["Copie de texte", "Répétition d’un mot", "Dictée de nombres"]),
      ("Raisonnement et calcul", ["Calcul mental", "Problèmes", "Suite logique (alternance chiffres et lettres)"]),
      ("Attention, perception et mémoire", ["Cherche et trouve", "Identique (repérer l’image identique)", "Assemblage de formes", "Mémorisation visuelle"]),
      ("Le bilan", ["Score sur 10 par épreuve et graphique", "Comparaison de la vitesse de frappe aux repères du niveau scolaire", "Observations de l’adulte pour chaque épreuve", "Choix des épreuves à inclure dans le rapport"])],
     "Un outil de repérage pour adapter l’apprentissage du clavier et l’équipement de l’élève, pas un diagnostic médical."),
    ("bcn", "BCN – Bilan de Capacité Numérique", "https://afapf.github.io/BCN-Bilan-Capacite-Numerique/", "Connaissances numériques scolaires · 8 à 18 ans",
     "Observer de façon structurée comment un jeune se sert des outils numériques de l’école, dans des écrans simulés : Windows, Android, navigateur, traitement de texte, messagerie.",
     [("Les 8 missions, au choix", ["Interface : retrouver les commandes principales", "Explorateur : suivre cinq chemins et ouvrir le bon fichier",
        "Traitement de texte : reconnaître les outils d’édition (enregistrer, gras, listes, copier-coller, annuler, imprimer…)", "Internet : choisir les commandes du navigateur",
        "Messagerie : pièces jointes, réponse et envoi", "Sécurité : reconnaître les protections et les alertes", "Dépannage : choisir l’outil adapté au problème",
        "Adaptation : identifier les aides numériques"]),
      ("Pour tous les élèves", ["Consignes écrites et lues à voix haute", "Mêmes commandes au clic ou au toucher, sans clavier obligatoire", "Ordinateur, tablette ou smartphone"]),
      ("Le suivi", ["Un dossier par élève et l’historique des passations", "Une courbe de progression", "Un bilan imprimable en PDF", "Une mission peut être interrompue puis reprise"])],
     "Version expérimentale en cours de validation, à utiliser avec des données fictives. Ce n’est pas un diagnostic et ne remplace pas une évaluation spécialisée."),
]
LOCAL_DATA = "<strong>Vos données :</strong> rien n’est envoyé à un serveur. Les profils et les résultats restent enregistrés sur votre appareil, dans le navigateur."

def outils_libres():
    cards = []
    for slug, name, url, kicker, desc, feats, foot in OUTILS_LIBRES:
        cards.append(f"""<article class="card libre" id="{slug}" aria-labelledby="{slug}-titre">
  <p class="app-kicker">{kicker}</p>
  <h3 id="{slug}-titre">{name}</h3>
  <p>{desc}</p>
  <p class="note">{foot}</p>
  <div class="btn-row"><a class="btn" href="{url}" target="_blank" rel="noopener">Ouvrir {name.split(" – ")[0]}<span class="visually-hidden"> (nouvel onglet)</span></a></div>
</article>""")
    return f"""<section class="section pro-section" id="outils-libres" aria-labelledby="outils-libres-titre">
  <div class="container">
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">Outils en accès libre</p>
      <h2 id="outils-libres-titre">Des outils d’évaluation et d’entraînement, directement en ligne</h2>
      <p>Ces outils s’ouvrent dans le navigateur, sans installation ni compte. Ils servent à repérer et à entraîner les compétences numériques ; ils ne remplacent pas un bilan réalisé par un professionnel.</p>
    </div>
    <div class="grid grid--2">{"".join(cards)}</div>
  </div>
</section>
"""

APPS_BY = {slug: (name, platform, body) for slug, name, platform, body in APPS}
LIBRES_BY = {o[0]: o for o in OUTILS_LIBRES}

def _split_btns(body):
    btns = re.findall(r'<div class="btn-row">.*?</div>', body, flags=re.S)
    for b_ in btns:
        body = body.replace(b_, "")
    links = "".join(re.findall(r'<a class="btn[^"]*".*?</a>', "".join(btns), flags=re.S))
    body = body.replace("<h3>", "<h4>").replace("</h3>", "</h4>")
    parts = body.split("<h4>")
    out = parts[0].strip()
    for part in parts[1:]:
        wide = part.startswith("Exemple") or part.startswith("Vos données")
        out += f'<div class="ac-col{" ac-wide" if wide else ""}"><h4>{part.strip()}</div>'
    return out, links

def app_card(slug, small=False):
    if slug in LIBRES_BY:
        _, name, url, kicker, desc, feats, foot = LIBRES_BY[slug]
        short_name = name.split(" – ")[0]
        visual = f'<div class="ac-visual ac-visual--tool" aria-hidden="true">{icon("securite" if slug == "bcn" else "file")}<span>{short_name}</span></div>'
        plat, short = "Web · accès libre, sans compte", desc
        detail = "".join(f'<div class="ac-col"><h4>{t}</h4>{ul(items)}</div>' for t, items in feats) + f'<p class="ac-data">{LOCAL_DATA}</p><p class="note ac-wide">{foot}</p>'
        links = f'<a class="btn" href="{url}" target="_blank" rel="noopener">Ouvrir {short_name}<span class="visually-hidden"> (nouvel onglet)</span></a>'
        tag = "Outil d’évaluation"
    else:
        name, platform, body = APPS_BY[slug]
        visual = f'<div class="ac-visual">{app_img(slug)}</div>'
        # « Web · Android » s'affiche en entier ; les plateformes plus longues ne gardent que le support.
        plat = platform if platform == "Web · Android" else platform.split(" · ")[0]
        short = SHORT[slug]
        detail, links = _split_btns(body)
        tag = None
        if not links:
            links = f'<a class="btn btn--ghost" href="/contact?sujet=application">Demander un accès</a>'
    tag_html = f'<p class="ac-tag">{tag}</p>' if tag else ""
    du_nom = "d’ExoEduc" if name == "ExoEduc" else f"de {name}"
    return f"""<article class="app-card{' app-card--small' if small else ''}" id="{slug}" aria-labelledby="{slug}-titre">
  {visual}
  <div class="ac-body">
    {tag_html}<h3 id="{slug}-titre">{name}</h3>
    <p class="ac-plat">{plat}</p>
    <p>{short}</p>
    <details class="ac-more"><summary>Voir le détail<span class="visually-hidden"> {du_nom}</span></summary><div class="ac-detail">{detail}</div></details>
    <div class="ac-actions">{links}</div>
  </div>
</article>"""

EDU = ["numadapt", "pictoeduc", "exoeduc", "scan-manuscrit", "evic-adapt", "bcn"]
AUTRES = ["pratilio", "mes-rdv", "babeltech"]

apps_page = f"""<section class="pro-hero pro-hero--compact">
  <div class="container pro-hero-grid">
    <div>
      <p class="pro-eyebrow">Création de sites internet et d’applications</p>
      <h1>Des sites et des applications <span class="pro-accent">pensés pour les usages réels</span></h1>
      <p class="lead">Des outils pour l’école et les besoins particuliers, et des applications sur mesure pour les professionnels.</p>
      <div class="btn-row">
        <a class="btn btn--light" href="#ecole">Outils pour l’école</a>
        <a class="btn btn--outline-light" href="#autres">Autres réalisations</a>
      </div>
    </div>
    <div class="pro-hero-visual" aria-hidden="true">
      <div class="pro-window"><span class="dots"><i></i><i></i><i></i></span>{app_img("numadapt", eager=True)}</div>
      <div class="pro-phone">{app_img("scan-manuscrit", eager=True)}</div>
    </div>
  </div>
</section>
<section class="section pro-section" id="ecole" aria-labelledby="ecole-titre">
  <div class="container">
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">École, DYS et besoins particuliers</p>
      <h2 id="ecole-titre">Les outils NumEduc</h2>
      <p>Adapter les documents, générer des exercices, créer des pictogrammes, numériser l’écrit et évaluer les compétences numériques des élèves.</p>
    </div>
    <div class="app-grid">{"".join(app_card(x) for x in EDU)}</div>
    <p class="callout app-rgpd"><strong>Protection des données :</strong> toutes les applications respectent le RGPD. EViC-Adapt et BCN n’envoient aucune donnée : tout reste sur votre appareil.</p>
    <p class="note">EViC-Adapt et BCN servent à repérer et à entraîner : ils ne remplacent pas un bilan réalisé par un professionnel.</p>
  </div>
</section>
<section class="section pro-section pro-section--alt" id="autres" aria-labelledby="autres-titre">
  <div class="container">
    <div class="section-head">
      <p class="pro-eyebrow pro-eyebrow--dark">Autres réalisations</p>
      <h2 id="autres-titre">Applications pour les professionnels et le quotidien</h2>
    </div>
    <div class="app-grid app-grid--small">{"".join(app_card(x, small=True) for x in AUTRES)}</div>
    <div class="callout app-access">
      <p><strong>Accès aux applications :</strong> pour obtenir un accès à l’une de ces applications, contactez-moi. Je vous explique comment l’utiliser et je vous ouvre l’accès.</p>
      <a class="btn" href="/contact?sujet=application">Demander un accès</a>
    </div>
    <p class="note">Les visuels sont des illustrations, et non des captures d’écran des applications.</p>
  </div>
</section>
<section class="section pro-section" aria-labelledby="services-titre">
  <div class="container svc-method">
    <div>
      <p class="pro-eyebrow pro-eyebrow--dark">Services</p>
      <h2 id="services-titre">Ce que je conçois pour vous</h2>
      <ul class="services services--compact">
        <li><span class="svc-icon">{icon("file")}</span><h3>Sites internet</h3><p>Clairs, accessibles et faciles à faire évoluer.</p></li>
        <li><span class="svc-icon">{icon("app")}</span><h3>Applications mobiles et web</h3><p>Android et navigateur, avec ou sans compte.</p></li>
        <li><span class="svc-icon">{icon("people")}</span><h3>Outils sur mesure</h3><p>Pour une structure, un cabinet ou un établissement.</p></li>
      </ul>
    </div>
    <div>
      <p class="pro-eyebrow pro-eyebrow--dark">Méthode</p>
      <h2>Du besoin à la mise en ligne</h2>
      <ol class="process process--compact">
        <li><h3>Comprendre votre besoin</h3></li>
        <li><h3>Proposer une maquette</h3></li>
        <li><h3>Développer et tester</h3></li>
        <li><h3>Mettre en ligne et faire évoluer</h3></li>
      </ol>
    </div>
  </div>
</section>
<section class="section pro-section" id="sur-mesure" aria-labelledby="sur-mesure-titre">
  <div class="container">
    <div class="pro-cta">
      <h2 id="sur-mesure-titre">Un site ou un outil sur mesure pour votre structure</h2>
      <p>Vous avez besoin d’une application ou d’un outil adapté à votre activité, à votre cabinet ou à votre établissement ? Je conçois des solutions personnalisées, simples à utiliser au quotidien.</p>
      <div class="btn-row"><a class="btn btn--light" href="/contact?sujet=application">Demander une création</a></div>
    </div>
  </div>
</section>"""

def _app(slug, name, cat, os_, desc, url=None, typ="SoftwareApplication"):
    d = {"@type": typ, "@id": BASE + "/creation-applications#" + slug, "name": name, "applicationCategory": cat,
         "operatingSystem": os_, "description": desc, "inLanguage": "fr", "author": ORG_REF, "publisher": ORG_REF}
    if url:
        d["url"] = url
    return d

SOFTWARE = [
    _app("numadapt", "NumAdapt", "EducationalApplication", "Web (navigateur), Android, iOS, Windows", SHORT["numadapt"], NUMADAPT_URL_PUBLIC, "WebApplication"),
    _app("pictoeduc", "PictoEduc", "EducationalApplication", "Web (navigateur)", SHORT["pictoeduc"], PICTOEDUC_URL_PUBLIC, "WebApplication"),
    _app("exoeduc", "ExoEduc", "EducationalApplication", "Web (navigateur)", SHORT["exoeduc"], BASE + "/exoeduc-app/", "WebApplication"),
    _app("scan-manuscrit", "Scan Manuscrit", "UtilitiesApplication", "Web (navigateur), Android", SHORT["scan-manuscrit"], BASE + "/scan-manuscrit-app"),
    _app("evic-adapt", "EViC-Adapt", "EducationalApplication", "Web (navigateur)", "Outil en accès libre de repérage pour adapter l’apprentissage du clavier et l’équipement de l’élève.", "https://afapf.github.io/EViC-Adapt-/", "WebApplication"),
    _app("bcn", "BCN – Bilan de Capacité Numérique", "EducationalApplication", "Web (navigateur)", "Outil en accès libre pour observer comment un jeune de 8 à 18 ans se sert des outils numériques de l’école.", "https://afapf.github.io/BCN-Bilan-Capacite-Numerique/", "WebApplication"),
    _app("pratilio", "Pratilio", "BusinessApplication", "Android, Web", SHORT["pratilio"], "https://pratilio.web.app/"),
    _app("mes-rdv", "Mes RDV", "BusinessApplication", "Android, Web", SHORT["mes-rdv"]),
    _app("babeltech", "BabelTech", "LifestyleApplication", "Android", SHORT["babeltech"], None, "MobileApplication"),
]

page("/creation-applications", "creation-applications.html", "Création de sites internet et d’applications – NumEduc",
     "Création de sites internet, d’applications mobiles et web et d’outils sur mesure à Verdun. Réalisations : NumAdapt, PictoEduc, ExoEduc, Pratilio, BabelTech, Mes RDV.",
     apps_page, active="Applications", body_class="warm pro", ld=[service("Création de sites internet et d’applications",
         "Conception de sites internet, d’applications mobiles et web et d’outils numériques sur mesure pour les structures, les cabinets, les indépendants et les établissements.",
         "/creation-applications", ["Création de sites internet", "Développement d’applications mobiles", "Développement d’applications web"])] + SOFTWARE)

# ================================================================ NUMADAPT
# NumAdapt s'ouvre en plein écran sur https://numadapt.numeduc.fr (l'ancienne page /numadapt y renvoie : voir src/worker.js).

# ================================================================ PICTOEDUC
# PictoEduc s'ouvre en plein écran : /pictoeduc-app (dossier public/pictoeduc-app, copie compilée du dépôt
# numeduc-pictos). L'ancienne adresse /pictoeduc y renvoie (voir src/worker.js).

# ================================================================ CONTACT
contact = f"""<section class="page-hero">
  <div class="container">
    <p class="eyebrow">Écrire à NumEduc</p>
    <h1>Contact</h1>
    <p class="lead">NumEduc – Un projet numérique participatif et solidaire</p>
  </div>
</section>
<section class="section section--flush">
  <div class="container contact-grid">
    <div>
      <h2>Comment ça se passe</h2>
      <ol class="contact-steps">
        <li><strong>Vous décrivez votre besoin</strong> dans le formulaire : accompagnement, formation ou création d’application.</li>
        <li><strong>Je vous recontacte</strong> par e-mail, ou par téléphone au jour et au créneau choisis si vous le souhaitez.</li>
        <li><strong>On convient ensemble</strong> du format, du lieu et de la durée qui vous conviennent.</li>
      </ol>
      <h2>Pour préparer votre demande</h2>
      <ul class="contact-links">
        <li><a href="/accompagnement">L’accompagnement individuel</a> : élèves, parents, seniors.</li>
        <li><a href="/formations">Les formations en groupe</a> : de 2 à 10 participants, sur 2 jours.</li>
        <li><a href="/creation-applications">Les applications</a> : demander un accès ou un projet sur mesure.</li>
      </ul>
    </div>
    <div class="form">
{FORM_HTML}
<script>
(function () {{
  var params = new URLSearchParams(window.location.search);
  var themes = params.getAll("theme");
  var box = document.getElementById("message");
  if (themes.length && box && !box.value) {{
    box.value = "Formation à la carte. Sujets souhaités :\\n- " + themes.join("\\n- ") + "\\n\\nNombre de participants : \\nLieu de l’intervention : \\n";
  }}
  if (themes.length && window.history && window.history.replaceState) {{
    params.delete("theme");
    var q = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (q ? "?" + q : "") + window.location.hash);
  }}
}})();
</script>
    </div>
  </div>
</section>"""

page("/contact", "contact.html", "Contact – NumEduc",
     "Contactez NumEduc, projet numérique participatif et solidaire à Verdun (Meuse) : accompagnement, formation, site ou application.",
     contact, active="Contact", ld=[{"@type": "ContactPage", "@id": BASE + "/contact#page", "url": BASE + "/contact", "name": "Contact – NumEduc", "about": ORG_REF}, ORG],
     extra_head='<link rel="stylesheet" href="/contact-form.css">\n',
     extra_scripts='<script src="/contact-form.js" defer></script>\n')

# ================================================================ MENTIONS LÉGALES
mentions = """<section class="page-hero"><div class="container narrow"><p class="eyebrow">Informations légales</p><h1>Mentions légales</h1></div></section>
<section class="section legal section--flush"><div class="container narrow">
<h2>Éditeur du site</h2>
<p>Le site numeduc.fr est édité par :</p>
<ul>
<li>Éditeur : safe.dev, pour NumEduc</li>
<li>Statut juridique : entrepreneur individuel (EI)</li>
<li>SIRET : 258 697 458 21458</li>
<li>SIREN : 258 697 458</li>
<li>Siège : Verdun (Meuse). L’adresse postale n’est pas publiée sur le site ; elle est communiquée sur demande via le <a href="/contact">formulaire de contact</a>.</li>
<li>Contact : via le <a href="/contact">formulaire de contact</a></li>
</ul>
<h2>Directeur de la publication</h2>
<p>safe.dev.</p>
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
page("/mentions-legales", "mentions-legales.html", "Mentions légales – NumEduc",
     "Mentions légales du site numeduc.fr : éditeur, statut juridique, directeur de la publication, hébergement, propriété intellectuelle.", mentions)

# ================================================================ CONFIDENTIALITÉ
conf = """<section class="page-hero"><div class="container narrow"><p class="eyebrow">Vos données</p><h1>Politique de confidentialité</h1>
<p class="lead">La présente politique décrit le traitement des données personnelles réalisé sur le site numeduc.fr, conformément au règlement général sur la protection des données (RGPD) et à la loi Informatique et Libertés.</p></div></section>
<section class="section legal section--flush"><div class="container narrow">
<h2>Responsable du traitement</h2>
<p>NumEduc (safe.dev), entrepreneur individuel (EI)<br>Contact : via le <a href="/contact">formulaire de contact</a></p>
<h2>Données collectées</h2>
<p>Le site collecte uniquement les données que vous transmettez via le formulaire de contact :</p>
<ul>
<li>objet de la demande (accompagnement / formation, création d’application, ou autre) ;</li>
<li>nom ;</li>
<li>adresse email ;</li>
<li>contenu du message ;</li>
<li>jour et créneau de rappel éventuels (facultatifs) ;</li>
<li>l’indication de votre consentement.</li>
</ul>
<p>Aucun compte utilisateur n’est créé. Le site n’utilise pas de cookies de mesure d’audience ni de publicité.</p>
<h2>Finalités et base légale</h2>
<p>Ces données servent uniquement à :</p>
<ul>
<li>répondre à votre demande ;</li>
<li>vous recontacter, y compris pour un rappel aux horaires indiqués si vous les avez renseignés.</li>
</ul>
<p>La base légale est votre consentement, recueilli par la case à cocher du formulaire. Vous pouvez le retirer à tout moment en écrivant via le formulaire de contact.</p>
<h2>Destinataires</h2>
<p>Les messages sont reçus par NumEduc (safe.dev). Ils transitent par l’hébergeur du site et par le service d’envoi d’email du formulaire, tous deux fournis par Cloudflare, Inc. (États-Unis), qui agit en tant que sous-traitant technique. Les données ne sont pas vendues ni cédées à des tiers à des fins commerciales.</p>
<h2>Durée de conservation</h2>
<p>Les messages sont conservés le temps nécessaire au traitement de la demande, puis <strong>au plus 12 mois</strong>.</p>
<h2>Vos droits</h2>
<p>Vous pouvez demander l’accès, la rectification, l’effacement, la limitation ou la portabilité de vos données, ainsi que vous opposer à leur traitement, dans les conditions prévues par le RGPD. Pour exercer ces droits, écrivez via le formulaire de contact en précisant votre demande.</p>
<p>Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL (Commission nationale de l’informatique et des libertés) : <a href="https://www.cnil.fr/">www.cnil.fr</a>.</p>
<h2>Stockage local (accessibilité)</h2>
<p>Les boutons d’accessibilité (taille du texte et contraste élevé) enregistrent vos choix dans le stockage local de votre navigateur (localStorage). Ces informations restent sur votre appareil, ne sont pas transmises au serveur et ne permettent pas de vous identifier. Vous pouvez les supprimer en effaçant les données du site dans votre navigateur.</p>
<h2>Application Scan Manuscrit (version web)</h2>
<p>Pour lire une page écrite à la main, la photo et la liste « Mes mots » sont transmises de façon chiffrée à Mistral AI (Paris, France), sous-traitant chargé de la reconnaissance de l’écriture. Le site les fait suivre sans les enregistrer : ni la photo ni le texte ne sont conservés par NumEduc. Selon ses conditions, Mistral AI peut garder les données reçues 30 jours au plus pour détecter les abus, puis les supprime. Pour limiter les abus, le site compte les pages lues par jour à partir d’une empreinte non réversible de l’adresse IP, effacée après 2 jours. Le texte obtenu et « Mes mots » restent dans votre navigateur (stockage local), que vous pouvez vider à tout moment.</p>
<h2>Application ExoEduc</h2>
<p>Pour générer un exercice, le niveau, la matière et la notion demandés sont transmis de façon chiffrée à Mistral AI (Paris, France), sous-traitant chargé de la rédaction. Le site les fait suivre sans enregistrer l’exercice. Selon ses conditions, Mistral AI peut garder les données reçues 30 jours au plus pour détecter les abus, puis les supprime. Pour limiter les abus, le site compte les générations par jour à partir d’une empreinte non réversible de l’adresse IP, effacée après 2 jours. N’indiquez pas le nom d’un élève dans la demande.</p>
<h2>Sécurité</h2>
<p>Des mesures raisonnables sont prises pour limiter l’accès aux messages reçus. Un champ anti-spam (honeypot) est présent dans le formulaire afin de réduire les envois automatiques.</p>
</div></section>"""
page("/confidentialite", "confidentialite.html", "Politique de confidentialité – NumEduc",
     "Politique de confidentialité de numeduc.fr : données collectées par le formulaire de contact, finalités, conservation 12 mois, vos droits.", conf)

# ================================================================ 404
nf = """<section class="notfound"><div class="container narrow">
<p class="eyebrow">Erreur 404</p>
<h1>Cette page est introuvable</h1>
<p class="lead">Le lien est peut-être ancien, ou l’adresse contient une faute de frappe.</p>
<div class="btn-row btn-row--center"><a class="btn" href="/">Retour à l’accueil</a><a class="btn btn--ghost" href="/accompagnement">Accompagnement</a><a class="btn btn--ghost" href="/contact">Contact</a></div>
</div></section>"""
page("/404", "404.html", "Page introuvable – NumEduc", "Cette page n’existe pas ou plus sur numeduc.fr.", nf, noindex=True)

# ================================================================ RÉFÉRENCES
REF_GROUPS = [
    ("cadre", "Scolarité et école inclusive", "Les textes officiels et les dispositifs pour adapter la scolarité d’un élève.", [
        ("https://www.education.gouv.fr/bo/2025/Hebdo33/MENE2520651C", "Bulletin officiel : déploiement des pôles d’appui à la scolarité",
         "Circulaire du 1er septembre 2025 qui organise les pôles d’appui à la scolarité (PAS), interlocuteurs des familles et des équipes pour adapter la scolarité d’un élève."),
        ("https://www.enfant-different.org/scolarite/les-poles-dappui-a-la-scolarite-pas/", "Enfant différent : les pôles d’appui à la scolarité",
         "Ce qu’est un PAS, qui le compose, comment le solliciter et combien de temps il intervient, expliqué simplement pour les parents."),
    ]),
    ("dys", "Troubles DYS", "Comprendre les troubles DYS et les aménagements auxquels un élève a droit.", [
        ("https://www.monparcourshandicap.gouv.fr/actualite/troubles-dys-quels-amenagements-pour-la-scolarite", "Mon parcours handicap : troubles DYS, quels aménagements pour la scolarité ?",
         "Le site public présente les troubles DYS et les aides possibles à l’école : PAP, PPS, matériel pédagogique adapté, AESH."),
        ("https://blog.lexidys.com/2025/04/02/amenagements-scolaires-dys-loi/", "Lexidys : aménagements scolaires pour les DYS, que dit la loi ?",
         "Les textes qui encadrent les aménagements, les plans d’accompagnement (PAP, PPS) et les aménagements d’examens."),
        ("https://www.ffdys.com/", "Fédération Française des DYS (FFDys)",
         "Fédération d’associations : informations sur les troubles DYS, la scolarité, les examens et l’emploi."),
    ]),
    ("outils", "Les outils numériques de l’école", "Les plateformes que les élèves, les parents et les enseignants utilisent au quotidien, et que j’aide à prendre en main.", [
        ("https://pix.fr/", "Pix",
         "Le service public pour évaluer, développer et certifier ses compétences numériques, du collège à l’âge adulte."),
        ("https://www.monbureaunumerique.fr/", "Mon Bureau Numérique",
         "L’espace numérique de travail (ENT) des collèges et lycées du Grand Est : cours, devoirs, messagerie et ressources."),
        ("https://swie.index-education.com/fr/logiciel-gestion-vie-scolaire.php", "Pronote",
         "Le logiciel de vie scolaire utilisé par les établissements : notes, devoirs, absences et échanges entre l’école et les familles."),
        ("https://eduscol.education.gouv.fr/5520/evaluer-developper-et-certifier-les-competences-numeriques", "Éduscol : compétences numériques",
         "Le cadre officiel pour évaluer, développer et certifier les compétences numériques des élèves."),
    ]),
    ("inspirations", "Mes inspirations pédagogiques", "La relation de confiance, le jeu et la protection de la vie privée nourrissent ma démarche.", [
        ("https://www.promeneursdunet.fr/", "Promeneurs du Net", "Écoute et présence éducative en ligne auprès des jeunes."),
        ("https://www.education.gouv.fr/l-odyssee-du-numerique-450604", "L’Odyssée du numérique", "Un jeu pour dialoguer en famille sur les usages du numérique."),
        ("https://www.cnil.fr/fr/education", "CNIL", "Données personnelles et vie privée : ressources pour éduquer au numérique."),
    ]),
]

def references_page():
    nav = "".join(f'<li><a href="#{k}">{t}</a></li>' for k, t, _, _ in REF_GROUPS)
    out = f"""<section class="page-hero">
  <div class="container">
    <p class="eyebrow">Références</p>
    <h1>Mes inspirations pédagogiques et autres liens</h1>
    <p class="lead">Des textes officiels, des ressources sur les troubles DYS et l’école inclusive, les outils numériques de l’école et les démarches qui inspirent mon travail.</p>
    <nav aria-label="Catégories de la page"><ul class="ref-nav">{nav}</ul></nav>
  </div>
</section>
"""
    for i, (key, title, intro, links) in enumerate(REF_GROUPS):
        cards = "".join(f'<li class="ref-card"><a href="{u}" target="_blank" rel="noopener">{t}<span class="visually-hidden"> (nouvel onglet)</span></a><p>{d}</p><span class="ref-host" aria-hidden="true">{u.split("/")[2].replace("www.", "")}</span></li>' for u, t, d in links)
        alt = " section--alt" if i % 2 else ""
        out += f"""<section class="section{alt}" id="{key}" aria-labelledby="ref-{key}-titre">
  <div class="container">
    <div class="section-head"><h2 id="ref-{key}-titre">{title}</h2><p>{intro}</p></div>
    <ul class="ref-grid">{cards}</ul>
  </div>
</section>
"""
    out += """<section class="section"><div class="container"><p class="note">Ces sites sont cités à titre d’information. Cette rubrique ne constitue pas une affiliation, un agrément ou un partenariat officiel.</p></div></section>"""
    return out

page("/references", "references.html", "Références : inspirations pédagogiques et liens utiles – NumEduc",
     "Textes officiels, école inclusive, troubles DYS, outils numériques de l’école (Pix, Mon Bureau Numérique, Pronote) et inspirations pédagogiques de NumEduc.",
     references_page(), active="Références")

# ================================================================ TARIFS (page masquée à la demande d’Arnaud, 9 déc. 2026)
if False:
  tarifs_page = """<section class="page-hero">
    <div class="container">
      <p class="eyebrow">Tarifs</p>
      <h1>Des tarifs clairs, pour avancer ensemble</h1>
      <p class="lead">L’accompagnement est individuel ; les formations réunissent de 2 à 10 participants, sur 2 jours.</p>
      <div class="btn-row"><a class="btn btn--ghost" href="#tarifs">Accompagnement</a><a class="btn btn--ghost" href="#tarifs-formations">Formations</a></div>
    </div>
  </section>
  """ + tarifs_acc() + "\n" + tarifs_form().replace('class="section"', 'class="section section--alt"', 1) + "\n" + cta_band(
      "<p>Une question sur un tarif ou un devis pour votre structure ? Écrivez-moi.</p>")

  page("/tarifs", "tarifs.html", "Tarifs – NumEduc",
       "Tarifs NumEduc : accompagnement individuel à l’heure ou au forfait de 10 heures, formations en groupe de 2 à 10 participants sur 2 jours.",
       tarifs_page, active="Tarifs", ld=True)

# ================================================================ robots, sitemap
ROBOTS = """# numeduc.fr : tout le site est ouvert aux moteurs de recherche et aux assistants IA.
User-agent: *
Allow: /
Disallow: /api/

User-agent: Googlebot
User-agent: Bingbot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Meta-WebIndexer
User-agent: Applebot
User-agent: DuckDuckBot
User-agent: Qwantbot
Allow: /
Disallow: /api/

Sitemap: {BASE}/sitemap.xml
"""
(OUT / "robots.txt").write_text(ROBOTS.replace("{BASE}", BASE), encoding="utf-8")
LASTMOD = "2026-12-17"  # date de la dernière mise à jour du contenu
urls = [
    ("/", LASTMOD),
    ("/accompagnement", LASTMOD),
    ("/formations", LASTMOD),
    ("/references", LASTMOD),
    ("/creation-applications", LASTMOD),
    ("/pictoeduc-app", LASTMOD),
    ("/scan-manuscrit-app", LASTMOD),
    ("/exoeduc-app", LASTMOD),
    ("/contact", LASTMOD),
    ("/mentions-legales", LASTMOD),
    ("/confidentialite", LASTMOD),
]
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
    f"  <url><loc>{BASE}{u}</loc><lastmod>{d}</lastmod></url>\n" for u, d in urls) + "</urlset>\n"
(OUT / "sitemap.xml").write_text(sm, encoding="utf-8")
LLMS = """# NumEduc

> NumEduc : projet numérique participatif et solidaire à Verdun (Meuse, Grand Est). Accompagnement individuel et formations au numérique (élèves dont troubles DYS et PAP, enseignants, parents, seniors, EHPAD, sécurité numérique, intelligence artificielle), et création de sites internet et d’applications. Contact uniquement via le formulaire du site.

## Pages principales

- [Accueil]({BASE}/) : présentation du projet NumEduc et de ses trois volets.
- [Accompagnement]({BASE}/accompagnement) : accompagnement individuel au numérique à Verdun et en Meuse (élèves, parents, seniors).
- [Formations]({BASE}/formations) : formations en groupe de 2 à 10 participants sur 2 jours (enseignants, EHPAD, IA, sécurité en ligne, à la carte).
- [Création de sites et d’applications]({BASE}/creation-applications) : réalisations (NumAdapt, PictoEduc, ExoEduc, Pratilio, BabelTech, Mes RDV, Scan Manuscrit) et création sur mesure.
- [NumAdapt]({NUMADAPT_URL_PUBLIC}) : adapter un cours ou un exercice pour un élève à PAP.
- [PictoEduc]({BASE}/pictoeduc-app) : créer des pictogrammes sur mesure, prêts à imprimer en 5, 7, 10 ou 15 cm.
- [ExoEduc]({BASE}/exoeduc-app/) : générer un exercice scolaire adapté aux élèves DYS, du CP à la 3e, à imprimer en A4 ou à enregistrer en Word.
- [Scan Manuscrit]({BASE}/scan-manuscrit-app) : transformer une page écrite à la main en texte numérique.
- [Références]({BASE}/references) : textes officiels, troubles DYS, outils numériques de l’école.
- [Contact]({BASE}/contact) : formulaire de contact.

## Informations légales

- [Mentions légales]({BASE}/mentions-legales)
- [Confidentialité]({BASE}/confidentialite)
"""
(OUT / "llms.txt").write_text(
    LLMS.replace("{BASE}", BASE).replace("{NUMADAPT_URL_PUBLIC}", NUMADAPT_URL_PUBLIC),
    encoding="utf-8")
print("ok")
