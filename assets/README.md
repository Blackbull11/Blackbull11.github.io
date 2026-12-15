# Assets — drop your images here

The site works immediately with styled placeholders, but it looks its best once you
add these three files. **Use these exact filenames** (all lowercase) so no code changes
are needed.

| File | What it is | Where it appears | Recommended |
|------|------------|------------------|-------------|
| `portrait.jpg` | Your professional headshot (the suit photo) | Hero, "chart-pinned" frame | Portrait crop ~4:5, ≥ 600×750px, < 300 KB |
| `sticker.png` | The cut-out sticker of your face (sunglasses shot) | The captain on the boat of the link-preview card (og-card) | Square, **transparent background** if possible, ~200×200px |
| `brain-wire.webp` | Wireframe brain (Vecteezy, credited in the footer), cropped to the brain | Hero, the copy wraps around it | Transparent background; a larger source would be sharper on retina screens |
| `brain-wires-mask.webp` | The same brain's bright wires only, as alpha | Mask for the light sweep over it | Rebuild it whenever `brain-wire.webp` changes |
| `polytechnique.svg` | École Polytechnique logo | The "École Polytechnique · X24" badge in the hero | SVG or PNG; small square mark works best |

### Project media

Each card in **Projects** has a 16:9 frame (`<div class="media">`) above its text. Three
frames hold inline SVG charts drawn in `index.html` and animated on hover by `styles.css`
(spiking network, NeuroQA, EDF networks); the others hold an image from this folder:

| File | Card |
|------|------|
| `masynreas.png` | Multi-Agent Synergistic Reasoning |
| `scholarmates.webp` | ScholarMates |
| `ssv2-pipeline.webp` | What Happens Next? (SSv2): four frames into the pipeline, 1600×900 |
| `agricredit.webp` | AgriCredit |
| `osix.webp` | Secure Intelligence Platform |
| `neuroqa-mri.png` | the scan inside the NeuroQA chart |

To fill a frame, put an image inside it with its size and alt text:

```html
<div class="media"><img src="assets/new-project.webp" width="1600" height="900" loading="lazy" alt="…"></div>
```

The frame crops to cover, so add `class="pin-left"` to the image to keep its left edge
(logo, nav) in view. On hover the image zooms in slightly.

### Notes
- **`sticker.png` – transparency matters.** The image sits on the hero boat's sail as
  it is. A transparent PNG (just your face, no black rectangle) looks cleanest.
  You can cut it out for free at remove.bg or in any photo editor.
- If a file is missing, you'll see a tasteful navy/ocean placeholder instead of a broken
  image — nothing will look broken while you gather the assets.
- `og-image.png` (1200×630) is the link preview on LinkedIn and other sites, referenced by
  the `og:image` meta tag in `index.html`. It is a capture of the top of the page: redo it
  when the hero changes.

### How to add them
Copy the three files into this `assets/` folder, then:

```bash
git add assets
git commit -m "Add portrait, face sticker, and Polytechnique logo"
git push
```

GitHub Pages will redeploy automatically within a minute.
