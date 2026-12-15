# Andrea Signoretti — Portfolio

A single-page personal portfolio on a sea-navigation theme, centered on the move into
**computational neuroscience**: how natural systems learn, and what artificial ones can take
from them. Vanilla HTML + CSS + JS, no build step, no frameworks, no libraries — deployable
as static files.

**Live:** https://aindreasi.tech/ (GitHub Pages, custom domain; `blackbull11.github.io` redirects here)

## Structure

```
index.html      all markup + inline SVGs
styles.css      tokens, layout, project figures, responsive, a11y
main.js         intro (once per session), nav voyage boat + active link
hero-net.js     hero: a live spiking network (leaky integrate-and-fire neurons with
                depressing synapses); the cursor fires the neurons it passes over
brain.js        Purpose figure: a live spiking network (nonlinear Hawkes process with
                short-term synaptic depression) on a nautical chart of the brain
favicon.svg     the boat mark
cv.pdf          the current CV (replace it, keeping the filename)
assets/         images, PDF reports, og-image.png  (see assets/README.md)
Network_Expansion_EDF/  generated copy of the EDF project dashboard (do not edit by hand)
tools/          sync_nep_dashboard.py, which regenerates Network_Expansion_EDF/;
                og-card.html, the source of assets/og-image.png
```

## EDF dashboard

https://aindreasi.tech/Network_Expansion_EDF/ serves the static part of the dashboard of
[Network_Expansion_Planning_EDF](https://github.com/Blackbull11/Network_Expansion_Planning_EDF)
(sections 1 to 3 and the annexes, plus the paper PDF). Live computation (section 4) needs the
local Python server and Gurobi, so the page tells visitors to clone the repo instead.
After a change to the dashboard, regenerate the folder and commit it:

```bash
python tools/sync_nep_dashboard.py            # source: ../X_3A/RO_EDF/nep_main
```

## Run locally

Any static server works. For example:

```bash
python -m http.server 8000
# then open http://localhost:8000
```

## Deploy on GitHub Pages (free)

1. Push this folder to a repo (e.g. `Blackbull11/portfolio`, or `Blackbull11.github.io`
   to serve it at the root domain).
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   branch **`main`**, folder **`/ (root)`**. Save.
3. Wait ~1 minute. The site publishes at
   `https://blackbull11.github.io/<repo>/` (or `https://blackbull11.github.io/` for the
   `Blackbull11.github.io` repo).

## Custom domain

The `CNAME` file holds `aindreasi.tech`. DNS at OVH (zone `aindreasi.tech`):

| Type | Name | Target |
|---|---|---|
| A | (apex) | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| AAAA | (apex) | 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153 |
| CNAME | www | blackbull11.github.io. |

Leave `graind` (A → the VPS) untouched. Then **Settings → Pages → Enforce HTTPS**.

Built to hit Lighthouse ≥ 95 across the board. All content is real — no lorem ipsum,
no fabricated links.
