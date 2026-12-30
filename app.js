"use strict";
/* PosterForge — risograph poster studio. Everything renders on one canvas,
   so the PNG you download is exactly the proof you see. No uploads. */

const INKS = [
  { id:"coral-teal", name:"Coral / Deep Teal", paper:"#ffe9d6", a:"#ff4d2e", b:"#073b3a" },
  { id:"gold-ink",   name:"Gold / Ink Black",  paper:"#fff3d6", a:"#ffb703", b:"#141414" },
  { id:"pink-navy",  name:"Fluoro Pink / Navy",paper:"#ffe3ef", a:"#ff2e88", b:"#14264c" },
  { id:"leaf-clay",  name:"Leaf / Clay",       paper:"#eef3dc", a:"#2e7d4f", b:"#9e3b1e" },
  { id:"sky-rust",   name:"Sky / Rust",        paper:"#e2f0f2", a:"#1d7a8c", b:"#c1440e" },
  { id:"plum-lime",  name:"Plum / Lime",       paper:"#f3e8f7", a:"#5b2a86", b:"#7a9a01" },
];
const LAYOUTS = [
  { id:"stack", name:"Stack" }, { id:"split", name:"Split band" },
  { id:"corner", name:"Corner shout" }, { id:"ticket", name:"Ticket stub" },
];
const SHAPES = [
  { id:"sun", name:"Sun disc" }, { id:"arch", name:"Arch" },
  { id:"stripes", name:"Stripes" }, { id:"burst", name:"Star burst" }, { id:"none", name:"No shape" },
];
const SIZES = [
  { id:"post", name:"Post 4:5", w:1080, h:1350 },
  { id:"square", name:"Square 1:1", w:1080, h:1080 },
  { id:"story", name:"Story 9:16", w:1080, h:1920 },
];
const TEMPLATES = [
  { id:"milestone", name:"🏁 Milestone", kicker:"98 / 100 · FINALE DAY", headline:"ALMOST\nTHERE", sub:"Ninety-eight live projects. Two to go. Century waits at exactly one hundred.", footL:"30 DEC 2026", footR:"ROAD TO 100", ink:"coral-teal", layout:"stack", shape:"sun" },
  { id:"gig", name:"🎸 Gig night", kicker:"LIVE TONIGHT · ONE NIGHT ONLY", headline:"MAKE\nSOME NOISE", sub:"Three bands, one small room, zero quiet corners. Bring your loudest friend.", footL:"DOORS 7 PM", footR:"TICKETS AT DOOR", ink:"pink-navy", layout:"corner", shape:"burst" },
  { id:"sale", name:"🏷️ Big sale", kicker:"THIS WEEKEND ONLY", headline:"HALF PRICE\nEVERYTHING", sub:"Every shelf, every rail, every last piece. When it is gone, it is gone.", footL:"SAT–SUN", footR:"IN STORE + ONLINE", ink:"gold-ink", layout:"split", shape:"stripes" },
  { id:"workshop", name:"🛠️ Workshop", kicker:"HANDS-ON · BEGINNERS WELCOME", headline:"BUILD IT\nYOURSELF", sub:"A two-hour session where you leave with the thing you made, not just notes about it.", footL:"12 SEATS ONLY", footR:"MATERIALS INCLUDED", ink:"leaf-clay", layout:"ticket", shape:"arch" },
  { id:"match", name:"🏏 Match day", kicker:"SUNDAY · 7 PM IST", headline:"DERBY\nDAY", sub:"Neighbours, rivals, ninety minutes of noise. Wear your colours, bring your voice.", footL:"GATES 5 PM", footR:"FAMILY STAND OPEN", ink:"sky-rust", layout:"stack", shape:"stripes" },
  { id:"quote", name:"✒️ Quote", kicker:"NOTE TO SELF", headline:"SHIP IT\nUGLY,\nTHEN FIX IT", sub:"A finished thing in the world beats a perfect thing in a folder, every single time.", footL:"— THE STUDIO WALL", footR:"EST. TODAY", ink:"plum-lime", layout:"corner", shape:"arch" },
];

const DEFAULTS = { template:"milestone", kicker:"", headline:"", sub:"", footL:"", footR:"",
  ink:"coral-teal", layout:"stack", shape:"sun", size:"post",
  headlineSize:100, dots:55, grain:35, shift:5, frame:true, tilt:false };

let state = loadInitial();
let shelf = loadShelf();

const $ = (id) => document.getElementById(id);
const canvas = $("poster"), ctx = canvas.getContext("2d");

function loadInitial(){
  try{
    if (location.hash.startsWith("#d=")){
      const raw = decodeURIComponent(escape(atob(location.hash.slice(3).replace(/-/g,"+").replace(/_/g,"/"))));
      return Object.assign({}, DEFAULTS, JSON.parse(raw));
    }
    const saved = JSON.parse(localStorage.getItem("posterforge-state") || "null");
    if (saved) return Object.assign({}, DEFAULTS, saved);
  }catch(e){/* fresh start */}
  const t = TEMPLATES[0];
  return Object.assign({}, DEFAULTS, { kicker:t.kicker, headline:t.headline, sub:t.sub,
    footL:t.footL, footR:t.footR, ink:t.ink, layout:t.layout, shape:t.shape });
}
function loadShelf(){
  try{ return JSON.parse(localStorage.getItem("posterforge-shelf") || "[]"); }catch(e){ return []; }
}
function persist(){
  try{ localStorage.setItem("posterforge-state", JSON.stringify(state)); }catch(e){}
}
function ink(){ return INKS.find(i=>i.id===state.ink) || INKS[0]; }
function sizeDef(){ return SIZES.find(s=>s.id===state.size) || SIZES[0]; }

/* ---------- text helpers ---------- */
function wrapLines(c, text, maxWidth){
  const out = [];
  String(text||"").split("\n").forEach(part=>{
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (!words.length){ out.push(""); return; }
    let line = words[0];
    for (let i=1;i<words.length;i++){
      const test = line + " " + words[i];
      if (c.measureText(test).width <= maxWidth) line = test;
      else { out.push(line); line = words[i]; }
    }
    out.push(line);
  });
  return out;
}
function fitHeadline(c, text, maxWidth, maxHeight, basePx){
  let px = basePx;
  while (px > 40){
    c.font = px + "px 'Bebas Neue', 'Arial Narrow', sans-serif";
    const lines = wrapLines(c, text.toUpperCase(), maxWidth);
    const widest = Math.max(...lines.map(l=>c.measureText(l).width), 0);
    if (widest <= maxWidth && lines.length * px * 0.94 <= maxHeight) return { px, lines };
    px -= 6;
  }
  c.font = "40px 'Bebas Neue', sans-serif";
  return { px:40, lines: wrapLines(c, text.toUpperCase(), maxWidth) };
}
function luminance(hex){
  const n = parseInt(hex.slice(1),16);
  const ch = [(n>>16)&255,(n>>8)&255,n&255].map(v=>{ v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4); });
  return 0.2126*ch[0]+0.7152*ch[1]+0.0722*ch[2];
}
function contrast(a,b){
  const l1=luminance(a), l2=luminance(b);
  return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
}
/* deterministic pseudo-random so grain is stable between renders */
function seeded(seed){ let s = seed>>>0 || 1; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; }

/* ---------- drawing ---------- */
function drawShape(c, W, H, pal){
  const s = state.shape, sh = state.shift;
  c.save();
  if (s==="sun"){
    const cx=W*0.74, cy=H*0.30, r=Math.min(W,H)*0.34;
    c.fillStyle=pal.a; c.beginPath(); c.arc(cx+sh,cy+sh,r,0,7); c.fill();
    c.globalAlpha=.28; c.fillStyle=pal.b; c.beginPath(); c.arc(cx-sh,cy-sh,r,0,7); c.fill(); c.globalAlpha=1;
    halftone(c, cx-r, cy-r, r*2, r*2, pal.paper, state.dots, (x,y)=>Math.hypot(x-cx,y-cy)<r);
  } else if (s==="arch"){
    const w=W*0.62, x=(W-w)/2, top=H*0.10, bottom=H*0.78;
    c.fillStyle=pal.a; archPath(c,x+sh,top+sh,w,bottom-top); c.fill();
    c.globalAlpha=.25; c.fillStyle=pal.b; archPath(c,x-sh,top-sh,w,bottom-top); c.fill(); c.globalAlpha=1;
    halftone(c, x, top, w, bottom-top, pal.paper, state.dots, (px,py)=>px>x&&px<x+w&&py>top&&py<bottom);
  } else if (s==="stripes"){
    c.save(); c.translate(W/2,H/2); c.rotate(-0.32);
    for (let i=-8;i<9;i++){
      c.fillStyle = i%2? pal.a : pal.b; c.globalAlpha = i%2? .9 : .16;
      c.fillRect(-W, i*H*0.075 + (i%2? sh:0), W*2, H*0.038);
    }
    c.restore(); c.globalAlpha=1;
  } else if (s==="burst"){
    const cx=W*0.5, cy=H*0.34, R=Math.min(W,H)*0.42;
    c.fillStyle=pal.a; burstPath(c,cx+sh,cy+sh,R,R*0.62,18); c.fill();
    c.globalAlpha=.25; c.fillStyle=pal.b; burstPath(c,cx-sh,cy-sh,R,R*0.62,18); c.fill(); c.globalAlpha=1;
    halftone(c, cx-R, cy-R, R*2, R*2, pal.paper, state.dots, (x,y)=>Math.hypot(x-cx,y-cy)<R*0.8);
  }
  c.restore();
}
function archPath(c,x,y,w,h){
  c.beginPath(); c.moveTo(x,y+h); c.lineTo(x,y+w/2);
  c.arc(x+w/2,y+w/2,w/2,Math.PI,0); c.lineTo(x+w,y+h); c.closePath();
}
function burstPath(c,cx,cy,R,r,points){
  c.beginPath();
  for (let i=0;i<points*2;i++){
    const ang=(i/(points*2))*Math.PI*2 - Math.PI/2, rad=i%2? r:R;
    const x=cx+Math.cos(ang)*rad, y=cy+Math.sin(ang)*rad;
    i? c.lineTo(x,y) : c.moveTo(x,y);
  }
  c.closePath();
}
function halftone(c,x,y,w,h,colour,intensity,inside){
  if (intensity<=0) return;
  const gap = 34 - intensity*0.2;           /* 34px sparse → 14px dense */
  const maxR = 2 + intensity*0.055;
  c.save(); c.fillStyle=colour; c.globalAlpha=.5;
  for (let gy=y+gap/2; gy<y+h; gy+=gap){
    for (let gx=x+gap/2; gx<x+w; gx+=gap){
      if (inside && !inside(gx,gy)) continue;
      const wave = 0.5 + 0.5*Math.sin((gx+gy)/90);
      c.beginPath(); c.arc(gx,gy,Math.max(.6,maxR*wave),0,7); c.fill();
    }
  }
  c.restore();
}
function grain(c,W,H,amount){
  if (amount<=0) return;
  const rnd = seeded(98), n = Math.round(amount*46);
  c.save();
  for (let i=0;i<n;i++){
    c.globalAlpha = .05 + rnd()*.16;
    c.fillStyle = rnd()>.5 ? "#000" : "#fff";
    c.fillRect(rnd()*W, rnd()*H, 1+rnd()*2.4, 1+rnd()*2.4);
  }
  c.restore();
}
function drawFrame(c,W,H,pal){
  if (!state.frame) return;
  c.save(); c.strokeStyle=pal.b; c.lineWidth=5;
  c.strokeRect(34,34,W-68,H-68);
  c.lineWidth=2.5;
  [[34,34],[W-34,34],[34,H-34],[W-34,H-34]].forEach(([x,y])=>{
    c.beginPath(); c.arc(x,y,15,0,7); c.stroke();
    c.beginPath(); c.moveTo(x-24,y); c.lineTo(x+24,y); c.moveTo(x,y-24); c.lineTo(x,y+24); c.stroke();
  });
  c.restore();
}
function drawTextBlock(c,W,H,pal,align,x,yHead,maxW){
  const base = Math.min(W,H)*0.30*(state.headlineSize/100);
  const fit = fitHeadline(c, state.headline||"YOUR HEADLINE", maxW, H*0.46, base);
  c.save(); c.textAlign = align; c.textBaseline="alphabetic";
  /* misregistered ghost layer */
  c.font = fit.px+"px 'Bebas Neue','Arial Narrow',sans-serif";
  c.fillStyle = pal.a;
  fit.lines.forEach((line,i)=> c.fillText(line, x+state.shift*1.6, yHead + i*fit.px*0.94 + state.shift*1.6));
  c.fillStyle = pal.b;
  fit.lines.forEach((line,i)=> c.fillText(line, x, yHead + i*fit.px*0.94));
  const afterHead = yHead + (fit.lines.length-1)*fit.px*0.94;
  c.font = "500 "+Math.round(W*0.031)+"px 'Space Grotesk',sans-serif";
  const subLines = wrapLines(c, state.sub||"", maxW*0.92).slice(0,4);
  subLines.forEach((line,i)=> c.fillText(line, x, afterHead + W*0.055 + i*W*0.042));
  c.restore();
  return { px:fit.px, lines:fit.lines.length };
}
function drawKicker(c,W,pal,align,x,y){
  c.save(); c.textAlign=align;
  c.font="700 "+Math.round(W*0.026)+"px 'Space Mono',monospace";
  const text=(state.kicker||"").toUpperCase();
  const tw=c.measureText(text).width, pad=W*0.02;
  const bx = align==="left"? x-pad : align==="right"? x-tw-pad : x-tw/2-pad;
  c.fillStyle=pal.b; c.fillRect(bx,y-W*0.038,tw+pad*2,W*0.056);
  c.fillStyle=pal.paper; c.fillText(text,x,y);
  c.restore();
}
function drawFooter(c,W,H,pal){
  const y=H-W*0.075;
  c.save(); c.strokeStyle=pal.b; c.lineWidth=4;
  c.beginPath(); c.moveTo(W*0.08,y-W*0.045); c.lineTo(W*0.92,y-W*0.045); c.stroke();
  c.font="700 "+Math.round(W*0.027)+"px 'Space Mono',monospace"; c.fillStyle=pal.b;
  c.textAlign="left";  c.fillText((state.footL||"").toUpperCase(), W*0.08, y);
  c.textAlign="right"; c.fillText((state.footR||"").toUpperCase(), W*0.92, y);
  c.restore();
}

function render(){
  const { w:W, h:H } = sizeDef(), pal = ink();
  canvas.width=W; canvas.height=H;
  ctx.fillStyle=pal.paper; ctx.fillRect(0,0,W,H);
  /* faint paper dots everywhere */
  halftone(ctx,0,0,W,H,pal.b,Math.round(state.dots*0.35),null);

  let fitInfo;
  if (state.layout==="split"){
    ctx.fillStyle=pal.a; ctx.fillRect(0,H*0.52,W,H*0.48);
    drawShape(ctx,W,H,pal);
    drawKicker(ctx,W,pal,"left",W*0.09,H*0.13);
    fitInfo = drawTextBlock(ctx,W,H,pal,"left",W*0.09,H*0.13+W*0.16,W*0.84);
    /* sub sits on the colour band: repaint sub in paper for contrast */
    ctx.save(); ctx.fillStyle=pal.paper; ctx.textAlign="left";
    ctx.font="700 "+Math.round(W*0.032)+"px 'Space Grotesk',sans-serif";
    wrapLines(ctx,state.sub||"",W*0.8).slice(0,3)
      .forEach((l,i)=>ctx.fillText(l,W*0.09,H*0.63+i*W*0.045));
    ctx.restore();
  } else if (state.layout==="corner"){
    drawShape(ctx,W,H,pal);
    drawKicker(ctx,W,pal,"right",W*0.91,H*0.12);
    fitInfo = drawTextBlock(ctx,W,H,pal,"left",W*0.09,H*0.52,W*0.86);
  } else if (state.layout==="ticket"){
    drawShape(ctx,W,H,pal);
    /* perforated stub */
    ctx.save(); ctx.strokeStyle=pal.b; ctx.lineWidth=4; ctx.setLineDash([16,14]);
    ctx.beginPath(); ctx.moveTo(W*0.08,H*0.80); ctx.lineTo(W*0.92,H*0.80); ctx.stroke(); ctx.restore();
    drawKicker(ctx,W,pal,"center",W/2,H*0.13);
    fitInfo = drawTextBlock(ctx,W,H,pal,"center",W/2,H*0.13+W*0.17,W*0.84);
  } else { /* stack */
    drawShape(ctx,W,H,pal);
    drawKicker(ctx,W,pal,"left",W*0.09,H*0.12);
    fitInfo = drawTextBlock(ctx,W,H,pal,"left",W*0.09,H*0.12+W*0.17,W*0.84);
  }
  drawFooter(ctx,W,H,pal);
  grain(ctx,W,H,state.grain);
  drawFrame(ctx,W,H,pal);
  canvas.classList.toggle("tilted", !!state.tilt);

  const ratio = contrast(pal.b,pal.paper);
  $("contrastNote").textContent =
    "Ink on paper contrast " + ratio.toFixed(2) + ":1 — " +
    (ratio>=7? "AAA, readable from across the street." :
     ratio>=4.5? "AA, comfortable reading distance." : "bold and poster-y; keep the headline huge.");
  $("stageMeta").textContent = sizeDef().name + " · " + W + "×" + H + " px PNG · " +
    pal.name + " · headline set at " + Math.round(fitInfo.px) + "px / " + fitInfo.lines + " line" + (fitInfo.lines>1?"s":"");
  $("fitHint").textContent = fitInfo.px < Math.min(W,H)*0.30*(state.headlineSize/100)*0.62
    ? "Headline auto-shrunk to fit — shorten it or drop the size slider for a louder poster." : "";
  persist();
}

/* ---------- controls ---------- */
function chipRow(elId, items, get, set){
  const el=$(elId); el.innerHTML="";
  items.forEach(item=>{
    const b=document.createElement("button");
    b.type="button"; b.className="chip"; b.textContent=item.name;
    b.setAttribute("aria-pressed", String(get()===item.id));
    b.addEventListener("click",()=>{ set(item); syncControls(); render(); });
    el.appendChild(b);
  });
}
function syncControls(){
  $("inKicker").value=state.kicker; $("inHeadline").value=state.headline;
  $("inSub").value=state.sub; $("inFootL").value=state.footL; $("inFootR").value=state.footR;
  $("rgSize").value=state.headlineSize; $("rgDots").value=state.dots;
  $("rgGrain").value=state.grain; $("rgShift").value=state.shift;
  $("tgFrame").checked=!!state.frame; $("tgTilt").checked=!!state.tilt;
  $("outSize").textContent=state.headlineSize+"%";
  $("outDots").textContent=state.dots+"%";
  $("outGrain").textContent=state.grain+"%";
  $("outShift").textContent=state.shift+"px";
  chipRow("templateRow",TEMPLATES,()=>state.template,t=>{
    state.template=t.id; state.kicker=t.kicker; state.headline=t.headline; state.sub=t.sub;
    state.footL=t.footL; state.footR=t.footR; state.ink=t.ink; state.layout=t.layout; state.shape=t.shape;
    toast("Template loaded: "+t.name.replace(/^\S+\s/,"")+" — now make it yours.");
  });
  chipRow("layoutRow",LAYOUTS,()=>state.layout,l=>state.layout=l.id);
  chipRow("shapeRow",SHAPES,()=>state.shape,s=>state.shape=s.id);
  chipRow("sizeRow",SIZES,()=>state.size,s=>state.size=s.id);
  const row=$("inkRow"); row.innerHTML="";
  INKS.forEach(p=>{
    const b=document.createElement("button");
    b.type="button"; b.className="swatch"; b.title=p.name; b.setAttribute("aria-label",p.name);
    b.setAttribute("aria-pressed",String(state.ink===p.id));
    b.innerHTML="<i style='background:"+p.a+"'></i><em style='background:"+p.b+"'></em>";
    b.addEventListener("click",()=>{ state.ink=p.id; syncControls(); render(); });
    row.appendChild(b);
  });
}
function toast(msg){ $("toast").textContent=msg; }

[["inKicker","kicker"],["inHeadline","headline"],["inSub","sub"],["inFootL","footL"],["inFootR","footR"]]
.forEach(([id,key])=> $(id).addEventListener("input",e=>{ state[key]=e.target.value; state.template="custom"; render(); }));
[["rgSize","headlineSize","outSize","%"],["rgDots","dots","outDots","%"],
 ["rgGrain","grain","outGrain","%"],["rgShift","shift","outShift","px"]]
.forEach(([id,key,out,suffix])=> $(id).addEventListener("input",e=>{
  state[key]=Number(e.target.value); $(out).textContent=state[key]+suffix; render();
}));
$("tgFrame").addEventListener("change",e=>{ state.frame=e.target.checked; render(); });
$("tgTilt").addEventListener("change",e=>{ state.tilt=e.target.checked; render(); });

function surprise(){
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const t=pick(TEMPLATES);
  state.template=t.id; state.kicker=t.kicker; state.headline=t.headline; state.sub=t.sub;
  state.footL=t.footL; state.footR=t.footR;
  state.ink=pick(INKS).id; state.layout=pick(LAYOUTS).id; state.shape=pick(SHAPES).id;
  state.dots=25+Math.round(Math.random()*70); state.grain=10+Math.round(Math.random()*55);
  state.shift=Math.round(Math.random()*12); state.headlineSize=88+Math.round(Math.random()*42);
  syncControls(); render();
  toast("Surprise press run complete — fresh ink, fresh layout. Tweak or roll again.");
}
$("surpriseTop").addEventListener("click",()=>{ surprise(); document.getElementById("studio").scrollIntoView({behavior:"smooth"}); });

$("btnDownload").addEventListener("click",()=>{
  const a=document.createElement("a");
  const slug=(state.headline||"poster").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"poster";
  a.download="posterforge-"+slug+"-"+state.size+".png";
  a.href=canvas.toDataURL("image/png");
  a.click();
  toast("PNG pressed and downloaded — "+sizeDef().w+"×"+sizeDef().h+", ready to post or print.");
});
$("btnSave").addEventListener("click",()=>{
  const thumb=document.createElement("canvas");
  const scale=320/canvas.width; thumb.width=320; thumb.height=Math.round(canvas.height*scale);
  thumb.getContext("2d").drawImage(canvas,0,0,thumb.width,thumb.height);
  shelf.unshift({ state:Object.assign({},state), thumb:thumb.toDataURL("image/jpeg",0.72),
    title:(state.headline||"Untitled").split("\n")[0], when:new Date().toLocaleDateString("en-IN",{day:"numeric",month:"short"}) });
  shelf=shelf.slice(0,18);
  try{ localStorage.setItem("posterforge-shelf",JSON.stringify(shelf)); }
  catch(e){ shelf.pop(); toast("Shelf is full in this browser — delete a poster first."); return; }
  renderShelf(); toast("Saved to the press shelf ("+shelf.length+" poster"+(shelf.length>1?"s":"")+" waiting).");
});
$("btnShare").addEventListener("click",async()=>{
  const encoded=btoa(unescape(encodeURIComponent(JSON.stringify(state))))
    .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const url=location.origin+location.pathname+"#d="+encoded;
  try{ await navigator.clipboard.writeText(url); toast("Share link copied — it reopens this exact poster."); }
  catch(e){ history.replaceState(null,"","#d="+encoded); toast("Link is in the address bar — copy it from there."); }
});
$("btnCaption").addEventListener("click",async()=>{
  const caption=(state.kicker? state.kicker+"\n":"")+
    (state.headline||"").replace(/\n/g," ")+"\n"+(state.sub||"")+
    "\n"+[state.footL,state.footR].filter(Boolean).join(" · ")+
    "\nMade with PosterForge — project #98 on the road to 100.";
  try{ await navigator.clipboard.writeText(caption); toast("Caption copied — paste it under your poster."); }
  catch(e){ toast("Clipboard blocked here — your caption: "+caption.split("\n")[1]); }
});

function renderShelf(){
  const grid=$("shelfGrid"); grid.innerHTML="";
  $("shelfEmpty").style.display = shelf.length? "none":"block";
  shelf.forEach((item,idx)=>{
    const b=document.createElement("button");
    b.type="button"; b.className="shelf-item";
    b.innerHTML="<img alt=''><b></b><small></small>";
    b.querySelector("img").src=item.thumb;
    b.querySelector("b").textContent=item.title;
    b.querySelector("small").textContent="Saved "+item.when+" · tap to load · ✕ in corner deletes";
    b.addEventListener("click",e=>{
      if (e.offsetX > b.clientWidth-34 && e.offsetY < 34){
        shelf.splice(idx,1);
        try{ localStorage.setItem("posterforge-shelf",JSON.stringify(shelf)); }catch(err){}
        renderShelf(); toast("Poster recycled off the shelf."); return;
      }
      state=Object.assign({},DEFAULTS,item.state);
      syncControls(); render(); toast("Loaded “"+item.title+"” back onto the press.");
    });
    grid.appendChild(b);
  });
}

/* boot — wait for Bebas so canvas type matches the proof */
syncControls(); renderShelf();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(render); else render();
render();
