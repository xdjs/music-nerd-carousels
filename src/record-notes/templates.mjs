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
  .feature .visual0,.support:not(.bleed) .visual0 { top:145px; left:0; right:0; height:708px; }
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
  <body><main class="slide ${s.layout}${s.imageTreatment === "full-bleed" ? " bleed" : ""}${s.images.length ? "" : " empty"}${s.bleedFade === "strong" ? " strong" : ""}">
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
  .mast { padding-bottom:12px; }
  .mast p { margin:.2rem 0 0; }
  @media (max-width: 560px) {
    body { padding:0 0 22px; }
    main { width:100%; }
    .frame { width:100%; }
    .rail { border-radius:0; }
    .mast { padding:10px 16px 11px; }
    .mast h1 { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
    nav,main > p,details { margin-inline:16px; }
  }
  .video-card { position:relative; flex:0 0 100%; min-width:0; scroll-snap-align:start; scroll-snap-stop:always; overflow:hidden; }
  .video-card img { display:block; }
  .video-action { position:absolute; inset:0; display:grid; place-items:start center; padding-top:44%; pointer-events:none; }
  .video-toggle { pointer-events:auto; display:flex; gap:8px; align-items:center; min-height:50px; padding-inline:20px; background:#ff75d8; color:#171617; border-radius:999px; box-shadow:0 3px 20px #0008; font-weight:800; }
  .video-player { position:absolute; inset:0; background:#171617f5; display:flex; flex-direction:column; justify-content:center; }
  .video-player[hidden] { display:none; }
  .native-cell { position:relative; flex:0 0 100%; min-width:0; height:100%; overflow:hidden; scroll-snap-align:start; scroll-snap-stop:always; background:#171617; }
  .native-cell video { display:block; width:100%; height:100%; object-fit:cover; }
  .native-mute { position:absolute; bottom:12px; right:12px; border-radius:999px; background:#171617e8; font-size:13px; }
  .native-mute:focus-visible { outline:2px solid #ff75d8; }
  .video-slot video { display:block; width:100%; max-height:100%; aspect-ratio:4/5; object-fit:contain; }
  .video-player:has(video) .video-slot { min-height:0; flex:1; }
  .video-context { position:absolute; inset:auto 12px 70px; margin:0; padding:8px 12px; background:#171617e0; border-radius:8px; pointer-events:none; }
  .video-action a { text-decoration:none; }
  .video-slot iframe { display:block; width:100%; aspect-ratio:16/9; border:0; }
  .video-links { display:flex; padding:12px; align-items:center; justify-content:space-between; gap:10px; }
  .video-links a { padding:8px; }
</style>
<body><main><header class="mast"><div class="kicker">MUSIC NERD / RECORD NOTES</div><h1>${esc(deck.title)}</h1>
<p class="status">Review proof${deck.pending.length ? " · media permissions pending" : ""}</p></header>
<div class="frame"><div class="rail" tabindex="0" aria-label="Carousel slides">
${names.map((name,i)=>{
 const slide=deck.slides[i], v=slide.previewVideo;
 const poster=`<img src="${esc(name)}" alt="${esc(slide.alt)}" draggable="false">`;
 if(!v)return poster;
 if(v.kind==="local")return `<section class="native-cell" aria-label="${esc(v.title)}"><video src="${esc(v.outputName)}" poster="${esc(name)}" playsinline muted loop preload="metadata" aria-label="${esc(slide.alt)}"></video><button type="button" class="native-mute" aria-label="Unmute video">Unmute</button></section>`;
 if(v.kind==="link")return `<section class="video-card" aria-label="${esc(v.title)}">${poster}<div class="video-action"><a class="video-toggle" href="${esc(v.watchUrl)}" target="_blank" rel="noopener">Watch source video</a></div></section>`;
 const url=v.kind==="local" ? v.outputName : "https://www.youtube-nocookie.com/embed/"+v.youtubeId+"?"+(v.start ? "start="+v.start+"&" : "")+"autoplay=1&playsinline=1";
 return `<section class="video-card" aria-label="${esc(v.title)}">${poster}
 <div class="video-action"><button class="video-toggle" type="button" aria-expanded="false" aria-controls="video-${i}" data-video-kind="${v.kind}" data-video-url="${esc(url)}" data-video-title="${esc(v.title)}">▶ Play video</button></div>
 <div class="video-player" id="video-${i}" hidden><div class="video-slot"></div>${v.overlay ? '<p class="video-context">'+esc(v.overlay)+'</p>' : ''}<div class="video-links"><button class="video-close" type="button">Back to slide</button><a href="${esc(v.watchUrl ?? v.source)}" target="_blank" rel="noopener">${v.kind==="youtube" ? "Watch on YouTube" : "Video source"}</a></div></div></section>`;
}).join("\n")}
</div><output aria-live="polite" id="count"></output></div>
<nav aria-label="Slide navigation"><button id="prev" type="button">Previous</button><button id="next" type="button">Next</button></nav>
<p class="support">${support}</p><details><summary>Draft caption</summary><pre>${esc(deck.caption)}</pre></details>
</main><script>
 const rail=document.querySelector('.rail'),prev=document.querySelector('#prev'),next=document.querySelector('#next'),count=document.querySelector('#count'),n=rail.children.length;
 const nativeCells=[...rail.querySelectorAll('.native-cell')];
 let storyMuted=true;
 for(const card of nativeCells)card.querySelector('button').onclick=()=>{
   const video=card.querySelector('video');storyMuted=!video.muted;video.muted=storyMuted;
   card.querySelector('button').textContent=storyMuted?'Unmute':'Mute';
   card.querySelector('button').setAttribute('aria-label',storyMuted?'Unmute video':'Mute video');
   video.play().catch(()=>{});
 };
 function syncNative(i) {
   for(const card of nativeCells){
     const active=rail.children[i]===card,video=card.querySelector('video'),button=card.querySelector('button');
     card.inert=!active;
     if(active){video.muted=storyMuted;button.textContent=storyMuted?'Unmute':'Mute';button.setAttribute('aria-label',storyMuted?'Unmute video':'Mute video');if(video.paused)video.play().catch(()=>{});}
     else{video.pause();if(video.currentTime>0)video.currentTime=0;}
   }
 }
 const cards=[...rail.querySelectorAll('.video-card')];
 function closeVideo(card,focus=false){
   const toggle=card.querySelector('.video-toggle'), panel=card.querySelector('.video-player');
   if(!panel||panel.hidden)return;
   panel.querySelector('.video-slot').replaceChildren(); panel.hidden=true; toggle.setAttribute('aria-expanded','false');
   if(focus)toggle.focus({preventScroll:true});
 }
 for(const card of cards){
   const toggle=card.querySelector('button.video-toggle'), panel=card.querySelector('.video-player');
   if(!toggle)continue;
   const close=panel.querySelector('.video-close');
   close.onclick=()=>closeVideo(card,true);
   panel.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();closeVideo(card,true);}};
   toggle.onclick=()=>{
     if(!panel.hidden)return;
     const local=toggle.dataset.videoKind==='local', player=document.createElement(local?'video':'iframe');
     player.src=toggle.dataset.videoUrl;
     if(local){player.controls=true;player.playsInline=true;player.setAttribute('aria-label',toggle.dataset.videoTitle);}
     else{player.title=toggle.dataset.videoTitle;player.referrerPolicy='strict-origin-when-cross-origin';player.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';player.allowFullscreen=true;}
     panel.querySelector('.video-slot').append(player);panel.hidden=false;toggle.setAttribute('aria-expanded','true');close.focus({preventScroll:true});
     if(local)player.play().catch(()=>{});
   };
 }
 function at(){return Math.max(0,Math.min(n-1,Math.round(rail.scrollLeft/(rail.clientWidth||1))))}
 function reflect(){let i=at();count.textContent=(i+1)+' / '+n;prev.disabled=i===0;next.disabled=i===n-1;syncNative(i);cards.forEach(card=>{const active=rail.children[i]===card;card.inert=!active;if(!active)closeVideo(card);});}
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
    "Sources and rights.txt": `${d.title} · ${d.artist}\n${d.pending.length ? "PRIVATE REVIEW ONLY: media permissions pending. Do not publish.\n" : "Rights status is supplied by the editor, not independently certified. Review credits before publication.\n"}
Support: ${d.support.label}\n${d.support.url}\nAvailability checked: ${d.support.checkedOn}\n${d.slides.map((s,i)=>`\nSlide ${i+1}: ${s.headline.join(" ")}\n` +
      s.sources.map(c=>`Source: ${c.title} · ${c.url}`).join("\n") +
      (s.previewVideo ? `\nReview-only video: ${s.previewVideo.title} · ${s.previewVideo.credit} · ${s.previewVideo.watchUrl ?? s.previewVideo.source}\n${s.previewVideo.kind === 'local' ? 'Video/audio rights: '+s.previewVideo.rights+' · '+s.previewVideo.rightsNote : 'Embedding or linking is not permission to repost video or audio.'}\n` : "") +
      s.images.map(im=>`\nImage credit: ${im.credit} · ${im.rights}\nRights note: ${im.rightsNote}${im.source ? `\nImage source: ${im.source}` : ""}`).join("")).join("\n")}\n`,
  };
}
