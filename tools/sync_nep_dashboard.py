"""Copie le tableau de bord de Network_Expansion_Planning_EDF dans Network_Expansion_EDF/,
servi par GitHub Pages sur https://aindreasi.tech/Network_Expansion_EDF/.

    python tools/sync_nep_dashboard.py                 # source par défaut : ../X_3A/RO_EDF/nep_main
    python tools/sync_nep_dashboard.py <depot>         # autre copie du dépôt (racine, avec dashboard/ et paper/)

Le tableau de bord local = fichiers statiques (dashboard/) + serveur Python (server.py) pour la
section 4, qui relance les méthodes avec Gurobi. GitHub Pages ne sert que des fichiers : la version
en ligne garde les sections 1 à 3 et les annexes, avec trois retouches :
  1. data.js : le rapport pointe sur article.pdf, copié à côté (au lieu de ../paper/article.pdf) ;
  2. index.html : window.NEP_SITE signale la version en ligne, et un commentaire note le commit source ;
  3. lab.js : pas d'appel à api/ping ; la section 4 explique comment lancer le calcul en local.
Chaque retouche doit s'appliquer exactement une fois : si le tableau de bord a changé, le script
s'arrête sans rien écrire.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
DEST = SITE / 'Network_Expansion_EDF'
REPO_URL = 'https://github.com/Blackbull11/Network_Expansion_Planning_EDF'
SCRIPTS = ['data.js', 'content.js', 'traces/index.js', 'app.js', 'demo.js', 'lab.js']

LAB_NOTE = (
    "    if (window.NEP_SITE) holder.append(el('p', {class: 'note', style: 'margin:0 0 18px'},\n"
    "      el('b', {}, 'Version en ligne. '), 'Le calcul en direct demande Python et Gurobi : il tourne sur votre machine. Cloner le ',\n"
    "      el('a', {href: window.NEP_SITE.repo, target: '_blank', rel: 'noopener'}, 'dépôt GitHub'), ', puis lancer ',\n"
    "      el('code', {}, 'dashboard.bat'), ' (Windows) ou ', el('code', {}, 'dashboard.sh'), '. Les sections 1 à 3 et les annexes fonctionnent ici sans lui.'));\n"
    "    else if (!LS.online) holder.append("
)

PATCHES = {
    'data.js': [('"file":"../paper/article.pdf"', '"file":"article.pdf"')],
    'lab.js': [
        ("if (FILE_MODE) throw new Error('file');", "if (FILE_MODE || window.NEP_SITE) throw new Error('static');"),
        (": 'arrêté')));", ": (window.NEP_SITE ? 'en local seulement' : 'arrêté'))));"),
        ("    if (!LS.online) holder.append(", LAB_NOTE),
    ],
}


def patch(text, name, pairs):
    for old, new in pairs:
        n = text.count(old)
        if n != 1:
            sys.exit(f'{name} : « {old[:60]} » trouvé {n} fois au lieu d\'une. Le tableau de bord a changé : adapter PATCHES.')
        text = text.replace(old, new)
    return text


def main():
    repo = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else SITE.parent / 'X_3A' / 'RO_EDF' / 'nep_main'
    dash, pdf = repo / 'dashboard', repo / 'paper' / 'article.pdf'
    for p in (dash / 'index.html', pdf):
        if not p.exists():
            sys.exit(f'introuvable : {p}')

    try:
        commit = subprocess.run(['git', '-C', str(repo), 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
        dirty = subprocess.run(['git', '-C', str(repo), 'status', '--porcelain', '--', 'dashboard', 'paper/article.pdf'],
                               capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        commit, dirty = 'inconnu', ''
    if dirty:
        print('attention : modifications non commitées dans dashboard/ ou paper/article.pdf, elles seront publiées telles quelles')

    html = (dash / 'index.html').read_text(encoding='utf-8')
    found = [re.sub(r'\?.*$', '', s) for s in re.findall(r'<script src="([^"]+)"', html)]
    if found != SCRIPTS:
        sys.exit(f'index.html charge {found}, attendu {SCRIPTS} : adapter SCRIPTS.')
    flag = f'<script>window.NEP_SITE = {{repo: \'{REPO_URL}\'}};</script>\n'
    html = patch(html, 'index.html', [('<script src="data.js', flag + '<script src="data.js'),
                                      ('<!doctype html>\n', f'<!doctype html>\n<!-- Network_Expansion_Planning_EDF@{commit}, copié par tools/sync_nep_dashboard.py -->\n')])

    files = {'index.html': html}
    for name in SCRIPTS:
        if name == 'traces/index.js':
            continue
        text = (dash / name).read_text(encoding='utf-8')
        files[name] = patch(text, name, PATCHES.get(name, []))

    # Tout est prêt : on remplace le dossier en entier (les traces retirées de la source disparaissent aussi).
    if DEST.exists():
        shutil.rmtree(DEST)
    shutil.copytree(dash / 'traces', DEST / 'traces')
    for name, text in files.items():
        (DEST / name).write_text(text, encoding='utf-8', newline='\n')
    shutil.copy2(pdf, DEST / 'article.pdf')

    size = sum(f.stat().st_size for f in DEST.rglob('*') if f.is_file())
    print(f'{DEST.relative_to(SITE)}/ : {sum(1 for f in DEST.rglob("*") if f.is_file())} fichiers, {size / 1e6:.1f} Mo, source {commit}')


if __name__ == '__main__':
    main()
