# Music Nerd Carousels

An experiment: Instagram carousels about artists, told by Music Nerd as the record-store worker who knows what you need to hear. Each one ends with a call to support the artist.

Separate from the planned story-generation work in the Music Nerd API.

## Run

```sh
npm install
npx playwright install chrome   # if needed
npm run research -- "Pete Rango"            # research/<slug>/research.json
npm run render -- carousels/pete-rango.json # out/<slug>/ slides + swipeable index.html
```

## Where the data comes from

- Music Nerd API (`api.musicnerd.net`): `searchArtists` for the artist record, and `/api/artist/<id>/chat` for a cited timeline.
- Music Nerd artist page: stored Instagram images (scraped from the page; no API endpoint returns them yet).
- Deezer public API: release covers and dates.
- Slide copy in `carousels/*.json` is written by hand for now.

Collaborator photos under `research/*/catalog/` are not committed.

## Two formats

- **Artist Profile:** The original artist overview experiment (research + render commands above). Its templates and brand treatment are unchanged.
- **Record Notes:** A focused editorial story with its own artwork and handoff, not a career timeline. Run `npm run render:record-notes -- examples/record-notes/sample.json` after `npm ci` (Google Chrome or Playwright Chromium required). Try the [Pico and SCENES examples](examples/record-notes/README.md) with replacement artwork. See [Record Notes inputs and review workflow](docs/record-notes.md) and the [editorial skill](.agents/skills/music-nerd-carousel/SKILL.md).

Draft images with outstanding permissions belong outside the Git checkout, and the output folder is ignored. Neither mode publishes to Instagram or hosts a review automatically.
