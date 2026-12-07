# Record Notes examples

| Input | What it demonstrates |
| --- | --- |
| [Synthetic fixture](sample.json) | A minimal three-card rendering and QA example. |
| [Pico](pico/deck.json) | Five cards tracing Isla from a church tape duplicator to a cumbia-dub record. |
| [SCENES](scenes/deck.json) | Seven cards following Sound of Fractures from a personal field recording to a gallery and postcard book. |

The two editorial examples retain the story, caption, sources and support ending, but **do not reproduce the finished decks**. Their illustrations are intentionally labeled original placeholders. No artist photos, release art, listener submissions, or product photography are bundled. Public source links are for reference, not permission. Obtain clearance and confirm credits before bringing the original imagery into a publishable deck. Recheck support URLs before posting.

From the repository root, after `npm ci` and setting up Chrome or Playwright Chromium as described in [the renderer guide](../../docs/record-notes.md):

```sh
npm run render:record-notes -- examples/record-notes/pico/deck.json
npm run render:record-notes -- examples/record-notes/scenes/deck.json
```

Open each generated folder's `index.html` in Chrome to swipe through the cards. Generated PNGs, captions and credits are local output, not part of the tracked examples.
