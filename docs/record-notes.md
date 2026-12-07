# Record Notes

Record Notes is a focused Music Nerd Instagram story, not a second name for Artist Profile. Choose an actual scene, recording detail, release turn or contribution that matters. Artist Profile retains its original research command, renderer, example and branding; its research JSON can be a starting reference, not an automatic story, release fact check or image license.

## Render a draft

```sh
npm ci
# If Google Chrome is not installed:
npx playwright install chromium
npm run render:record-notes -- examples/record-notes/sample.json
npm run test:record-notes
```

To render a real draft, create a private directory outside the repo containing one JSON file and copies of assets below it. Paths are relative to that JSON file. Use no absolute paths or symlinks out of the directory. Start from the example, replace all fictional data, and run:

```sh
npm run render:record-notes -- "/path/to/deck.json" --out "/path/to/new-review-folder"
```

If `--out` is omitted the output is `out/record-notes/<slug>/`. Choose a new folder for each revision. The renderer will not overwrite a previous cut. It produces numbered 1080×1350 PNGs, `sheet.png`, a mobile swipe viewer (`index.html`), caption and tags TXT, alt text TXT and a separate sources/rights TXT. A private preview can be hosted from the PNGs and `index.html` after checking that the destination is private. The local HTML is not a hosted or shareable URL; provide a verified private swipe link for review, not a contact-sheet-only handoff. Preserve the link across iterations at the hosting layer. The repo has no hosting credentials, public upload, scheduling or posting step.

## JSON v1

| Field | Contract |
|---|---|
| `format`, `schemaVersion` | `"record-notes"`, `1`. |
| `slug`, `title`, `artist` | Kebab-case stable identifier, review title, artist name. |
| `caption`, `tags` | Pasteable string, and an array of verified Instagram handles including `@`. Use handles in the caption where relevant. Keep the tag list and any disclosure distinct from image rights notes. |
| `support` | `{label, url, checkedOn, placement, display?}`. Use a real artist/organizer HTTPS destination and record the date someone verified availability. `display` overrides the URL shown on the final card if a readable, recognizable destination is needed. `placement` records the intended tappable bio/Story link; a raster slide URL cannot be tapped. The renderer does not check inventory or insert links into Instagram. |
| `slides` | 2–20 cards, in intended order. `{layout, kicker, headline, body, alt, sources, images?}`. A headline is a string or 1–3 intentional lines. Each card needs an alt description and at least one `{title,url}` source. The last card alone uses `support`. A bleed card can set `"bleedFade":"strong"` to keep lettering in source artwork from competing with story copy. |
| `images` | Objects `{file, credit, rights, rightsNote, source?, focal?, zoom?}`. `focal` is a pair of x/y percentages and defaults to `[50,50]`. `zoom` accepts 1–2.5, default 1. `file` supports JPG, PNG, WebP, AVIF and SVG. Use relative paths to real artwork; a wholly original illustration may be used when a real asset is not cleared. |

| Layout | Usage |
|---|---|
| `bleed` | One edge-to-edge portrait or piece of cover art under a gradient; bottom text. |
| `feature` | One wide documentary photograph or piece of artwork, with its own text area. |
| `artifact` | One square inset for a gallery contribution, sleeve or artifact whose integrity matters. |
| `diptych` | A full-width main image and one smaller original document/screenshot detail. |
| `type` | A text-led beat, e.g. when there is no asset that meets the rights bar. |
| `support` | Final action and visible destination, optionally with an artifact/photo. |

The text size and fixed pink outline are shared; the renderer rejects overflow instead of shrinking text to force a card to fit. Title typography uses native system bold, meaning San Francisco on an Apple desktop where the browser resolves to it; non-Apple hosts use their own system font. No Apple fonts are bundled. Numbering belongs in the viewer, not the PNG. No layout knob changes Artist Profile.

## Rights and handoff

An image status is `owned`, `licensed`, `public-domain` or `pending`. Record attribution, source and the specific permission or provenance in the deck. Credit alone does not grant reuse. An unresolved draft renders for **private review only**, with that status marked inside the preview and source memo. `--publish-pack` rejects any unresolved image; it neither certifies the editor’s rights claims nor posts anything. Don’t commit raw submissions, uncleared private imagery or restricted source notes to a public repo. The example is synthetic and is not a post or a purchase recommendation.
