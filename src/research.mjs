// Gather everything public about one artist into research/<slug>/research.json.
//
//   node src/research.mjs "Pete Rango"
//
// Sources, all public and unauthenticated:
//   - Music Nerd search  -> artist record (ids, links, profile image)
//   - Music Nerd /artist/<id>/llms.txt -> compiled knowledge document, if any
//   - Music Nerd chat    -> a cited timeline answered from the artist's saved sources
//   - Deezer             -> artist photo and release catalog with cover art
import { mkdir, writeFile } from "node:fs/promises";

const MN_WEB = "https://musicnerd.net";
const MN_API = "https://api.musicnerd.net";

const TIMELINE_QUESTION =
  "Tell this artist's story in chronological order: early life, first music, key releases with years, " +
  "notable collaborators and credits, press, side projects and day jobs, and what they are doing now. " +
  "Include specific dates, names and places. Say when a date is unknown.";

const name = process.argv[2];
if (!name) {
  console.error('usage: node src/research.mjs "Artist Name"');
  process.exit(1);
}
const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function json(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function findArtist() {
  const { results } = await json(`${MN_API}/api/searchArtists`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: name }),
  });
  const hit = results.find((r) => !r.isExternalOnly && r.name?.toLowerCase() === name.toLowerCase());
  if (!hit) throw new Error(`No Music Nerd profile named "${name}"`);
  return hit;
}

async function knowledgeDoc(id) {
  const res = await fetch(`${MN_WEB}/artist/${id}/llms.txt`);
  return res.ok ? res.text() : null;
}

/** The chat endpoint streams an AI SDK UI message stream; keep the text and the sources. */
async function askTimeline(id) {
  const res = await fetch(`${MN_API}/api/artist/${id}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: [{ id: "1", role: "user", parts: [{ type: "text", text: TIMELINE_QUESTION }] }],
    }),
  });
  if (!res.ok) throw new Error(`chat ${res.status}`);
  const raw = await res.text();
  let text = "";
  const sources = [];
  for (const line of raw.split("\n")) {
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (payload === "[DONE]") continue;
    let event;
    try {
      event = JSON.parse(payload);
    } catch {
      continue;
    }
    if (event.type === "text-delta") text += event.delta ?? "";
    if (event.type === "source-url") sources.push({ n: Number(event.sourceId), url: event.url, title: event.title });
  }
  return { question: TIMELINE_QUESTION, answer: text, sources };
}

async function deezer(deezerId) {
  if (!deezerId) return null;
  const artist = await json(`https://api.deezer.com/artist/${deezerId}`);
  const albums = await json(`https://api.deezer.com/artist/${deezerId}/albums?limit=100`);
  return {
    picture: artist.picture_xl,
    fans: artist.nb_fan,
    releases: albums.data
      .map((a) => ({ title: a.title, date: a.release_date, type: a.record_type, cover: a.cover_xl, link: a.link }))
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
}

const artist = await findArtist();
console.log(`found ${artist.name} ${artist.id}`);
const [doc, timeline, catalog] = await Promise.all([
  knowledgeDoc(artist.id),
  askTimeline(artist.id),
  deezer(artist.deezer),
]);

const out = {
  fetchedAt: new Date().toISOString(),
  artist,
  profileUrl: `${MN_WEB}/artist/${artist.id}`,
  knowledgeDoc: doc,
  timeline,
  deezer: catalog,
};
await mkdir(`research/${slug}`, { recursive: true });
await writeFile(`research/${slug}/research.json`, JSON.stringify(out, null, 2));
console.log(
  `research/${slug}/research.json: knowledge doc ${doc ? "yes" : "none"}, ` +
    `${timeline.sources.length} cited sources, ${catalog?.releases.length ?? 0} releases`,
);
