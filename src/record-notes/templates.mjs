export const W = 1080, H = 1350;
export const esc = (value) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const styles = `
  :root { color-scheme:dark; font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif; }
  * { box-sizing:border-box; margin:0; }
  body { background:#171617; color:#faf3e8; }
  .slide { width:1080px; height:1350px; position:relative; overflow:hidden; background:#171617; }
  .brand { position:absolute; top:65px; left:68px; right:68px; height:51px; display:flex; align-items:flex-start; gap:18px; z-index:1; }
  .brand img { width:84px; height:51px; object-fit:contain; }
  .brand span { padding-top:7px; font-size:22px; letter-spacing:.06em; font-weight:750; text-transform:uppercase; }
  figure { position:absolute; overflow:hidden; }
  figure img { width:100%; height:100%; display:block; object-fit:cover; }
  .bleed .visual0 { inset:0; }
  .bleed::before { content:""; position:absolute; inset:0; background:linear-gradient(180deg,#171617a8,transparent 26%,transparent 39%,#171617f5 84%,#171617 100%); z-index:1; }
  .bleed.strong::before { background:linear-gradient(180deg,#171617a8,transparent 26%,transparent 34%,#171617 73%,#171617 100%); }
  .feature .visual0,.support .visual0 { top:145px; left:0; right:0; height:708px; }
  .artifact .visual0 { width:790px; height:790px; top:133px; left:145px; }
  .diptych .visual0 { top:145px; left:0; right:0; height:572px; }
  .diptych .visual1 { top:730px; left:68px; width:850px; height:193px; }
  .diptych .visual1 img { object-fit:contain; object-position:left center!important; }
  .copy { position:absolute; left:68px; right:68px; bottom:62px; z-index:1; }
  h1 { font-weight:700; font-size:92px; line-height:1.01; letter-spacing:-.043em; text-wrap:balance; }
  p { font-size:39px; line-height:1.24; margin-top:28px; letter-spacing:-.015em; }
  .artifact h1,.diptych h1 { font-size:81px; }
  .support h1,.feature h1 { font-size:87px; }
  .support .destination { display:block; margin-top:28px; color:#ff75d8; font-size:30px; overflow-wrap:anywhere; line-height:1.2; }
  .type .copy,.support.empty .copy { bottom:auto; top:500px; }
`;
const visual = (im, j) => `<figure class="visual${j}"><img alt="" src="${esc(im.data)}" style="object-position:${im.focal[0]}% ${im.focal[1]}%;transform-origin:${im.focal[0]}% ${im.focal[1]}%;transform:scale(${im.zoom})"></figure>`;
export function artwork(s, d, logo) {
  const destination = d.support.display ?? new URL(d.support.url).host + new URL(d.support.url).pathname;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>${styles}</style>
  <body><main class="slide ${s.layout}${s.images.length ? "" : " empty"}${s.bleedFade === "strong" ? " strong" : ""}">
  ${s.images.map(visual).join("")}
  <div class="brand"><img alt="" src="${logo}"><span>${esc(s.kicker)}</span></div>
  <div class="copy"><h1>${s.headline.map(esc).join("<br>")}</h1><p>${esc(s.body)}</p>
  ${s.layout === "support" ? `<span class="destination">${esc(destination)}</span>` : ""}</div>
  </main></body></html>`;
}
export async function checkArtwork(page, i) {
  const error = await page.evaluate(async () => {
    await document.fonts.ready;
    const images = [...document.images];
    await Promise.allSettled(images.map((img) => img.decode()));
    if (images.some((img) => !img.naturalWidth)) return "an image could not be decoded";
    const copy = document.querySelector(".copy").getBoundingClientRect();
    const kind = document.querySelector(".slide");
    const bottom = kind.classList.contains("bleed") ? 795 : Math.max(...[...document.querySelectorAll("figure")].map((f) => f.getBoundingClientRect().bottom), 123);
    if (copy.top < bottom + 16 || copy.bottom > 1290) return "text overlaps image / unsafe edge; shorten copy or split the beat";
    const width = [...document.querySelectorAll("h1,p,.destination,.brand span")];
    if (width.some((n) => n.scrollWidth > n.clientWidth + 2 || n.getBoundingClientRect().right > 1012)) return "text is too wide; shorten or wrap the copy";
    return null;
  });
  if (error) throw new Error(`Slide ${i}: ${error}`);
}

export function review(deck, names) {
  const support = `<a href="${esc(deck.support.url)}" rel="noreferrer">${esc(deck.support.label)}</a>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(deck.title)} · Record Notes</title>
<style>
  :root { color-scheme:dark; font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif; }
  body { margin:0; padding:22px 14px; color:#faf3e8; background:#171617; }
  main { width:min(100%, 520px); margin:auto; }
  h1 { margin:5px 0 14px; font-size:clamp(22px,6vw,32px); line-height:1.05; }
  .kicker,a { color:#ff75d8; } .kicker { font-weight:750; font-size:13px; letter-spacing:.09em; }
  .status { font-size:14px; color:#ddd; }
  .frame { position:relative; }
  .rail { display:flex; overflow:auto; scroll-snap-type:x mandatory; aspect-ratio:4/5; scrollbar-width:none; border-radius:10px; }
  .rail img { flex:0 0 100%; min-width:0; width:100%; height:100%; object-fit:contain; scroll-snap-align:start; scroll-snap-stop:always; }
  output { position:absolute; top:10px; right:10px; padding:5px 10px; border-radius:20px; background:#121012db; pointer-events:none; font-size:13px; }
  nav { display:flex; justify-content:space-between; align-items:center; margin:10px 0; gap:8px; }
  button { color:#faf3e8; background:#332c33; border:0; min-height:44px; min-width:44px; border-radius:8px; padding:0 12px; font:inherit; cursor:pointer; }
  button:disabled { opacity:.4; cursor:default; }
  details { margin:14px 0; } summary { cursor:pointer; } pre { white-space:pre-wrap; font:inherit; }
  .support { min-height:24px; }
</style>
<body><main><div class="kicker">MUSIC NERD / RECORD NOTES</div><h1>${esc(deck.title)}</h1>
<p class="status">Review proof${deck.pending.length ? " · image permissions pending" : ""}</p>
<div class="frame"><div class="rail" tabindex="0" aria-label="Carousel slides">
${names.map((name, i) => `<img src="${esc(name)}" alt="${esc(deck.slides[i].alt)}" draggable="false">`).join("\n")}
</div><output aria-live="polite" id="count"></output></div>
<nav aria-label="Slide navigation"><button id="prev" type="button">Previous</button><button id="next" type="button">Next</button></nav>
<p class="support">${support}</p><details><summary>Draft caption</summary><pre>${esc(deck.caption)}</pre><p>${support}</p></details>
</main><script>
 const rail=document.querySelector('.rail'),prev=document.querySelector('#prev'),next=document.querySelector('#next'),count=document.querySelector('#count'),n=rail.children.length;
 function at(){return Math.max(0,Math.min(n-1,Math.round(rail.scrollLeft/(rail.clientWidth||1))))}
 function reflect(){let i=at();count.textContent=(i+1)+' / '+n;prev.disabled=i===0;next.disabled=i===n-1;}
 function go(i, smooth=true){rail.scrollTo({left:Math.min(n-1,Math.max(0,i))*rail.clientWidth,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});if(!smooth)reflect()}
 prev.onclick=()=>go(at()-1);next.onclick=()=>go(at()+1);rail.onscroll=reflect;
 rail.onkeydown=(e)=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(at()+(e.key==='ArrowRight'?1:-1))}};
 let x=null;rail.onpointerdown=(e)=>{if(e.pointerType==='mouse')x=e.clientX};rail.onpointerup=(e)=>{if(x===null)return;let dx=e.clientX-x;x=null;if(Math.abs(dx)>40)go(at()+(dx<0?1:-1))};rail.onpointerleave=()=>{x=null};
 const initial=Number(new URL(location.href).searchParams.get('slide'));go(Number.isInteger(initial)&&initial>0?initial-1:0,false);
</script></body></html>`;
}

export function bundleText(d) {
  return {
    "Caption and tags.txt": `CAPTION\n\n${d.caption}\n\nTAGS\n${d.tags.join("\n") || "(none supplied)"}\n\nSUPPORT LINK\n${d.support.label}: ${d.support.url}\nPlacement: ${d.support.placement}\n`,
    "Alt text.txt": d.slides.map((s,i) => `${i+1}. ${s.alt}`).join("\n\n") + "\n",
    "Sources and rights.txt": `${d.title} · ${d.artist}\n${d.pending.length ? "PRIVATE REVIEW ONLY: image permissions pending. Do not publish.\n" : "Rights status is supplied by the editor, not independently certified. Review credits before publication.\n"}
Support: ${d.support.label}\n${d.support.url}\nAvailability checked: ${d.support.checkedOn}\n${d.slides.map((s,i)=>`\nSlide ${i+1}: ${s.headline.join(" ")}\n` +
      s.sources.map(c=>`Source: ${c.title} · ${c.url}`).join("\n") +
      s.images.map(im=>`\nImage credit: ${im.credit} · ${im.rights}\nRights note: ${im.rightsNote}${im.source ? `\nImage source: ${im.source}` : ""}`).join("")).join("\n")}\n`,
  };
}
