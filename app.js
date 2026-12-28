(function(){
"use strict";

/* ---------- vocabulary ---------- */
const STATUSES=[
  {k:"watching",label:"Watching"},
  {k:"completed",label:"Completed"},
  {k:"unfinished",label:"Unfinished"},
  {k:"on_hold",label:"On hold"},
  {k:"dropped",label:"Dropped"},
  {k:"plan",label:"Plan to watch"}];
const ST_LABEL=Object.fromEntries(STATUSES.map(s=>[s.k,s.label]));
const KINDS=[
  {k:"anime",label:"Anime"},
  {k:"donghua",label:"Donghua (dongman)"},
  {k:"cartoon",label:"Cartoon"},
  {k:"aeni",label:"Aeni (Korean)"},
  {k:"other",label:"Other animation"}];
/* Cartoon studios/styles — subcategories under the Cartoon kind, not top-level kinds. */
const CARTOON_SUBS=[
  {k:"disney",label:"Disney"},
  {k:"dreamworks",label:"DreamWorks"},
  {k:"superhero",label:"Superhero"}];
const SUB_LABEL=Object.fromEntries(CARTOON_SUBS.map(s=>[s.k,s.label]));
const LEGACY_SUB_KINDS=["disney","pixar","dreamworks","superhero"]; /* old top-level kinds → migrate to cartoon+sub */
function isCartoonKind(k){return k==="cartoon"}
function kindMatch(k,sel){return k===sel}
const KIND_LABEL=Object.fromEntries(KINDS.map(s=>[s.k,s.label]));
const TYPES=["TV","Movie","OVA","ONA","Special","Short","Web series"];
const GENRES=["Action","Adventure","Comedy","Drama","Fantasy","Romance","Sci-Fi","Slice of Life","Mystery","Horror","Thriller","Psychological","Supernatural","Sports","Mecha","Music","Isekai","Historical","Martial Arts","Military","School","Space","Detective","Vampire","Parody","Family","Kids","Harem","Ecchi","Iyashikei","Mahou Shoujo","Idol","Yuri","Yaoi (BL)","Gore","Cultivation","Wuxia","Xianxia"];
/* genuine emotional reactions a show can leave you with (multi-select) */
const EMO=[
  {k:"loved",    e:"😍", l:"Loved it"},
  {k:"warm",     e:"🥹", l:"Heartwarming"},
  {k:"cried",    e:"😭", l:"Made me cry"},
  {k:"laughed",  e:"😂", l:"Made me laugh"},
  {k:"shocked",  e:"😱", l:"Shocked me"},
  {k:"mindblown",e:"🤯", l:"Blew my mind"},
  {k:"angry",    e:"😡", l:"Pissed me off"},
  {k:"disappointed",e:"😞", l:"Disappointed"},
  {k:"conflicted",e:"🫤", l:"Conflicted"},
  {k:"bored",    e:"😑", l:"Bored me"}];
const EMO_BY=Object.fromEntries(EMO.map(o=>[o.k,o]));
function emoList(it){return (it&&Array.isArray(it.emotions)?it.emotions:[]).map(k=>EMO_BY[k]).filter(Boolean);}
/* ---- Shelves view: one main genre per show ----
   The main genre is the RAREST of a show's tags across your library — the tag
   that most distinguishes it. Broad tags (Action, Fantasy, Comedy) sit on lots
   of shows, so they lose to a niche tag (Ecchi, Mecha, Iyashikei) whenever one
   is present. No hand-ranked list: your own collection decides, and it adapts
   as you add titles. Ties fall to the show's own tag order (primary first). */
const POKEMON_RE=/pokemon|pocket monsters/i;
const deaccent=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"");
let GFREQ=null; /* library-wide genre counts; cleared at each top-level render */
function genreFreqMap(){
  const m={};(typeof items==="function"?items():[]).forEach(x=>{
    if(isAdultTitle&&isAdultTitle(x))return; /* keep adult titles out of the counts */
    ((x&&x.genres)||[]).forEach(g=>{if(g)m[g]=(m[g]||0)+1});
  });return m;
}
function mainGenreOf(it){
  if(it&&it.mainGenre)return it.mainGenre; /* manual override wins */
  if(it&&it.kind==="cartoon"&&it.sub==="superhero")return "Superhero"; /* your manual Cartoon type */
  /* strip accents first so "Pokémon" (any é form) matches "pokemon" */
  const t=deaccent(String((it&&it.title)||"")+" "+String((it&&it.altTitle)||""));
  if(POKEMON_RE.test(t))return "Pokémon";
  const gs=(it&&it.genres)||[];
  if(!gs.length)return "Unsorted";
  const f=GFREQ||(GFREQ=genreFreqMap());
  /* rarest tag across the library is the most defining → main genre */
  let best=gs[0],bestF=Infinity;
  gs.forEach(g=>{const fr=f[g]||1;if(fr<bestF){bestF=fr;best=g}});
  return best;
}
function shelfNames(){const s=new Set();(typeof items==="function"?items():[]).forEach(x=>{if(x&&x.mainGenre)s.add(x.mainGenre)});return [...s].sort();}
/* library view state */
let libView=(lsGet("celarchive.libview")==="shelves")?"shelves":"grid";
let shelfGroup=(lsGet("celarchive.shelfgroup")==="status")?"status":"genre";
let seeAll=null; /* {group, value} when "See all" drills into one shelf */
const SHELF_CAP=60;
const GENRE_ALIAS={"sci fi":"Sci-Fi","scifi":"Sci-Fi","science fiction":"Sci-Fi","sol":"Slice of Life","slice-of-life":"Slice of Life","romcom":["Romance","Comedy"],"rom com":["Romance","Comedy"],"rom-com":["Romance","Comedy"],"psych":"Psychological","sport":"Sports","martial art":"Martial Arts","romantic":"Romance","funny":"Comedy","scary":"Horror","mech":"Mecha","robots":"Mecha","magic":"Fantasy","superpower":"Supernatural","super power":"Supernatural","magical girl":"Mahou Shoujo","mahou shojo":"Mahou Shoujo","healing":"Iyashikei","bl":"Yaoi (BL)","boys love":"Yaoi (BL)","boys' love":"Yaoi (BL)","yaoi":"Yaoi (BL)","shounen-ai":"Yaoi (BL)","shonen-ai":"Yaoi (BL)","gl":"Yuri","girls love":"Yuri","girls' love":"Yuri","shoujo-ai":"Yuri","shojo-ai":"Yuri","idols":"Idol","gory":"Gore","reverse harem":"Harem"};
GENRES.forEach(g=>{GENRE_ALIAS[g.toLowerCase()]=g});
const DEMOS=[{k:"shounen",label:"Shounen"},{k:"seinen",label:"Seinen"},{k:"shoujo",label:"Shoujo"},{k:"josei",label:"Josei"},{k:"kodomo",label:"Kids (Kodomo)"},{k:"general",label:"General / all ages"}];
const DEMO_LABEL=Object.fromEntries(DEMOS.map(d=>[d.k,d.label]));
const DEMO_SHORT={shounen:"SHŌNEN",seinen:"SEINEN",shoujo:"SHŌJO",josei:"JOSEI",kodomo:"KODOMO",general:"ALL-AGES"};
/* ---- Serialization (magazine) auto-badge ----
   No API reliably flags a title's magazine, so each magazine carries a curated
   list of well-known series that auto-badge (matched by normalized title).
   An explicit choice (it.serialization) always wins; "other" = no badge.
   Legacy it.jump === true is read as Weekly Shōnen Jump. */
const SERIALIZATIONS=[
  {k:"wsj",       label:"Weekly Shōnen Jump", short:"JUMP",        demo:"shounen", color:"#e60012"},
  {k:"jumpplus",  label:"Shōnen Jump+",       short:"JUMP+",       demo:"shounen", color:"#c2152a"},
  {k:"wsm",       label:"Weekly Shōnen Magazine", short:"SHŌNEN MAG", demo:"shounen", color:"#f0a020"},
  {k:"wss",       label:"Weekly Shōnen Sunday",   short:"SUNDAY",     demo:"shounen", color:"#1c7ed6"},
  {k:"youngjump", label:"Weekly Young Jump",  short:"YOUNG JUMP",  demo:"seinen",  color:"#a61e4d"},
  {k:"youngmag",  label:"Young Magazine",     short:"YOUNG MAG",   demo:"seinen",  color:"#0ca678"},
  {k:"afternoon", label:"Afternoon",          short:"AFTERNOON",   demo:"seinen",  color:"#2f9e44"},
  {k:"morning",   label:"Morning",            short:"MORNING",     demo:"seinen",  color:"#66a80f"},
  {k:"ultrajump", label:"Ultra Jump",         short:"ULTRA JUMP",  demo:"seinen",  color:"#9c36b5"},
  {k:"hanatoyume",label:"Hana to Yume / LaLa",short:"HANA TO YUME",demo:"shoujo",  color:"#e64980"},
  {k:"nakayoshi", label:"Nakayoshi",          short:"NAKAYOSHI",   demo:"shoujo",  color:"#f783ac"},
  {k:"other",     label:"Other / original",   short:"",            demo:"",        color:""}
];
const SERIAL_BY_K=Object.fromEntries(SERIALIZATIONS.map(s=>[s.k,s]));
/* curated title lists per magazine (high-confidence picks; override in the editor) */
const SERIAL_LISTS={
  wsj:["One Piece","Naruto","Naruto Shippuden","Boruto","Bleach","Dragon Ball","Dragon Ball Z","Dragon Ball Super","Dr Slump","Hunter x Hunter","My Hero Academia","Boku no Hero Academia","Jujutsu Kaisen","Demon Slayer","Kimetsu no Yaiba","Dr Stone","Black Clover","Chainsaw Man","Death Note","Yu Yu Hakusho","JoJos Bizarre Adventure","JoJo's Bizarre Adventure","Haikyu","Haikyuu","Kuroko no Basket","Kuroko's Basketball","The Promised Neverland","Yakusoku no Neverland","Food Wars","Shokugeki no Soma","Gintama","Bakuman","Toriko","Nisekoi","Assassination Classroom","Ansatsu Kyoushitsu","Rurouni Kenshin","Yu-Gi-Oh","Yugioh","Slam Dunk","Captain Tsubasa","Saint Seiya","Fist of the North Star","Hokuto no Ken","Kinnikuman","To Love-Ru","Beelzebub","World Trigger","Mashle","Undead Unluck","Sakamoto Days","Mission Yozakura Family","Me & Roboco","Blue Box","Ao no Hako","Akane-banashi","Kagurabachi","Hikaru no Go","Eyeshield 21","Katekyo Hitman Reborn","Shaman King","Medaka Box","Nue no Onmyoji","Witch Watch","Astro Royale"],
  jumpplus:["Spy x Family","Spy Family","Dandadan","Dan Da Dan","Kaiju No 8","Kaiju No. 8","Kaijuu 8gou","Hell's Paradise","Hells Paradise","Jigokuraku","Fire Punch","Look Back","Goodbye Eri","Summer Time Rendering","Summertime Render","Oshimai","Rooster Fighter","Nagatoro","Dont Toy With Me Miss Nagatoro","Heart Gear"],
  wsm:["Blue Lock","Tokyo Revengers","Fairy Tail","Fire Force","Enen no Shouboutai","The Seven Deadly Sins","Nanatsu no Taizai","Hajime no Ippo","Rent-A-Girlfriend","Kanojo Okarishimasu","A Couple of Cuckoos","Shangri-La Frontier","The Quintessential Quintuplets","Go-Toubun no Hanayome","GTO","Great Teacher Onizuka","Negima","Ace of Diamond","Diamond no Ace","Edens Zero","Eden's Zero","Baby Steps","Yankee-kun to Megane-chan"],
  wss:["Detective Conan","Case Closed","Inuyasha","Ranma 1/2","Ranma","Frieren","Sousou no Frieren","Komi Cant Communicate","Komi-san","Maison Ikkoku","Yakitate Japan","Hayate no Gotoku","Zatch Bell","Konjiki no Gash","Rin-ne","Kyoukai no Rinne","Magi","Silver Spoon","Gin no Saji","Mezase Koshien","Dan Doh","Kekkaishi","Mao"],
  youngjump:["Kaguya-sama","Kaguya-sama wa Kokurasetai","Tokyo Ghoul","Kingdom","Gantz","Elfen Lied","Terra Formars","Golden Kamuy","Oshi no Ko","All You Need Is Kill","Liar Game","Rainbow","Shinjuku Swan","Kangoku Jikken","Zipang","Btooom"],
  youngmag:["Initial D","Akira","Prison School","Kangoku Gakuen","Grand Blue","Grand Blue Dreaming","Minami-ke","Yamikin Ushijima-kun","Fort of Apocalypse","Shikabane Gurashi","Kakegurui","Ad Astra"],
  afternoon:["Vinland Saga","Mushishi","Blame","Ajin","Ajin Demi-Human","Genshiken","Spirit Circle","Yokohama Kaidashi Kikou","Gunsmith Cats","Oooku","Hoozuki no Reitetsu","Wandance","To Your Eternity"],
  morning:["Vagabond","Space Brothers","Uchuu Kyoudai","Giant Killing","Cooking Papa","Gunjou Senki","Chihayafuru","Dragon Zakura","Gurazeni","Capeta"],
  ultrajump:["Steel Ball Run","JoJolion","JoJos Bizarre Adventure Part 7","JoJos Bizarre Adventure Part 8","Tenjho Tenge","Tenjou Tenge","Trigun Maximum","Dorohedoro","Gunnm","Battle Angel Alita","Me and the Devil Blues"],
  hanatoyume:["Fruits Basket","Ouran High School Host Club","Skip Beat","Natsume's Book of Friends","Natsumes Book of Friends","Natsume Yuujinchou","The Water Dragons Bride","Akatsuki no Yona","Yona of the Dawn","Hana-Kimi"],
  nakayoshi:["Sailor Moon","Cardcaptor Sakura","Card Captor Sakura","Tokyo Mew Mew","Shugo Chara","Pichi Pichi Pitch","Mermaid Melody","Kitchen Princess","Corrector Yui"]
};
const _normTitle=s=>deaccent(String(s||"")).toLowerCase().replace(/[^a-z0-9]+/g,"");
const SERIAL_TITLE_MAP={}; /* normalized title -> magazine key (first list wins on conflict) */
Object.keys(SERIAL_LISTS).forEach(k=>{SERIAL_LISTS[k].forEach(t=>{const n=_normTitle(t);if(n&&!SERIAL_TITLE_MAP[n])SERIAL_TITLE_MAP[n]=k;});});
function serializationOf(it){
  if(!it)return null;
  if(it.serialization)return it.serialization;      /* explicit choice (incl "other") wins */
  if(it.jump===true)return "wsj";                    /* legacy field */
  if(it.jump===false)return null;
  const t=_normTitle(it.title),a=_normTitle(it.altTitle);
  return SERIAL_TITLE_MAP[t]||(a?SERIAL_TITLE_MAP[a]:null)||null;
}
function isJumpShow(it){return serializationOf(it)==="wsj";} /* kept for Discover's JUMP badge */
/* sticker row: serialization (magazine) badge + demographic badge */
function pubStickers(it){
  if(!it||it._example)return "";
  const out=[];
  const sk=serializationOf(it), s=sk&&SERIAL_BY_K[sk];
  if(s&&s.short)out.push(`<span class="pubst serial" style="background:${s.color};color:#fff" title="${esc(s.label)}">${esc(s.short)}</span>`);
  if(it.demo&&DEMO_SHORT[it.demo])out.push(`<span class="pubst demo d-${esc(it.demo)}" title="${esc(DEMO_LABEL[it.demo]||it.demo)} demographic">${esc(DEMO_SHORT[it.demo])}</span>`);
  return out.length?`<div class="pubstickers">${out.join("")}</div>`:"";
}
function demoOf(v){const t=String(v||"").toLowerCase().trim();if(!t)return null;
  if(/^sh[oō]u?nen$/.test(t))return "shounen";if(t==="seinen")return "seinen";if(/^sh[oō]u?jo$/.test(t))return "shoujo";if(t==="josei")return "josei";
  if(/^(kodomo|kids?|children)/.test(t))return "kodomo";if(/^(general|all ages|everyone|family)/.test(t))return "general";return null}
const SCORE_LABEL={10:"Masterpiece",9:"Great",8:"Very good",7:"Good",6:"Fine",5:"Average",4:"Bad",3:"Very bad",2:"Horrible",1:"Appalling"};

const EXAMPLES=[
  {id:"ex1",title:"Attack on Titan",kind:"anime",demo:"shounen",type:"TV",year:2013,status:"completed",score:9,genres:["Action","Drama"],seasons:[{n:1,watched:true},{n:2,watched:true,effect:-1,note:"Dragged a bit"},{n:3,watched:true,effect:1},{n:4,watched:true,effect:1}],scoreHistory:[{score:8,date:1614600000000,note:"Great but slow start"}],scoreReason:"The final season changed everything",watchedYear:2023,favorite:true,updatedAt:3},
  {id:"ex2",title:"Mo Dao Zu Shi",altTitle:"The Founder of Diabolism",kind:"donghua",type:"ONA",year:2018,status:"watching",score:9,genres:["Fantasy","Xianxia"],seasons:[{n:1,watched:true},{n:2,watched:true,effect:1},{n:3,watched:false}],updatedAt:2},
  {id:"ex3",title:"Avatar: The Last Airbender",kind:"cartoon",type:"TV",year:2005,status:"completed",score:10,genres:["Adventure","Fantasy","Martial Arts"],seasons:[{n:1,watched:true},{n:2,watched:true},{n:3,watched:true}],watchedYear:2012,updatedAt:1}];

/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const norm=t=>String(t||"").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu,"");
const newId=()=>"t"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const isMovie=it=>!!it&&it.type==="Movie";
function seasonsOf(it){return it&&Array.isArray(it.seasons)?it.seasons:[]}
function fmtDate(t){if(!t)return "";try{return new Date(t).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})}catch(e){return ""}}
const toInt=v=>{const n=parseInt(v,10);return Number.isFinite(n)?n:null};
/* scores live on a 1–10 scale; coerce anything else into range (18 -> 10) or null */
const safeScore=s=>{if(s==null||s==="")return null;const n=Math.round(Number(s));return Number.isFinite(n)&&n>=1?Math.min(10,n):null};
/* AniList descriptions arrive as HTML — clean to plain text */
const stripHtmlM=s=>!s?"":String(s).replace(/<br\s*\/?>(\n)?/gi,"\n").replace(/<\/p>/gi,"\n\n").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#0?39;|&apos;|&rsquo;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&nbsp;/g," ").replace(/\n{3,}/g,"\n\n").trim();
let toastTimer;
function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3200)}
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}

/* ---------- recently-finished tracker ----------
   One show at a time wears the "just finished" sticker in the library; Stats keeps
   the full history. Only completed anime can be marked. */
const RECENT_KEY="celarchive.recentFinish";
const FINISH_HIST="celarchive.finishHistory.v1";
function getRecentFinish(){return lsGet(RECENT_KEY)||""}
function getFinishHist(){try{const a=JSON.parse(lsGet(FINISH_HIST)||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}}
function setFinishHist(a){lsSet(FINISH_HIST,JSON.stringify(a.slice(0,200)))}
function markRecentFinish(id){
  const it=store.items.get(id);if(!it)return;
  lsSet(RECENT_KEY,id);
  const hist=getFinishHist();
  hist.unshift({id,at:Date.now(),title:it.title,poster:it.poster||null,score:(it.score||null),alScore:(it.alScore!=null?it.alScore:null),genres:(it.genres||[]).slice(0,8),kind:it.kind});
  setFinishHist(hist);
  try{if(window.CelArchiveRecency&&window.CelArchiveRecency.refresh)window.CelArchiveRecency.refresh();}catch(e){}
  render();
}
function unmarkRecentFinish(id){
  lsSet(RECENT_KEY,"");
  const hist=getFinishHist();
  if(hist[0]&&hist[0].id===id)hist.shift(); /* undo the stamp we just added */
  setFinishHist(hist);
  try{if(window.CelArchiveRecency&&window.CelArchiveRecency.refresh)window.CelArchiveRecency.refresh();}catch(e){}
  render();
}

/* ---------- storage ---------- */
const LS_KEY="celarchive.items.v1";
const store={
  mode:"loading",col:null,items:new Map(),listeners:[],
  async init(){
    let db=null;
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
    if(db){
      this.mode="cloud";this.col=db.collection("titles");
      this.col.onSnapshot(snap=>{
        const m=new Map();snap.docs.forEach(d=>{const v=d.data();if(v)m.set(d.id,{...v,id:d.id})});
        this.items=m;this.emit();
      },err=>{
        toast("Lost connection to your saved library. Reload the page to reconnect.");
        setSync("local","Connection lost");
      });
    }else{
      this.mode="local";
      try{const raw=lsGet(LS_KEY);const arr=raw?JSON.parse(raw):[];let fixed=0;
        arr.forEach(x=>{
          if(x&&"score"in x){const sc=safeScore(x.score);if(sc!==x.score){x.score=sc;fixed++}}
          if(x&&Array.isArray(x.scoreHistory))x.scoreHistory.forEach(h=>{if(h&&"score"in h){const sc=safeScore(h.score);if(sc!==h.score){h.score=sc;fixed++}}});
          /* migrate legacy top-level studio kinds → cartoon + subcategory */
          if(x&&LEGACY_SUB_KINDS.includes(x.kind)){if(!x.sub)x.sub=x.kind;x.kind="cartoon";fixed++}
          /* Pixar folded into Disney */
          if(x&&x.sub==="pixar"){x.sub="disney";fixed++}
          this.items.set(x.id,x);
        });
        if(fixed)lsSet(LS_KEY,JSON.stringify([...this.items.values()]));
      }catch(e){}
      this.emit();
    }
  },
  persistLocal(){clearTimeout(this._pt);this._pt=setTimeout(()=>this.flush(),150)},
  flush(){clearTimeout(this._pt);this._pt=null;if(this.mode==="local")lsSet(LS_KEY,JSON.stringify([...this.items.values()]))},
  async put(item){
    const clean=JSON.parse(JSON.stringify(item));
    if(this.mode==="cloud"){await this.col.doc(item.id).set(clean)}
    else{this.items.set(item.id,clean);this.persistLocal();this.emit()}
  },
  async remove(id){
    if(this.mode==="cloud"){await this.col.doc(id).delete()}
    else{this.items.delete(id);this.persistLocal();this.emit()}
  },
  onChange(fn){this.listeners.push(fn)},
  emit(){this.loaded=true;if(this._et)return;this._et=setTimeout(()=>{this._et=null;this.listeners.forEach(f=>f())},40)}
};
/* hook so other tabs (e.g. Upcoming) can add/update a library entry and trigger a re-render */
window.CelArchiveLibrary={
  get:function(id){return store.items.get(id)},
  has:function(id){return store.items.has(id)},
  put:function(it){return store.put(it)},
  remove:function(id){return store.remove(id)},
  all:function(){return Array.from(store.items.values())},
  isJump:function(it){return isJumpShow(it)},
  isAdult:function(it){return isAdultTitle(it)},
  loaded:function(){return !!store.loaded}
};
async function withRetry(fn){
  for(let a=0;;a++){
    try{return await fn()}catch(e){
      const c=e&&e.code;
      if((c==="resource_exhausted"||c==="unavailable")&&a<6){await sleep(500*2**a+Math.random()*400);continue}
      throw e;
    }
  }
}
async function writeMany(list,onProgress,conc){
  let i=0,done=0,failed=[];
  const worker=async()=>{while(i<list.length){const it=list[i++];try{await withRetry(()=>store.put(it))}catch(e){failed.push({it,e})}onProgress&&onProgress(++done,list.length)}};
  await Promise.all(Array.from({length:Math.min(conc||4,list.length||1)},worker));
  return failed;
}
function errMsg(e){
  const c=e&&e.code;
  if(c==="quota_exceeded")return "Your library is full (5,000 titles). Delete some entries to add more.";
  if(c==="invalid_argument")return "This view can’t save changes. Open the page signed in as its owner.";
  return "Couldn’t save that change. Check your connection and try again.";
}
function setSync(cls,txt){const s=$("#sync");s.className="sync "+cls;s.textContent=txt}

/* ---------- state + filters ---------- */
const state={status:"all",q:"",kind:"",sub:"",format:"",genre:"",demo:"",rating:"",fan:"",year:"",sort:lsGet("celarchive.sort")||"updated"};
$("#fsort").value=state.sort;

function items(){return [...store.items.values()]}
function isExampleMode(){return store.loaded&&store.items.size===0}
/* ---- hidden-titles password gate (soft lock; default 1234, change via celarchive.hidePass) ---- */
let hiddenUnlocked=false;
function hidePass(){return lsGet("celarchive.hidePass")||"1234"}
function openHidePass(){
  if(document.querySelector(".hpass-scrim"))return;
  const scrim=document.createElement("div");scrim.className="hpass-scrim";
  scrim.innerHTML=`<div class="hpass" role="dialog" aria-modal="true"><h3>🔒 Hidden titles</h3><p>Enter your password to view hidden titles.</p><input type="password" id="hpassInput" inputmode="numeric" autocomplete="off" placeholder="Password"><div class="hpass-msg" id="hpassMsg"></div><div class="hpass-row"><button type="button" class="btn" id="hpassCancel">Cancel</button><button type="button" class="btn primary" id="hpassGo">Unlock</button></div></div>`;
  document.body.appendChild(scrim);
  const input=scrim.querySelector("#hpassInput"), close=()=>scrim.remove();
  const go=()=>{ if(input.value===hidePass()){hiddenUnlocked=true;state.status="hidden";close();render();} else {scrim.querySelector("#hpassMsg").textContent="Wrong password.";input.value="";input.focus();} };
  scrim.querySelector("#hpassGo").onclick=go;
  scrim.querySelector("#hpassCancel").onclick=close;
  scrim.addEventListener("click",e=>{if(e.target===scrim)close()});
  input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();go()}});
  document.addEventListener("keydown",function esc(e){if(e.key==="Escape"){close();document.removeEventListener("keydown",esc)}});
  setTimeout(()=>input.focus(),30);
}
/* a search of only rating numbers (1–10, e.g. "10", "9 8 7") filters by score */
function parseRatingQuery(q){
  if(!/^(10|[1-9])([\s,\/]+(10|[1-9]))*$/.test(q))return null;
  const set={};q.split(/[\s,\/]+/).forEach(t=>{const n=+t;if(n>=1&&n<=10)set[n]=1});
  return Object.keys(set).length?set:null;
}
function viewItems(){
  let list=isExampleMode()?EXAMPLES.map(x=>({...x,_example:true})):items();
  const q=state.q.trim().toLowerCase();
  if(state.status==="hidden"&&!hiddenUnlocked)return [];
  list=list.filter(it=>{
    if(state.status==="hidden"){ if(!it.hidden)return false; }
    else {
    if(it.hidden)return false;
    if(state.status==="review"){if(!it.needsReview)return false}
    else if(state.status==="fav"){if(!it.favorite)return false}
    else if(state.status!=="all"&&it.status!==state.status)return false;
    }
    if(state.kind&&it.kind!==state.kind)return false;
    if(state.kind==="cartoon"&&state.sub&&it.sub!==state.sub)return false;
    if(state.format==="film"&&!isMovie(it))return false;
    if(state.format==="tv"&&isMovie(it))return false;
    if(state.genre&&!(it.genres||[]).includes(state.genre))return false;
    if(state.demo&&it.demo!==state.demo)return false;
    if(state.rating){ if(state.rating==="none"){ if(it.score!=null)return false } else if(it.score==null||Math.round(it.score)!==+state.rating)return false }
    if(state.fan){ if(state.fan==="none"){ if(it.alScore!=null)return false } else if(it.alScore==null||Math.round(it.alScore)!==+state.fan)return false }
    if(state.year){ if(state.year==="none"){ if(it.year!=null)return false } else if(String(it.year)!==state.year)return false }
    if(state.sort==="emotion"&&!(Array.isArray(it.emotions)&&it.emotions.length))return false; /* "Shows I reacted to" sort also filters to tagged shows */
    if(seeAll){ if(seeAll.group==="status"){ if((it.status||"plan")!==seeAll.value)return false } else if(mainGenreOf(it)!==seeAll.value)return false }
    if(q){ const hay=[DEMO_LABEL[it.demo],it.title,it.altTitle,it.notes,(it.genres||[]).join(" "),it.year,KIND_LABEL[it.kind]].join(" ").toLowerCase();if(!hay.includes(q))return false }
    return true;
  });
  const by={
    updated:(a,b)=>(b.updatedAt||0)-(a.updatedAt||0),
    updated_asc:(a,b)=>(a.updatedAt||0)-(b.updatedAt||0)||String(a.title).localeCompare(b.title),
    title:(a,b)=>String(a.title).localeCompare(String(b.title),undefined,{sensitivity:"base"}),
    score:(a,b)=>(b.score||0)-(a.score||0)||String(a.title).localeCompare(b.title),
    score_asc:(a,b)=>((a.score||Infinity)-(b.score||Infinity))||String(a.title).localeCompare(b.title),
    year_desc:(a,b)=>(b.year||0)-(a.year||0),
    year_asc:(a,b)=>(a.year||9999)-(b.year||9999),
    watched:(a,b)=>(b.watchedYear||0)-(a.watchedYear||0)||(b.updatedAt||0)-(a.updatedAt||0),
    emotion:(a,b)=>(((b.emotions&&b.emotions.length)||0)-((a.emotions&&a.emotions.length)||0))||(b.score||0)-(a.score||0)||String(a.title).localeCompare(b.title)};
  return list.sort(by[state.sort]||by.updated);
}

/* ---------- render ---------- */
/* ---------- counting mode: franchise (original) vs MAL style ---------- */
function countMode(){return lsGet("celarchive.countMode")==="mal"?"mal":"franchise"}
function bandKind(){return lsGet("celarchive.bandKind")||"all"}
function malStatusOf(fr){return ({completed:"completed",watching:"watching",plan:"plan",on_hold:"on_hold",unfinished:"on_hold",dropped:"dropped"})[fr]||"plan"}
/* turn franchise titles into MAL-style entries: each season/OVA/movie is its own entry */
function malEntries(src){
  const out=[];
  src.forEach(it=>{
    const ss=seasonsOf(it),sc=it.score||null;
    if(isMovie(it)||!ss.length){out.push({status:malStatusOf(it.status),score:sc});return}
    let hit=false;
    ss.forEach(s=>{
      if(s.watched){out.push({status:"completed",score:sc});return}
      let st;
      if(it.status==="watching"){st=hit?"plan":"watching";hit=true}
      else if(it.status==="dropped"){st=hit?"plan":"dropped";hit=true}
      else if(it.status==="unfinished"||it.status==="on_hold"){st="on_hold"}
      else if(it.status==="completed"){st="completed"}
      else{st="plan"}
      out.push({status:st,score:sc});
    });
  });
  return out;
}
function renderBandMal(src){
  const E=malEntries(src);
  const ST=[["watching","Watching"],["completed","Completed"],["on_hold","On-Hold"],["dropped","Dropped"],["plan","Plan to Watch"]];
  const cnt=Object.fromEntries(ST.map(([k])=>[k,E.filter(e=>e.status===k).length]));
  const scoredE=E.filter(e=>e.score&&e.status!=="plan");
  const mean=scoredE.length?scoredE.reduce((a,b)=>a+b.score,0)/scoredE.length:null;
  const counts=Array.from({length:10},(_,i)=>scoredE.filter(e=>Math.round(e.score)===i+1).length);
  const max=Math.max(1,...counts);
  const total=E.length;
  const tile=(k,v,sub,cls)=>`<div class="stat${cls?" "+cls:""}"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${sub}</span></div>`;
  const seg=ST.map(([k,l])=>cnt[k]?`<span class="malseg" style="flex:${cnt[k]};background:var(--st-${k})" title="${l}: ${cnt[k]}"></span>`:"").join("");
  const legend=ST.map(([k,l])=>`<span class="mallg"><i style="background:var(--st-${k})"></i>${l} <b>${cnt[k]}</b></span>`).join("");
  $("#band").innerHTML=
    tile("Total entries",total,`across ${src.length} series · each season counts`,"lead")+
    tile("Mean score",mean?mean.toFixed(2):"—",`${scoredE.length} scored entr${scoredE.length===1?"y":"ies"}`,"lead")+
    tile("Completed",cnt.completed,"entries finished")+
    tile("Watching",cnt.watching,"in progress")+
    tile("On-Hold",cnt.on_hold,"paused or unfinished")+
    tile("Dropped · Plan",cnt.dropped+" · "+cnt.plan,"dropped · planned")+
    `<div class="hist" style="grid-column:1/-1">
      <span class="k lbl" style="display:flex;justify-content:space-between;gap:8px"><span>Status breakdown</span><span>${total} entr${total===1?"y":"ies"}</span></span>
      <div class="malbar">${seg||'<span class="malseg" style="flex:1;background:var(--surface-2)"></span>'}</div>
      <div class="mallegend">${legend}</div>
    </div>`+
    `<div class="hist" style="grid-column:1/-1" aria-label="Score distribution">
      <span class="k lbl" style="display:flex;justify-content:space-between;gap:8px"><span>Score distribution (per entry)</span><span>${mean?"mean "+mean.toFixed(2):""}</span></span>
      <div class="bars">${counts.map(c=>`<div class="bar" title="${c} entr${c===1?"y":"ies"}"><span>${c||""}</span><b class="${c?"":"zero"}" style="height:${c?Math.max(4,c/max*58):2}px"></b></div>`).join("")}</div>
      <div class="axis">${counts.map((_,i)=>`<span>${i+1}</span>`).join("")}</div>
    </div>`;
}
function renderBand(){
  if(!document.getElementById("malModeCss")){
    const st=document.createElement("style");st.id="malModeCss";
    st.textContent=".modebar{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap;margin:0 0 12px}.modebar .modelbl{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:700}.modeseg{display:inline-flex;border:1px solid var(--line);border-radius:999px;overflow:hidden;background:var(--surface)}.modeseg button{border:none;background:transparent;padding:6px 14px;font-size:13.5px;font-weight:600;color:var(--muted)}.modeseg button[aria-pressed=\"true\"]{background:var(--accent);color:var(--accent-ink)}.modebar .modehint{font-size:12.5px;color:var(--muted);flex:1;min-width:160px}.malbar{display:flex;height:16px;border-radius:8px;overflow:hidden;background:var(--surface-2);gap:1px}.malbar .malseg{min-width:3px}.mallegend{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:6px;font-size:12.5px;color:var(--muted)}.mallegend .mallg{display:inline-flex;align-items:center;gap:6px}.mallegend .mallg i{width:10px;height:10px;border-radius:3px;display:inline-block}.mallegend .mallg b{color:var(--ink);font-family:var(--mono)}";
    document.head.appendChild(st);
  }
  let bar=document.getElementById("modeBar");
  if(!bar){
    bar=document.createElement("div");bar.className="modebar";bar.id="modeBar";
    const band=$("#band");band.parentNode.insertBefore(bar,band);
    bar.addEventListener("click",e=>{const m=e.target.closest("[data-mode]");if(m){lsSet("celarchive.countMode",m.dataset.mode);renderBand();return}const k=e.target.closest("[data-bandkind]");if(k){lsSet("celarchive.bandKind",k.dataset.bandkind);renderBand()}});
  }
  const mode=countMode(), bk0=bandKind();
  const KSEG=[["all","All"],["anime","Anime"],["cartoon","Cartoon"]];
  const kseg=`<div class="modeseg">${KSEG.map(([k,l])=>`<button data-bandkind="${k}" aria-pressed="${bk0===k}">${l}</button>`).join("")}</div>`;
  bar.innerHTML=`<span class="modelbl">Counting</span><div class="modeseg"><button data-mode="franchise" aria-pressed="${mode!=="mal"}">Series</button><button data-mode="mal" aria-pressed="${mode==="mal"}">MAL style</button></div><span class="modelbl">Type</span>${kseg}<span class="modehint">${mode==="mal"?"Each season, OVA and movie counted as its own entry, MAL-style.":"Your original tracking — one card per series, seasons nested inside."}${bk0!=="all"?` · showing ${bk0} only`:""}</span>`;
  let src=isExampleMode()?EXAMPLES:items();
  const bk=bandKind();
  if(bk!=="all")src=src.filter(x=>kindMatch(x.kind,bk));
  if(mode==="mal"){renderBandMal(src);return}
  const SEEN=["completed","unfinished","dropped","watching","on_hold"];
  const done=src.filter(x=>x.status==="completed");
  const seen=src.filter(x=>SEEN.includes(x.status));
  const by=(l,st)=>l.filter(x=>x.status===st).length;
  const kd=(l,k)=>l.filter(x=>x.kind===k);
  const prog=src.filter(x=>x.status==="watching"||x.status==="on_hold").length;
  /* hentai is excluded from anime stats/charts and folded into "Other animation" */
  const other=src.filter(x=>SEEN.includes(x.status)&&(isAdultTitle(x)||(!["anime","donghua"].includes(x.kind)&&!isCartoonKind(x.kind))));
  const scored=src.filter(x=>x.score&&!isAdultTitle(x));
  const mean=scored.length?(scored.reduce((a,b)=>a+b.score,0)/scored.length):null;
  const seasonsW=src.reduce((a,b)=>a+seasonsOf(b).filter(s=>s.watched).length,0);
  const fanScored=src.filter(x=>x.alScore!=null&&x.status==="completed"&&!isAdultTitle(x)&&(x.kind==="anime"||isCartoonKind(x.kind)));
  const fanMean=fanScored.length?(fanScored.reduce((a,b)=>a+b.alScore,0)/fanScored.length):null;
  const distMode=(lsGet("celarchive.distMode")==="fan"&&fanScored.length)?"fan":"mine";
  const distArr=distMode==="fan"?fanScored:scored;
  const distVal=distMode==="fan"?(x=>x.alScore):(x=>x.score);
  const distMean=distMode==="fan"?fanMean:mean;
  const bucketItems=Array.from({length:10},(_,i)=>distArr.filter(x=>Math.round(distVal(x))===i+1).sort((a,b)=>(b.score||0)-(a.score||0)||String(a.title).localeCompare(String(b.title))));
  const counts=bucketItems.map(a=>a.length);
  const max=Math.max(1,...counts);
  BAND_SETS={};bucketItems.forEach((list,i)=>{if(list.length)BAND_SETS[i+1]={title:(distMode==="fan"?"Community rated ":"You rated ")+(i+1)+" ("+list.length+")",items:list};});
  /* ---- completed anime by release year (anime only) ---- */
  const baseSrc=isExampleMode()?EXAMPLES:items();
  const animeDoneY=baseSrc.filter(x=>x.status==="completed"&&x.kind==="anime"&&x.year&&!isAdultTitle(x));
  BAND_YEAR_SETS={};let yearHist="";
  if(bk!=="cartoon"){
    const ymap={};animeDoneY.forEach(x=>{const y=+x.year;(ymap[y]=ymap[y]||[]).push(x)});
    const ys=Object.keys(ymap).map(Number);
    if(ys.length){
      const minY=Math.min(...ys),maxY=Math.max(...ys),years=[];
      for(let y=minY;y<=maxY;y++)years.push(y);
      const yCounts=years.map(y=>(ymap[y]||[]).length), yMax=Math.max(1,...yCounts);
      /* Best-rated year by you (gold) and fans (green). Needs a genuine pool — at
         least as many titles as a typical year (min 3) — and is ranked by a
         weighted average that shrinks small samples toward your overall mean, so
         one anime rated 10 can't crown a whole year. */
      const median=(a)=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
      const pickBest=(field)=>{
        const ys2=years.map(y=>{const v=(ymap[y]||[]).filter(x=>x[field]!=null);return {y:y,n:v.length,sum:v.reduce((t,x)=>t+x[field],0)};}).filter(s=>s.n>0);
        if(!ys2.length)return null;
        const allN=ys2.reduce((t,s)=>t+s.n,0), gMean=ys2.reduce((t,s)=>t+s.sum,0)/allN;
        const med=median(ys2.map(s=>s.n));
        const PRIOR=Math.max(3,med);                 /* shrinkage strength: phantom "average" titles */
        const minPool=Math.max(3,Math.round(med*0.4)); /* must be a reasonably watched year to qualify */
        let best=null;
        for(let pool=minPool;pool>=1&&!best;pool--){
          ys2.forEach(s=>{if(s.n<pool)return;const w=(PRIOR*gMean+s.sum)/(PRIOR+s.n);
            if(!best||w>best.w||(w===best.w&&s.n>best.n))best={y:s.y,avg:s.sum/s.n,w:w,n:s.n};});
        }
        return best;
      };
      const bestMine=pickBest("score"), bestFan=pickBest("alScore");
      years.forEach(y=>{if(ymap[y])BAND_YEAR_SETS[y]={title:y+" anime you completed ("+ymap[y].length+")",items:[...ymap[y]].sort((a,b)=>(b.score||0)-(a.score||0)||String(a.title).localeCompare(String(b.title)))};});
      const n=years.length, twoD=n>8;
      const expand=lsGet("celarchive.yrExpand")==="1"&&n>8;
      const per=38; /* px per year column when expanded */
      const colStyle=expand?`grid-template-columns:repeat(${n},${per}px);width:${n*per}px`:`grid-template-columns:repeat(${n},1fr)`;
      const step=expand?1:(n<=8?1:n<=16?2:Math.ceil(n/8)); /* how often to show a year label */
      const showNum=expand||n<=16; /* show count above bar only when not too crowded */
      const canExpand=n>8;
      yearHist=`<div class="hist yhist" aria-label="Completed anime by release year">
        <div class="histhead"><span class="k lbl">Anime by release year</span><span class="histright"><span class="histmean">${animeDoneY.length} total</span>${canExpand?`<button type="button" class="yexp" data-yrexp="${expand?0:1}">${expand?"Collapse":"Expand"}</button>`:""}</span></div>
        <div class="yscroll${expand?" on":""}">
          <div class="bars" style="${colStyle}">${years.map((y,i)=>{const c=yCounts[i];const bm=bestMine&&bestMine.y===y,bf=bestFan&&bestFan.y===y;const bc=(bm?" bestmine":"")+(bf?" bestfan":"");const tt=`${c} anime · ${y}`+(bm?` · your best avg ${bestMine.avg.toFixed(1)}`:"")+(bf?` · fans' best avg ${bestFan.avg.toFixed(1)}`:"");return `<button type="button" class="bar${c?" click":""}"${c?` data-year="${y}"`:""} title="${esc(tt)}" aria-label="${esc(tt)}"><span>${showNum?(c||""):""}</span><b class="${c?"":"zero"} yr${bc}" style="height:${c?Math.max(4,c/yMax*58):2}px"></b></button>`}).join("")}</div>
          <div class="axis" style="${colStyle}">${years.map((y,i)=>`<span>${(i%step===0||i===n-1)?(twoD&&!expand?"'"+String(y).slice(2):"'"+String(y).slice(2)):""}</span>`).join("")}</div>
        </div>
        ${(bestMine||bestFan)?`<div class="ylegend">${bestMine?`<span class="yl"><i class="yl-mine"></i>Your top year ’${String(bestMine.y).slice(2)}</span>`:""}${bestFan?`<span class="yl"><i class="yl-fan"></i>Fans’ top year ’${String(bestFan.y).slice(2)}</span>`:""}</div>`:""}
        ${expand?`<p class="help" style="margin:6px 2px 0">Scroll sideways to see every year. Tap a bar for that year's anime.</p>`:""}
      </div>`;
    }
  }
  const cartoonDoneY=baseSrc.filter(x=>x.status==="completed"&&x.kind==="cartoon"&&x.year&&!isAdultTitle(x));
  const cartoonHist=(bk!=="anime")?buildYearHist(cartoonDoneY,{title:"Cartoons by release year",noun:"cartoons",prefix:"c",expKey:"celarchive.yrExpandC",expAttr:"data-yrexpc",aria:"Completed cartoons by release year"}):"";
  const tile=(k,v,sub,cls,key)=>key?`<button type="button" class="stat statbtn${cls?" "+cls:""}" data-tileset="${esc(key)}" title="Tap to see these titles"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${sub}</span><span class="statgo">›</span></button>`:`<div class="stat${cls?" "+cls:""}"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${sub}</span></div>`;
  BAND_TILE_SETS={};
  const regTile=(key,title,arr)=>{if(arr.length)BAND_TILE_SETS[key]={title,items:[...arr].sort((a,b)=>(b.score||0)-(a.score||0)||String(a.title).localeCompare(String(b.title)))}};
  const kindTile=(label,k,extra)=>{const s=seen.filter(x=>kindMatch(x.kind,k)&&!isAdultTitle(x)),c=by(s,"completed");regTile("kind:"+k,label+" ("+s.length+")",s);return tile(label,c,`completed · ${s.length} seen${extra||""}`,"",s.length?"kind:"+k:"")};
  regTile("kind:other","Other animation ("+other.length+")",other);
  $("#band").innerHTML=
    tile("Completed",done.length,`finished every season · ${seasonsW} seasons watched`,"lead")+
    tile("Seen · all",seen.length,[`${by(seen,"unfinished")} unfinished`,`${by(seen,"dropped")} dropped`,prog?`${prog} in progress`:""].filter(Boolean).join(" · "),"lead")+
    kindTile("Anime","anime")+
    kindTile("Donghua","donghua")+
    kindTile("Cartoons","cartoon")+
    tile("Other animation",other.filter(x=>x.status==="completed").length,`completed · ${other.length} seen`,"",other.length?"kind:other":"")+
    `<div class="hist" aria-label="Score distribution">
      <div class="histhead"><span class="k lbl">${distMode==="fan"?"Fan score distribution":"Your score distribution"}</span><span class="histright">${distMean!=null?`<span class="histmean">mean ${distMean.toFixed(2)}</span>`:""}${fanScored.length?`<span class="disttog"><button type="button" data-dist="mine" class="${distMode==="mine"?"on":""}">You</button><button type="button" data-dist="fan" class="${distMode==="fan"?"on":""}">Fans</button></span>`:""}</span></div>
      <div class="bars">${counts.map((c,i)=>`<button type="button" class="bar${c?" click":""}"${c?` data-bucket="${i+1}"`:""} title="${c} title(s)" aria-label="${c} title(s) rated ${i+1}"><span>${c||""}</span><b class="${c?"":"zero"}${distMode==="fan"?" fan":""}" style="height:${c?Math.max(4,c/max*58):2}px"></b></button>`).join("")}</div>
      <div class="axis">${counts.map((_,i)=>`<span>${i+1}</span>`).join("")}</div>
      ${distMode==="fan"?`<p class="help" style="margin:6px 2px 0;grid-column:1/-1">How many of your ${fanScored.length} community-scored shows sit at each fan rating 1–10.</p>`:""}
    </div>`+yearHist+cartoonHist;
}
let TASTE_SETS={};
let BAND_SETS={};
let BAND_YEAR_SETS={};
let BAND_TILE_SETS={};
/* Build a "completed by release year" histogram for a set of titles. Shared by the
   anime and cartoon charts. Adds year->titles entries into BAND_YEAR_SETS under
   o.prefix+year so the two charts never collide, and returns the chart HTML. */
function buildYearHist(doneY,o){
  const ymap={};doneY.forEach(x=>{const y=+x.year;(ymap[y]=ymap[y]||[]).push(x)});
  const ys=Object.keys(ymap).map(Number);
  if(!ys.length)return "";
  const minY=Math.min(...ys),maxY=Math.max(...ys),years=[];
  for(let y=minY;y<=maxY;y++)years.push(y);
  const yCounts=years.map(y=>(ymap[y]||[]).length), yMax=Math.max(1,...yCounts);
  const median=(a)=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
  const pickBest=(field)=>{
    const ys2=years.map(y=>{const v=(ymap[y]||[]).filter(x=>x[field]!=null);return {y:y,n:v.length,sum:v.reduce((t,x)=>t+x[field],0)};}).filter(s=>s.n>0);
    if(!ys2.length)return null;
    const allN=ys2.reduce((t,s)=>t+s.n,0), gMean=ys2.reduce((t,s)=>t+s.sum,0)/allN;
    const med=median(ys2.map(s=>s.n));
    const PRIOR=Math.max(3,med);
    const minPool=Math.max(3,Math.round(med*0.4));
    let best=null;
    for(let pool=minPool;pool>=1&&!best;pool--){
      ys2.forEach(s=>{if(s.n<pool)return;const w=(PRIOR*gMean+s.sum)/(PRIOR+s.n);
        if(!best||w>best.w||(w===best.w&&s.n>best.n))best={y:s.y,avg:s.sum/s.n,w:w,n:s.n};});
    }
    return best;
  };
  const bestMine=pickBest("score"), bestFan=pickBest("alScore");
  years.forEach(y=>{if(ymap[y])BAND_YEAR_SETS[o.prefix+y]={title:y+" "+o.noun+" you completed ("+ymap[y].length+")",items:[...ymap[y]].sort((a,b)=>(b.score||0)-(a.score||0)||String(a.title).localeCompare(String(b.title)))};});
  const n=years.length, twoD=n>8;
  const expand=lsGet(o.expKey)==="1"&&n>8;
  const per=38;
  const colStyle=expand?`grid-template-columns:repeat(${n},${per}px);width:${n*per}px`:`grid-template-columns:repeat(${n},1fr)`;
  const step=expand?1:(n<=8?1:n<=16?2:Math.ceil(n/8));
  const showNum=expand||n<=16;
  const canExpand=n>8;
  return `<div class="hist yhist" aria-label="${esc(o.aria)}">
    <div class="histhead"><span class="k lbl">${esc(o.title)}</span><span class="histright"><span class="histmean">${doneY.length} total</span>${canExpand?`<button type="button" class="yexp" ${o.expAttr}="${expand?0:1}">${expand?"Collapse":"Expand"}</button>`:""}</span></div>
    <div class="yscroll${expand?" on":""}">
      <div class="bars" style="${colStyle}">${years.map((y,i)=>{const c=yCounts[i];const bm=bestMine&&bestMine.y===y,bf=bestFan&&bestFan.y===y;const bc=(bm?" bestmine":"")+(bf?" bestfan":"");const tt=`${c} ${o.noun} · ${y}`+(bm?` · your best avg ${bestMine.avg.toFixed(1)}`:"")+(bf?` · fans' best avg ${bestFan.avg.toFixed(1)}`:"");return `<button type="button" class="bar${c?" click":""}"${c?` data-year="${o.prefix}${y}"`:""} title="${esc(tt)}" aria-label="${esc(tt)}"><span>${showNum?(c||""):""}</span><b class="${c?"":"zero"} yr${bc}" style="height:${c?Math.max(4,c/yMax*58):2}px"></b></button>`}).join("")}</div>
      <div class="axis" style="${colStyle}">${years.map((y,i)=>`<span>${(i%step===0||i===n-1)?("'"+String(y).slice(2)):""}</span>`).join("")}</div>
    </div>
    ${(bestMine||bestFan)?`<div class="ylegend">${bestMine?`<span class="yl"><i class="yl-mine"></i>Your top year ’${String(bestMine.y).slice(2)}</span>`:""}${bestFan?`<span class="yl"><i class="yl-fan"></i>Fans’ top year ’${String(bestFan.y).slice(2)}</span>`:""}</div>`:""}
    ${expand?`<p class="help" style="margin:6px 2px 0">Scroll sideways to see every year. Tap a bar for that year's ${o.noun}.</p>`:""}
  </div>`;
}
function renderTaste(){
  GFREQ=null; /* recompute genre rarity from the current library */
  const el=$("#taste");
  const src=(isExampleMode()?EXAMPLES:items()).filter(x=>!isAdultTitle(x)); /* hentai excluded from taste charts */
  const done=src.filter(x=>x.status==="completed");
  if(!src.length){el.innerHTML="";TASTE_SETS={};return}
  const hidden=lsGet("celarchive.tasteHidden")==="1";
  const avgOf=a=>a.length?a.reduce((t,x)=>t+x.score,0)/a.length:null;
  const f1=v=>v==null?"—":v.toFixed(1);
  const rated=done.filter(x=>x.score);
  const bySc=(a,b)=>(b.score||0)-(a.score||0)||String(a.title).localeCompare(String(b.title));
  const group=(arr,fn)=>{const m={};arr.forEach(x=>[].concat(fn(x)??[]).forEach(k=>{if(k==null||k==="")return;(m[k]=m[k]||{k,all:[],sc:[]}).all.push(x);if(x.score)m[k].sc.push(x)}));return Object.values(m)};
  const byCount=(a,b)=>b.all.length-a.all.length||(avgOf(b.sc)||0)-(avgOf(a.sc)||0);
  const minN=Math.max(3,Math.round(rated.length*0.03));
  const byAvg=l=>[...l].filter(x=>x.sc.length>=minN).sort((a,b)=>avgOf(b.sc)-avgOf(a.sc)||b.sc.length-a.sc.length)[0];
  const gl=group(done,x=>x.genres).sort(byCount);
  const dl=group(done,x=>x.demo).sort(byCount);
  const sl=group(done,x=>serializationOf(x)).filter(x=>x.k!=="other").sort(byCount);
  const kl=group(done,x=>x.kind).sort(byCount);
  const erl=group(done,x=>x.year?Math.floor(x.year/10)*10:null);
  const topG=gl[0],bestG=byAvg(gl),topD=dl[0],bestD=byAvg(dl),bestK=byAvg(kl)||kl[0];
  const topE=[...erl].sort(byCount)[0],favE=byAvg(erl);
  const yrl=group(done,x=>x.year?String(x.year):null);
  const yrRated=yrl.filter(x=>x.sc.length>=2);
  const topY=[...yrl].sort(byCount)[0];
  const bestY=[...yrRated].sort((a,b)=>avgOf(b.sc)-avgOf(a.sc)||b.sc.length-a.sc.length)[0];
  const worstY=[...yrRated].sort((a,b)=>avgOf(a.sc)-avgOf(b.sc)||b.sc.length-a.sc.length)[0];
  const mv=done.filter(x=>x.type==="Movie"),sr=done.filter(x=>x.type!=="Movie");
  const tens=rated.filter(x=>Math.round(x.score)===10).sort(bySc);
  const favs=src.filter(x=>x.favorite).sort(bySc);
  const oneWonders=done.filter(x=>x.type!=="Movie"&&seasonsOf(x).length<=1&&x.score>=9).sort(bySc);
  const multi=done.filter(x=>seasonsOf(x).length>=3).sort((a,b)=>seasonsOf(b).length-seasonsOf(a).length||bySc(a,b));
  const longest=[...done].sort((a,b)=>seasonsOf(b).length-seasonsOf(a).length)[0];
  const animeDone=done.filter(x=>x.kind==="anime"),cartoonDone=done.filter(x=>isCartoonKind(x.kind));
  const longestA=[...animeDone].sort((a,b)=>seasonsOf(b).length-seasonsOf(a).length)[0];
  const longestC=[...cartoonDone].sort((a,b)=>seasonsOf(b).length-seasonsOf(a).length)[0];
  const animeSeasoned=animeDone.filter(x=>seasonsOf(x).length>=2).sort((a,b)=>seasonsOf(b).length-seasonsOf(a).length);
  const cartoonSeasoned=cartoonDone.filter(x=>seasonsOf(x).length>=2).sort((a,b)=>seasonsOf(b).length-seasonsOf(a).length);
  const animeAvg=avgOf(animeDone.filter(x=>x.score)),cartoonAvg=avgOf(cartoonDone.filter(x=>x.score));
  const withYear=done.filter(x=>x.year).sort((a,b)=>a.year-b.year||bySc(a,b));
  const oldest=withYear[0],classics=withYear.filter(x=>x.year<2000);
  const withYearAnime=withYear.filter(x=>x.kind==="anime"),withYearCartoon=withYear.filter(x=>isCartoonKind(x.kind));
  const oldestA=withYearAnime[0],oldestC=withYearCartoon[0];
  const nowY=new Date().getFullYear();
  const recent=withYear.filter(x=>x.year>=nowY-3).sort((a,b)=>b.year-a.year||bySc(a,b));
  const unf=src.filter(x=>["unfinished","dropped","on_hold"].includes(x.status)).sort(bySc);
  const changed=src.filter(x=>(x.scoreHistory||[]).length).sort(bySc);
  const up=changed.filter(x=>x.score>x.scoreHistory.slice(-1)[0].score).length;
  const harsh=rated.filter(x=>x.score<=6).sort((a,b)=>a.score-b.score||String(a.title).localeCompare(b.title));
  const mean=avgOf(rated);
  const hi=rated.length?Math.round(rated.filter(x=>x.score>=8).length/rated.length*100):0;
  const lo=rated.length?Math.round(harsh.length/rated.length*100):0;
  const critic=mean==null?"—":mean>=8?"Generous":mean>=7?"Balanced":"Tough critic";
  const names=(l,n)=>l.length?esc(l.slice(0,n).map(x=>x.title).join(", "))+(l.length>n?` +${l.length-n} more`:""):"";
  const sets={};
  const card=(key,k,v,s,list,title,hero)=>{const on=!!(list&&list.length);if(on)sets[key]={title:title||k,items:list};
    return `<${on?`button type="button" data-set="${key}"`:"div"} class="tcard${hero?" hero":""}${on?" click":""}"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span>${on?`<span class="go" aria-hidden="true">${list.length} ›</span>`:""}</${on?"button":"div"}>`};
  const cards=[
    topG?card("g1","Most watched genre",esc(topG.k),`${topG.all.length} of ${done.length} watched · avg ${f1(avgOf(topG.sc))}`,[...topG.all].sort(bySc),`${topG.k}`,true):card("g1","Most watched genre","—","Add genres to see this"),
    topD?card("d1","Most watched demographic",esc(DEMO_LABEL[topD.k]),`${topD.all.length} of ${done.length} watched · avg ${f1(avgOf(topD.sc))}`,[...topD.all].sort(bySc),DEMO_LABEL[topD.k],true):card("d1","Most watched demographic","—","Set demographics to see this"),
    bestG?card("g2","Highest-rated genre",esc(bestG.k),`avg ${f1(avgOf(bestG.sc))} across ${bestG.sc.length} rated`,[...bestG.all].sort(bySc),`${bestG.k} · highest rated`):card("g2","Highest-rated genre","—","Needs a few more ratings"),
    bestK?card("k1","You rate highest",esc(KIND_LABEL[bestK.k]||"—"),kl.filter(x=>x.sc.length).map(x=>`${(KIND_LABEL[x.k]||"").split(" ")[0]} ${f1(avgOf(x.sc))}`).join(" · "),[...bestK.all].sort(bySc),KIND_LABEL[bestK.k]):card("k1","You rate highest","—",""),
    topE?card("e1","Most watched era",`${topE.k}s`,`${topE.all.length} titles · avg ${f1(avgOf(topE.sc))}`,[...topE.all].sort(bySc),`${topE.k}s · most watched`):card("e1","Most watched era","—","Add release years to see this"),
    favE?card("e2","Favorite era",`${favE.k}s`,`highest avg: ${f1(avgOf(favE.sc))} across ${favE.sc.length} rated${topE&&favE.k===topE.k?" · also your most watched":""}`,[...favE.all].sort(bySc),`${favE.k}s · favorite era`):card("e2","Favorite era","—","Needs a few more ratings"),
    topY?card("y1","Most-watched year",topY.k,`${topY.all.length} titles · avg ${f1(avgOf(topY.sc))}`,[...topY.all].sort(bySc),`${topY.k} · most watched`):card("y1","Most-watched year","—","Add release years to see this"),
    bestY?card("y2","Your best year",bestY.k,`avg ${f1(avgOf(bestY.sc))} across ${bestY.sc.length} rated`,[...bestY.all].sort(bySc),`${bestY.k} · your best batch`):card("y2","Your best year","—","Needs 2+ rated from one year"),
    worstY&&!(bestY&&worstY.k===bestY.k)?card("y3","Your worst year",worstY.k,`avg ${f1(avgOf(worstY.sc))} across ${worstY.sc.length} rated`,[...worstY.all].sort(bySc),`${worstY.k} · your weakest batch`):card("y3","Your worst year","—","Needs 2+ rated from one year"),
    card("m1","Series vs movies",`${sr.length} / ${mv.length}`,`series avg ${f1(avgOf(sr.filter(x=>x.score)))} · movies avg ${f1(avgOf(mv.filter(x=>x.score)))}`,[...mv].sort(bySc),"Your movies"),
    card("t10","Masterpieces",tens.length,tens.length?names(tens,3):"No 10s yet",tens,"Your 10/10s"),
    longestA&&seasonsOf(longestA).length>1?card("longa","Longest anime",esc(longestA.title),`${seasonsOf(longestA).length} seasons · ${animeDone.filter(x=>seasonsOf(x).length>=3).length} anime with 3+`,animeSeasoned.length?animeSeasoned:[longestA],"Anime by season count"):card("longa","Longest anime","—","Add anime season counts"),
    longestC&&seasonsOf(longestC).length>1?card("longc","Longest cartoon",esc(longestC.title),`${seasonsOf(longestC).length} seasons · ${cartoonDone.filter(x=>seasonsOf(x).length>=3).length} cartoons with 3+`,cartoonSeasoned.length?cartoonSeasoned:[longestC],"Cartoons by season count"):card("longc","Longest cartoon","—","Add cartoon season counts"),
    card("cva","Cartoon vs anime",`${cartoonDone.length} vs ${animeDone.length}`,`cartoon avg ${f1(cartoonAvg)} · anime avg ${f1(animeAvg)}`,[...cartoonDone,...animeDone].sort(bySc),"Your cartoons & anime"),
    oldestA?card("olda","Oldest anime classic",esc(oldestA.title),`${oldestA.year} · ${withYearAnime.filter(x=>x.year<2000).length} from before 2000`,withYearAnime,"Oldest anime you've watched"):card("olda","Oldest anime classic","—","Add anime with release years"),
    oldestC?card("oldc","Oldest cartoon",esc(oldestC.title),`${oldestC.year} · ${withYearCartoon.filter(x=>x.year<2000).length} from before 2000`,withYearCartoon,"Oldest cartoons you've watched"):card("oldc","Oldest cartoon","—","Add cartoons with release years"),
    card("rec","Keeping up",recent.length,`titles released ${nowY-3}–${nowY}`,recent,`Released ${nowY-3}–${nowY}`)
  ].join("");
  const raterHTML=raterPanelHTML(rated.filter(x=>x.alScore!=null&&x.score));
  // Two ways to count genres:
  //  • "all"  — a show tagged Action+Drama counts under BOTH (totals exceed library size)
  //  • "main" — each show counts once, under its single main genre (no double-counting)
  const glMain=group(done,x=>mainGenreOf(x)).sort(byCount);
  const genreMode=(lsGet("celarchive.genreMode")==="main")?"main":"all";
  const genreExpand=lsGet("celarchive.genreExpand")==="1";
  const glActive=(genreMode==="main")?glMain:gl;
  const gPrefix=(genreMode==="main")?"bgm:":"bg:";
  const GCOLLAPSE=10;
  const gShown=genreExpand?glActive:glActive.slice(0,GCOLLAPSE);
  const maxC=Math.max(1,...glActive.map(x=>x.all.length));
  // register click-sets for EVERY genre in both modes so popups work in either view
  gl.forEach(x=>{sets["bg:"+x.k]={title:x.k,items:[...x.all].sort(bySc)}});
  glMain.forEach(x=>{sets["bgm:"+x.k]={title:x.k+" · main genre",items:[...x.all].sort(bySc)}});
  dl.forEach(x=>{sets["bd:"+x.k]={title:DEMO_LABEL[x.k],items:[...x.all].sort(bySc)}});
  sl.forEach(x=>{sets["bs:"+x.k]={title:(SERIAL_BY_K[x.k]&&SERIAL_BY_K[x.k].label)||x.k,items:[...x.all].sort(bySc)}});
  // Recent genre chart uses the 20 most recently added titles (createdAt), with
  // updatedAt as a compatibility fallback for older library entries.
  const recentlyAdded=[...src].sort((a,b)=>(Number(b.createdAt)||Number(b.updatedAt)||0)-(Number(a.createdAt)||Number(a.updatedAt)||0)).slice(0,20);
  const recentGenreMap={};
  recentlyAdded.forEach(it=>(it.genres||[]).forEach(g=>{
    if(!g)return;
    if(!recentGenreMap[g])recentGenreMap[g]={k:g,n:0,items:[]};
    recentGenreMap[g].n++;recentGenreMap[g].items.push(it);
  }));
  const recentGenres=Object.values(recentGenreMap).sort((a,b)=>b.n-a.n||a.k.localeCompare(b.k)).slice(0,8);
  const recentGenreMax=Math.max(1,...recentGenres.map(x=>x.n));
  recentGenres.forEach(x=>{sets["rg:"+x.k]={title:x.k+" · recently added",items:x.items}});
  const recentGenreBars=recentGenres.map(x=>`<button type="button" class="grow" data-set="${esc("rg:"+x.k)}" aria-label="Show recent titles tagged ${esc(x.k)}"><span class="gname">${esc(x.k)}</span><span class="gtrack"><b style="width:${x.n/recentGenreMax*100}%"></b></span><span class="gn">${x.n}</span><span class="ga">${Math.round(x.n/Math.max(1,recentlyAdded.length)*100)}%</span></button>`).join("");
  const bar=(key,name,n,mx,avg)=>`<button type="button" class="grow" data-set="${esc(key)}" aria-label="Show ${esc(name)} titles"><span class="gname">${esc(name)}</span><span class="gtrack"><b style="width:${n/mx*100}%"></b></span><span class="gn">${n}</span><span class="ga">${f1(avg)}</span></button>`;
  TASTE_SETS=sets;
  el.innerHTML=`<div class="thead"><h2>Your taste</h2><button type="button" class="linkbtn" data-terms="demographics">What do these terms mean?</button><button type="button" id="tasteTog" aria-expanded="${!hidden}">${hidden?"Show":"Hide"}</button></div>
    ${hidden?"":`<p class="help" style="margin:0">Tap any block or bar to see the shows behind it.</p>${raterHTML}<div class="tcards">${cards}</div>
    ${glActive.length?`<div class="gbars"><span class="k gkhead"><span>Genres you watch most</span><span class="gmodes"><button type="button" class="gmode${genreMode==="all"?" on":""}" data-gmode="all" title="A show counts under every genre it's tagged with">Every genre</button><button type="button" class="gmode${genreMode==="main"?" on":""}" data-gmode="main" title="Each show counts once, under its single main genre">Main only</button></span></span>
    <span class="k gksub"><span>${genreMode==="main"?"each show counted once · "+glActive.length+" genres":"shows tagged in each genre · "+glActive.length+" total"}</span><span>titles · avg</span></span>${gShown.map(x=>bar(gPrefix+x.k,x.k,x.all.length,maxC,avgOf(x.sc))).join("")}${glActive.length>GCOLLAPSE?`<button type="button" class="gmoreBtn" data-gexpand="${genreExpand?0:1}">${genreExpand?"Show fewer":"Show all "+glActive.length+" genres"}</button>`:""}</div>`:""}
    ${dl.length?`<div class="gbars"><span class="k"><span>Demographics you watch</span><span>titles · avg</span></span>${dl.map(x=>bar("bd:"+x.k,DEMO_LABEL[x.k],x.all.length,dl[0].all.length,avgOf(x.sc))).join("")}</div>`:""}
    ${sl.length?`<div class="gbars"><span class="k"><span>Serializations you watch</span><span>titles · avg</span></span>${sl.map(x=>bar("bs:"+x.k,(SERIAL_BY_K[x.k]&&SERIAL_BY_K[x.k].short)||x.k,x.all.length,sl[0].all.length,avgOf(x.sc))).join("")}</div>`:""}
    <div class="gbars"><span class="k"><span>Genres in your ${recentlyAdded.length} most recently added titles</span><span>titles · share of recent additions</span></span>${recentGenreBars||`<p class="help" style="margin:4px 0">Add genres to recent titles to build this chart.</p>`}</div>`}`;
  $("#tasteTog").onclick=()=>{lsSet("celarchive.tasteHidden",hidden?"0":"1");renderTaste()};
}
function openSet(key){const set=TASTE_SETS[key];if(set)openSetObj(set);}
function openSetObj(set){
  if(!set||!set.items||!set.items.length)return;
  openSheet(`<header><h2>${esc(set.title)}</h2><span class="mono" style="color:var(--muted);font-size:13px">${set.items.length} title${set.items.length===1?"":"s"}</span><button class="x" data-close aria-label="Close">×</button></header>
    <div class="body"><div class="dlist">${set.items.map(it=>`<button type="button" class="drow" data-id="${esc(it.id)}">
      ${it.poster?`<img src="${esc(it.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'dph'}))">`:`<span class="dph"></span>`}
      <span class="dt"><b>${it.favorite?`<span class="fav">♥</span> `:""}${esc(it.title)}</b><small>${[KIND_LABEL[it.kind],DEMO_LABEL[it.demo],it.type,it.year,it.status!=="completed"?ST_LABEL[it.status]:""].filter(Boolean).map(esc).join(" · ")}</small></span>
      <span class="ds${it.score?"":" none"}">${it.score||"–"}</span></button>`).join("")}</div></div>
    <div class="foot-bar"><span class="sp help">Tap a show to open it.</span><button class="btn" data-close>Close</button></div>`,true);
  document.querySelector(".dlist").onclick=e=>{const b=e.target.closest("[data-id]");if(!b)return;const it=store.items.get(b.dataset.id);if(!it){toast("That’s an example card. Add your own titles to use this.");return}openEdit(it)};
}
$("#taste").addEventListener("click",e=>{
  const tm=e.target.closest("[data-terms]");if(tm){openTerms(tm.dataset.terms);return}
  const gm=e.target.closest("[data-gmode]");if(gm){lsSet("celarchive.genreMode",gm.dataset.gmode);renderTaste();return}
  const gx=e.target.closest("[data-gexpand]");if(gx){lsSet("celarchive.genreExpand",gx.dataset.gexpand);renderTaste();return}
  const b=e.target.closest("[data-set]");if(b)openSet(b.dataset.set);
});
function raterPanelHTML(pairs){
  const n=pairs.length;
  if(n<5) return `<div class="rater low"><div class="top"><span class="emoji">🧭</span><div><div class="title">Rater profile</div><div class="delta even">${n} of 5 needed</div></div></div><div class="desc">Open a few rated titles and tap <b>Find poster</b> (or add new ones) so Cel Archive can pull their AniList community scores. Once about 5 of your scored shows have a community score, your rating personality shows up here.</div></div>`;
  const deltas=pairs.map(x=>x.score-x.alScore);
  const avg=deltas.reduce((a,b)=>a+b,0)/n;
  const aboveN=deltas.filter(d=>d>0.25).length, belowN=deltas.filter(d=>d<-0.25).length;
  const within1=deltas.filter(d=>Math.abs(d)<=1).length;
  const agreePct=Math.round(within1/n*100), abovePct=Math.round(aboveN/n*100);
  const big=pairs.slice().sort((a,b)=>Math.abs(b.score-b.alScore)-Math.abs(a.score-a.alScore))[0];
  const bigD=big?(big.score-big.alScore):0;
  const contrarian=agreePct<45&&aboveN>=n*0.3&&belowN>=n*0.3;
  let emoji,title,desc,dir;
  if(contrarian){emoji="🎭";title="Contrarian streak";dir="even";desc="Your scores swing hard from the consensus in both directions — you love what others shrug at, and shrug at what others love. Hard to predict, and proud of it.";}
  else if(avg>=1.2){emoji="🌟";title="Easy to please";dir="up";desc="A generous grader — your scores sit well above the community on most titles. You watch to enjoy, not to nitpick.";}
  else if(avg>=0.5){emoji="🫶";title="Soft touch";dir="up";desc="You lean a little kinder than the crowd. You find more to like than most, and rarely tear a show apart.";}
  else if(avg>=0.15){emoji="😊";title="Warm grader";dir="up";desc="A touch warmer than the community — you give shows the benefit of the doubt more often than not.";}
  else if(avg>-0.15){emoji="🎯";title="In tune with the crowd";dir="even";desc="Your scores track the community almost exactly — a reliable barometer of what's actually good.";}
  else if(avg>-0.5){emoji="🤔";title="Slightly tough";dir="down";desc="A touch tougher than the community — you need a little more before you hand out a high score.";}
  else if(avg>-1.2){emoji="🧐";title="Tough grader";dir="down";desc="You hold shows to a higher bar than most. Hype doesn't move you much — a title has to earn its score.";}
  else {emoji="🔪";title="Harsh critic";dir="down";desc="You rate well below the crowd. Popular favorites often leave you cold, and a high score from you really means something.";}
  const pos=contrarian?50:Math.max(5,Math.min(95,(avg+2)/4*100));
  const dstr=(avg>=0?"+":"")+avg.toFixed(2);
  return `<div class="rater"><div class="top"><span class="emoji">${emoji}</span><div><div class="title">${esc(title)}</div><div class="delta ${dir}">${dstr} avg vs community · ${n} compared</div></div></div>
    <div class="desc">${desc}</div>
    <div class="meter"><span class="mk" style="left:${pos}%"></span></div>
    <div class="mlbls"><span>Harsh critic</span><span>In tune</span><span>Generous</span></div>
    <div class="rstats"><div class="rstat"><div class="n">${agreePct}%</div><div class="c">within ±1 of crowd</div></div><div class="rstat"><div class="n">${abovePct}%</div><div class="c">rated above crowd</div></div><div class="rstat"><div class="n">${(bigD>=0?"+":"")+bigD.toFixed(1)}</div><div class="c">biggest gap</div></div></div></div>`;
}
function renderRail(){
  const src=isExampleMode()?EXAMPLES:items().filter(x=>!x.hidden);
  const hiddenN=isExampleMode()?0:items().filter(x=>x.hidden).length;
  if(state.status==="review"&&!src.some(x=>x.needsReview))state.status="all";
  if(state.status==="hidden"&&!hiddenN)state.status="all";
  const cS=k=>src.filter(x=>x.status===k).length;
  const cK=k=>src.filter(x=>x.kind===k).length;
  const cSub=s=>src.filter(x=>x.kind==="cartoon"&&x.sub===s).length;
  const favN=src.filter(x=>x.favorite).length;
  const reviewN=src.filter(x=>x.needsReview).length;
  const films=src.filter(isMovie).length, tvN=src.length-films;
  const allActive=state.status==="all"&&!state.kind&&!state.format;
  const it=(axis,val,label,n,pressed,dot)=>`<button class="railItem" data-axis="${axis}" data-val="${val}" aria-pressed="${pressed}">${dot?`<span class="rdot" style="background:${dot}"></span>`:""}<span class="rlabel">${esc(label)}</span><span class="rn">${n}</span></button>`;
  let kinds=KINDS.filter(k=>cK(k.k)>0);
  if(!kinds.length)kinds=KINDS.slice(0,4);
  const sec=(label,body)=>`<div class="railSec"><div class="railLbl">${label}</div>${body}</div>`;
  $("#rail").innerHTML=
    sec("Library",
      it("reset","all","All",src.length,allActive)+
      it("fav","fav","Favorites",favN,state.status==="fav")+
      (reviewN?it("review","review","Needs review",reviewN,state.status==="review"):""))+
    sec("By type",kinds.map(k=>it("kind",k.k,k.label.split(" ")[0],cK(k.k),state.kind===k.k)).join(""))+
    sec("By format",
      it("format","tv","TV & series",tvN,state.format==="tv")+
      it("format","film","Films",films,state.format==="film"))+
    sec("By status",STATUSES.map(s=>it("status",s.k,s.label,cS(s.k),state.status===s.k,`var(--st-${s.k})`)).join(""))+
    (hiddenN?sec("",`<button class="railItem" data-axis="hidden" data-val="hidden" aria-pressed="${state.status==="hidden"}"><span class="rlabel">Hidden</span></button>`):"");
  /* cartoon subcategory bubbles — below the bar, only when Cartoon is selected */
  const sb=$("#subBubbles");
  if(sb){
    const subs=CARTOON_SUBS.filter(s=>cSub(s.k)>0);
    if(state.kind==="cartoon"&&subs.length){
      sb.hidden=false;
      sb.innerHTML=`<span class="sblead">Cartoon type ·</span>`+
        subs.map(s=>`<button class="bubble" data-axis="sub" data-val="${s.k}" aria-pressed="${state.sub===s.k}"><span>${esc(s.label)}</span><span class="bn">${cSub(s.k)}</span></button>`).join("");
    } else { sb.hidden=true; sb.innerHTML=""; }
  }
}
function renderSelects(){
  const src=items();
  const dsel=$("#fdemo");dsel.innerHTML=`<option value="">All</option>`+DEMOS.map(x=>`<option value="${x.k}">${x.label}</option>`).join("");dsel.value=state.demo;
  $("#frating").value=state.rating;
  const ff=$("#ffan");if(ff)ff.value=state.fan;
  const g=$("#fgenre");
  const used=new Set();src.forEach(x=>(x.genres||[]).forEach(z=>used.add(z)));
  const list=[...new Set([...GENRES.filter(x=>used.has(x)),...[...used].sort()])];
  g.innerHTML=`<option value="">All genres</option>`+(list.length?list:GENRES).map(x=>`<option>${esc(x)}</option>`).join("");
  g.value=state.genre;
  const yy=$("#fyear");
  if(yy){
    const years=[...new Set(src.map(x=>x.year).filter(v=>v!=null))].sort((a,b)=>b-a);
    const hasNoYear=src.some(x=>x.year==null);
    yy.innerHTML=`<option value="">All years</option>`+years.map(y=>`<option value="${y}">${y}</option>`).join("")+(hasNoYear?`<option value="none">No year set</option>`:"");
    yy.value=state.year;
  }
}
function posterGrad(seed){let s=String(seed||""),h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;const a=200+(h%150),b=a+34;return `linear-gradient(150deg,hsl(${a} 45% 30%),hsl(${b} 55% 44%))`}
function aoBase(k){return k?String(k).split("#")[0]:null}
function aotyYearsFor(id){const m=getAoty();const ys=[];Object.keys(m).forEach(y=>{if(aoBase((m[y]["Anime of the Year"]||{}).w)===String(id))ys.push(+y)});return ys.sort((a,b)=>a-b);}
function aotySilverYearsFor(id){const m=getAoty();const ys=[];Object.keys(m).forEach(y=>{if(aoBase((m[y]["Anime of the Year"]||{}).r)===String(id))ys.push(+y)});return ys.sort((a,b)=>a-b);}
const AW_SHORT={"Film of the Year":"Best Film"};
function awardChipsFor(id){const m=getAoty();const valid={};CR_CATS.forEach(c=>{if(c.k!=="Anime of the Year")valid[c.k]=1});const out=[];Object.keys(m).forEach(y=>{const yo=m[y]||{};Object.keys(yo).forEach(cat=>{if(!valid[cat])return;const v=yo[cat]||{};if(aoBase(v.w)===String(id))out.push({cat,year:+y})})});out.sort((a,b)=>b.year-a.year||a.cat.localeCompare(b.cat));return out;}
function isAdultTitle(it){return !!(it&&(it.isAdult===true||(it.genres||[]).some(function(g){return /^\s*hentai\s*$/i.test(String(g))})));}
/* ---- season trajectory: read each season's effect-on-rating (−3…+3) and
   summarize how the show evolved across seasons. Returns a chip spec or null. ---- */
function trajSpark(eff){
  return `<span class="spark">${eff.slice(0,6).map(e=>{const h=Math.round(5+((Math.max(-3,Math.min(3,e))+3)/6)*11);return `<i style="height:${h}px"></i>`}).join("")}</span>`;
}
function fmtEff(v){return v>0?("+"+v):v<0?("−"+Math.abs(v)):"±0";}
function seasonTrajectory(it){
  if(!it)return null;
  const ss=Array.isArray(it.seasons)?it.seasons:[];
  if(ss.length<2)return null;
  const sorted=[...ss].sort((a,b)=>(a.n||0)-(b.n||0));
  const eff=sorted.map(s=>(typeof s.effect==="number"?s.effect:0));
  if(!eff.some(e=>e!==0))return null; /* no season effects recorded */
  const later=eff.slice(1), laterSum=later.reduce((a,b)=>a+b,0);
  const firstEff=eff[0], lastEff=eff[eff.length-1], net=eff.reduce((a,b)=>a+b,0);
  const maxLater=later.length?Math.max(...later):0, minLater=later.length?Math.min(...later):0;
  const firstNZLater=later.find(e=>e!==0)||0;
  const spark=trajSpark(eff);
  let r;
  if(later.every(e=>e===0)){
    if(firstEff>0)r={cls:"hold",icon:"➡️",label:"held the bar",val:null,desc:"A strong start that later seasons held — not a decline."};
    else return null;
  } else if(minLater>=0 && laterSum>0){
    r={cls:"up",icon:"📈",label:"got better",val:net,desc:"Got better as the seasons went ("+fmtEff(net)+" overall)."};
  } else if(firstEff>0 && maxLater<=0 && minLater<0 && laterSum>=-2){
    r={cls:"peak",icon:"⛰️",label:"peaked at S1",val:laterSum,desc:"Peaked early; a mild slip after ("+fmtEff(laterSum)+"), still strong."};
  } else if(maxLater<=0 && laterSum<0){
    r={cls:"down",icon:"📉",label:"fell off",val:net,desc:"Fell off as the seasons went ("+fmtEff(net)+" overall)."};
  } else if(maxLater>0 && minLater<0 && firstNZLater<0 && lastEff>0){
    r={cls:"up",icon:"↩️",label:"bounced back",val:net,desc:"Dipped, then recovered to end strong ("+fmtEff(net)+")."};
  } else {
    r={cls:"mixed",icon:"🎢",label:"up & down",val:net,desc:"Swung both ways across the seasons ("+fmtEff(net)+" net)."};
  }
  return Object.assign(r,{spark});
}
function trajChipHTML(it){
  const tj=seasonTrajectory(it);if(!tj)return "";
  return `<div class="trajrow"><span class="traj ${tj.cls}" title="${esc(tj.desc)}">${tj.spark}<span class="ti">${tj.icon}</span>${tj.val!=null?`<span class="v">${fmtEff(tj.val)}</span> · `:""}${esc(tj.label)}</span></div>`;
}
function cardHTML(it){
  const st=it.status||"plan";
  const aoYears=it._example?[]:aotyYearsFor(it.id);
  const awChips=it._example?[]:awardChipsFor(it.id);
  const ss=seasonsOf(it),sw=ss.filter(s=>s.watched).length;
  const kindShort=(it.kind==="cartoon"&&it.sub&&SUB_LABEL[it.sub])?SUB_LABEL[it.sub]:(KIND_LABEL[it.kind]||"").split(" ")[0];
  const meta=[kindShort,it.type,it.year].filter(Boolean).map(esc).join(" · ");
  const sTxt=isMovie(it)?"":(ss.length?(st==="completed"?`${ss.length}S`:`${sw}/${ss.length}S`):"");
  const metaLine=[meta,sTxt].filter(Boolean).join(" · ");
  return `<article class="card${it._example?" example":""}" style="--st:var(--st-${st})" data-id="${esc(it.id)}" tabindex="0" role="button" aria-label="${esc(it.title)}, open details">
    <div class="posterbox">
      <div class="pfallback" style="background:${posterGrad(it.id||it.title)}"></div>
      ${it.poster?`<img class="cposter" src="${esc(it.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('.card').classList.add('noimg')">`:``}
      <span class="medal${it.score?"":" none"}">${it.score||"–"}</span>
      ${(!it._example&&it.alScore!=null)?(it.score?(()=>{const dd=it.score-it.alScore,even=Math.abs(dd)<0.25,cls=even?"even":(dd>0?"up":"down"),ar=even?"≈":(dd>0?"▲":"▼");return `<span class="commdelta ${cls}" title="Community ${it.alScore.toFixed(1)} · you ${it.score}">${ar} ${even?"0":(dd>0?"+":"")+dd.toFixed(1)}</span>`;})():`<span class="commdelta comm" title="Community score · you haven't rated this yet">☆ ${it.alScore.toFixed(1)}</span>`):""}
      ${aoYears.length?`<span class="aotybadge" title="Your Anime of the Year">🏆 ${aoYears.join(", ")}</span>`:""}
      ${it._example?`<span class="example-tag">Example</span>`:""}
      ${it.needsReview?`<span class="rvwbadge">Needs review</span>`:""}
      ${(!it._example&&it.id===getRecentFinish())?`<span class="recentbadge">✨ Just finished</span>`:""}
    </div>
    <div class="cardfoot">
      <div class="ptitle">${esc(it.title)}</div>
      ${pubStickers(it)}
      ${awChips.length?`<div class="awchips">${awChips.map(a=>`<span class="awchip">${esc((AW_SHORT[a.cat]||a.cat)+" ’"+String(a.year).slice(-2))}</span>`).join("")}</div>`:""}
      <div class="cfrow">
        <span class="stchip">${esc(ST_LABEL[st]||st)}</span>
        <span class="cmeta">${metaLine||"&nbsp;"}</span>
      </div>
      ${it._example?"":trajChipHTML(it)}
      ${it._example?"":(()=>{
        const em=emoList(it), hasTake=!!it.review;
        const tags=
          (hasTake?`<span class="taketag note" title="You wrote a review / hot take">📝</span>`:"")+
          (em.length?`<span class="taketag emo" title="${esc(em.map(o=>o.l).join(", "))}">${em.map(o=>`<i>${o.e}</i>`).join("")}</span>`:"");
        const note=it.tempNote?`<span class="taketag tnote" title="${esc(it.tempNote)}"><i class="pin">📌</i><span class="tnx">${esc(it.tempNote)}</span></span>`:"";
        const acts=
          `<button class="favbtn2" data-fav="${esc(it.id)}" aria-pressed="${!!it.favorite}" aria-label="${it.favorite?"Remove from":"Add to"} favorites">${it.favorite?"♥":"♡"}</button>`+
          (st==="watching"?`<button class="plus" data-done="${esc(it.id)}" aria-label="Mark ${esc(it.title)} as finished">✓ Finish</button>`:"")+
          (st==="completed"&&it.kind==="anime"?`<button class="recentbtn${it.id===getRecentFinish()?" on":""}" data-recent="${esc(it.id)}" aria-pressed="${it.id===getRecentFinish()}" title="${it.id===getRecentFinish()?"Just finished — tap to undo":"Mark as just finished"}">✨</button>`:"");
        return (tags?`<div class="cardtags">${tags}</div>`:"")+
          note+
          `<div class="cardacts">${acts}</div>`;
      })()}
    </div>
  </article>`;
}
const PAGE_SIZE=500;let shownCount=PAGE_SIZE,lastViewKey="";
/* ---------- Anime Awards: your personal picks vs Crunchyroll's official winners, by release year ----------
   Crunchyroll has no public API for awards, so this is a hand-curated list keyed by the anime's year
   (each ceremony honors the prior year's titles). Edit CR_AWARDS to add/fix a winner — one line each. */
const CR_CATS=[
  {k:"Anime of the Year",f:null},
  {k:"Film of the Year",f:u=>u.movie}
];
const CR_AWARDS={
  2016:{"Anime of the Year":"Yuri!!! on Ice","Best Action":"Mob Psycho 100","Best Comedy":"Haven't You Heard? I'm Sakamoto","Best Drama":"Erased"},
  2017:{"Anime of the Year":"Made in Abyss","Film of the Year":"Your Name","Best Action":"My Hero Academia Season 2","Best Comedy":"Miss Kobayashi's Dragon Maid","Best Drama":"The Ancient Magus' Bride"},
  2018:{"Anime of the Year":"Devilman Crybaby","Film of the Year":"My Hero Academia: Two Heroes"},
  2019:{"Anime of the Year":"Demon Slayer: Kimetsu no Yaiba","Best Comedy":"Kaguya-sama: Love Is War","Best Drama":"Vinland Saga"},
  2020:{"Anime of the Year":"Jujutsu Kaisen","Best Comedy":"Kaguya-sama: Love Is War Season 2","Best Drama":"Fruits Basket Season 2"},
  2021:{"Anime of the Year":"Attack on Titan: The Final Season Part 1","Film of the Year":"Demon Slayer: Mugen Train","Best Action":"Jujutsu Kaisen","Best Comedy":"Komi Can't Communicate","Best Drama":"To Your Eternity","Best Romance":"Horimiya"},
  2022:{"Anime of the Year":"Cyberpunk: Edgerunners","Film of the Year":"Jujutsu Kaisen 0","Best Action":"Demon Slayer: Entertainment District Arc","Best Comedy":"Spy × Family","Best Drama":"Attack on Titan: The Final Season Part 2","Best Romance":"Kaguya-sama: Love Is War – Ultra Romantic"},
  2023:{"Anime of the Year":"Jujutsu Kaisen Season 2","Film of the Year":"Suzume","Best Action":"Jujutsu Kaisen Season 2","Best Comedy":"Spy × Family Season 2","Best Drama":"Attack on Titan: The Final Chapters","Best Romance":"Horimiya: The Missing Pieces"},
  2024:{"Anime of the Year":"Solo Leveling","Film of the Year":"Look Back","Best Action":"Solo Leveling","Best Comedy":"Mashle: Magic and Muscles Season 2","Best Drama":"Frieren: Beyond Journey's End","Best Romance":"Blue Box"},
  2025:{"Anime of the Year":"My Hero Academia: Final Season","Film of the Year":"Demon Slayer: Infinity Castle","Best Action":"Solo Leveling: Arise from the Shadow","Best Comedy":"Dandadan Season 2","Best Drama":"The Apothecary Diaries Season 2","Best Romance":"The Fragrant Flower Blooms with Dignity"}
};
/* normalize storage: {year:{category:{w:winnerKey, r:runnerUpKey}}} — migrates legacy string forms */
function getAoty(){try{const raw=JSON.parse(lsGet("celarchive.aoty")||"{}")||{};const out={};
  Object.keys(raw).forEach(y=>{let yo=raw[y];if(typeof yo==="string")yo={"Anime of the Year":yo};const cat={};
    Object.keys(yo||{}).forEach(c=>{const v=yo[c];cat[c]=(typeof v==="string")?{w:v}:(v||{})});out[y]=cat;});
  return out;}catch(e){return {}}}
function setAwardPick(y,cat,slot,key){const m=getAoty();m[y]=m[y]||{};m[y][cat]=m[y][cat]||{};
  const other=slot==="w"?"r":"w";
  if(key){m[y][cat][slot]=key;if(m[y][cat][other]===key)delete m[y][cat][other];}else delete m[y][cat][slot];
  if(!m[y][cat].w&&!m[y][cat].r)delete m[y][cat];
  if(!Object.keys(m[y]).length)delete m[y];
  lsSet("celarchive.aoty",JSON.stringify(m));}
let aotyOpenY=null,aotyCat="Anime of the Year",aotyPicking=false;
function awColor(s){let h=0;s=String(s||"");for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))%360;return `linear-gradient(135deg,hsl(${h},42%,30%),hsl(${(h+42)%360},42%,17%))`;}
function awNorm(s){return String(s||"").toLowerCase().replace(/[^a-z0-9]+/g,"");}
/* Map an air date (year,month) to the Crunchyroll AWARDS year (its ceremony edition's bucket).
   Normally the awards year = the air year. The one exception is the schedule shift for the 9th
   Awards, whose eligibility ran ~Sept 2023–Dec 2024 — so late-2023 premieres (e.g. Frieren,
   which debuted end of Sept 2023) competed against 2024 anime (e.g. Solo Leveling). We need the
   air MONTH to tell those apart; without a month a late-2023 show stays in 2023 until AniList fills it. */
function editionYearFor(year,month){if(year===2023&&month&&month>=9)return 2024;return year;}
function getStacked(){try{return JSON.parse(lsGet("celarchive.stacked")||"{}")||{}}catch(e){return {}}}
function toggleStacked(y){const m=getStacked();if(m[y])delete m[y];else m[y]=true;lsSet("celarchive.stacked",JSON.stringify(m));}
function awardUnits(pool){
  const units=[];
  pool.forEach(x=>{
    const al=x.alSeasons||[];
    const segs=(x.seasons||[]).map((s,i)=>({n:s.n||i+1,year:s.year!=null?s.year:((al[i]&&al[i].year)||null),month:s.month!=null?s.month:((al[i]&&al[i].month)||null)})).filter(s=>s.year);
    const base={genres:x.genres||[],movie:isMovie(x),score:x.score,id:x.id,poster:x.poster||null,baseTitle:x.title};
    if(segs.length){const multi=segs.length>1;segs.forEach(s=>units.push(Object.assign({},base,{year:editionYearFor(s.year,s.month),airYear:s.year,key:x.id+"#"+s.n,label:multi?`${x.title} — Season ${s.n}`:x.title,seasonN:s.n})));}
    else if(x.year) units.push(Object.assign({},base,{year:editionYearFor(x.year,x.month),airYear:x.year,key:x.id+"#0",label:x.title}));
  });
  return units;
}
function awCandsFor(year,cat){
  const pool=(isExampleMode()?EXAMPLES:items().filter(x=>!x.hidden));
  const u=awardUnits(pool).filter(x=>x.year===+year);
  const def=CR_CATS.find(c=>c.k===cat);
  return (def&&def.f?u.filter(def.f):u).slice().sort((a,b)=>(b.score||0)-(a.score||0)||String(a.label).localeCompare(String(b.label)));
}
function renderAoty(){
  const el=$("#aoty"); if(!el)return;
  const pool=(isExampleMode()?EXAMPLES:items().filter(x=>!x.hidden));
  const units=awardUnits(pool);
  const byYear={}; units.forEach(u=>{(byYear[u.year]=byYear[u.year]||[]).push(u)});
  const years=[...new Set([...Object.keys(byYear).map(Number),...Object.keys(CR_AWARDS).map(Number)])].sort((a,b)=>b-a);
  if(!years.length){ el.innerHTML=""; return; }
  const crown=getAoty();
  const bySc=(a,b)=>(b.score||0)-(a.score||0)||String(a.label).localeCompare(String(b.label));
  const userYears=Object.keys(byYear).map(Number).sort((a,b)=>b-a);
  if(aotyOpenY==null||!years.includes(+aotyOpenY))aotyOpenY=(userYears.length?userYears[0]:years[0]);
  const openY=+aotyOpenY;
  // scoreboard across all years (based on your AOTY winner)
  let troph=0,agree=0,rogue=0;
  years.forEach(y=>{
    const w=((crown[y]||{})["Anime of the Year"]||{}).w; if(w)troph++;
    const crA=(CR_AWARDS[y]||{})["Anime of the Year"];
    if(w&&crA){const u=(byYear[y]||[]).find(x=>x.key===w);if(u){const nb=awNorm(u.baseTitle),nc=awNorm(crA);(nb&&nc&&(nb.includes(nc)||nc.includes(nb)))?agree++:rogue++;}}
  });
  const cr=CR_AWARDS[openY]||{}, myU=byYear[openY]||[];
  const avail=CR_CATS.filter(cat=>{const c=cat.f?myU.filter(cat.f):myU;return (cr[cat.k]||c.length)});
  if(!avail.find(c=>c.k===aotyCat))aotyCat=(avail[0]&&avail[0].k)||"Anime of the Year";
  const catDef=CR_CATS.find(c=>c.k===aotyCat)||CR_CATS[0];
  const cands=(catDef.f?myU.filter(catDef.f):myU).slice().sort(bySc);
  const wKey=((crown[openY]||{})[aotyCat]||{}).w;
  const mine=wKey&&cands.find(u=>u.key===wKey);
  const crWin=cr[aotyCat]||null;
  const chips=avail.map(cat=>{const pk=(crown[openY]||{})[cat.k]||{};return `<button type="button" class="aw-chip${cat.k===aotyCat?" on":""}" data-awchip="${esc(cat.k)}">${pk.w?"🏆 ":""}${esc(cat.k)}</button>`}).join("");
  const tile=u=>{
    const isW=wKey===u.key;
    const pic=u.poster?`background-image:url('${esc(u.poster)}');background-size:cover;background-position:center`:awColor(u.label).replace(/^/,"background:");
    const ini=esc(String(u.label).slice(0,24));
    const mark=isW?`<span class="aw-crn">🏆</span>`:"";
    return `<button type="button" class="aw-nom${isW?" win":""}" data-awy="${openY}" data-awcat="${esc(aotyCat)}" data-awkey="${esc(u.key)}"><span class="aw-pic" style="${pic}">${mark}${u.score?`<span class="aw-sc">${u.score}</span>`:""}${u.poster?"":`<span class="aw-ini">${ini}</span>`}</span><span class="aw-nm">${esc(u.label)}</span></button>`;
  };
  let verdict;
  if(openY>=2016&&crWin){
    const agreed=mine&&(()=>{const nb=awNorm(mine.baseTitle),nc=awNorm(crWin);return nb&&(nb.includes(nc)||nc.includes(nb))})();
    const badge=!mine?`<span class="aw-badge wait">no pick yet</span>`:(agreed?`<span class="aw-badge agree">🤝 Agreed</span>`:`<span class="aw-badge rogue">🔥 Went rogue</span>`);
    verdict=`<div class="aw-verdict"><span class="aw-vcr"><b>Crunchyroll</b> ${esc(crWin)}</span>${badge}</div>`;
  } else {
    const badge=mine?`<span class="aw-badge yours">🏆 Your call</span>`:`<span class="aw-badge wait">no pick yet</span>`;
    verdict=`<div class="aw-verdict"><span class="aw-vcr none"><b>Crunchyroll</b> ${openY<2016?"wasn’t around yet":"—"}</span>${badge}</div>`;
  }
  const isStacked=!!getStacked()[openY];
  const note=openY<2016?"Before the Crunchyroll era · your retro canon":(openY===2024?"Crunchyroll 9th Awards · eligibility Sept 2023–Dec 2024":`Crunchyroll Anime Awards · early ${openY+1}`);
  const lead=mine?`Your winner: <b>${esc(mine.label)}</b> 🏆`:`No winner crowned yet.`;
  const pickArea=aotyPicking
    ?(cands.length?`<div class="aw-noms">${cands.map(tile).join("")}</div><div class="aw-stfoot"><button type="button" class="btn sm aw-auto" data-awauto>⚡ Auto-crown my top-rated</button><button type="button" class="btn sm aw-clear" data-awpickdone>Done</button></div>`
      :`<div class="aw-empty">No ${esc(aotyCat.replace(/^Best /,"").toLowerCase())} titles logged for ${openY}.${crWin?" Add one to challenge Crunchyroll’s pick.":""}</div>`)
    :`<div class="aw-stfoot">${cands.length?`<button type="button" class="btn sm aw-pickbtn" data-awpick>${mine?"✎ Change winner":"🏆 Choose winner"}</button>`:`<span class="aw-empty" style="padding:8px 2px">No eligible titles logged for ${openY} yet.</span>`}${mine?`<button type="button" class="btn sm aw-clear" data-awy="${openY}" data-awcat="${esc(aotyCat)}" data-awkey="">Remove</button>`:""}</div>`;
  const stage=`<div class="aw-stage${isStacked?" stacked":""}">
    <div class="aw-styr"><span class="aoty-yr">${openY}</span>${isStacked?`<span class="aw-stacktag">🔥 Stacked year</span>`:""}<span class="aw-stnote">${note}</span><button type="button" class="aw-stackbtn${isStacked?" on":""}" data-awstack title="A year packed with great anime">${isStacked?"🔥 Stacked ✓":"🔥 Mark stacked"}</button></div>
    <div class="aw-chips">${chips}</div>
    <div class="aw-lead">${lead}</div>
    ${verdict}
    ${pickArea}
  </div>`;
  const stk=getStacked();
  const shelf=years.map(y=>{
    const w=((crown[y]||{})["Anime of the Year"]||{}).w;
    const u=w&&(byYear[y]||[]).find(x=>x.key===w);
    const label=u?esc(u.label):(y<2016?"pre-CR · yours":"open it →");
    return `<button type="button" class="aw-slot${w?" done":" empty"}${y===openY?" cur":""}${stk[y]?" stacked":""}" data-awshelf="${y}"><span class="aw-t">🏆${stk[y]?`<span class="aw-fire">🔥</span>`:""}</span><span class="aw-yy">${y}</span><span class="aw-wn">${label}</span></button>`;
  }).join("");
  el.innerHTML=`<div class="thead"><h2>Your Awards Night</h2></div>
    <p class="help" style="margin:0 0 10px">Host your own anime awards for every year you’ve logged — tap <b>Choose winner</b> to pick. Mark a year 🔥 <b>Stacked</b> when it was loaded with greatness. For 2016–2025 you’re up against Crunchyroll’s real winners; older years are yours alone.</p>
    <div class="aw-score"><span class="aw-chipstat"><b>${troph}</b> ${troph===1?"year":"years"} crowned</span><span class="aw-chipstat">vs CR <span class="g">🤝 ${agree}</span> <span class="r">🔥 ${rogue}</span></span></div>
    ${stage}
    <div class="shelflbl">Your trophy shelf</div>
    <div class="aw-shelf">${shelf}</div>`;
}
function render(){
  if(!store.loaded){$("#grid").innerHTML="";$("#emptySlot").innerHTML=`<div class="loading">Opening your library…</div>`;return}
  GFREQ=null; /* recompute genre rarity from the current library */
  if(state.status!=="hidden")hiddenUnlocked=false;
  renderBand();renderTaste();renderAoty();renderRail();renderSelects();
  const list=viewItems();
  $("#bannerSlot").innerHTML=isExampleMode()?`<div class="banner"><p><b>Your library is empty.</b> The three cards below are examples so you can see how entries look. Add a title, or paste your Google Doc list into Bulk import. Everything saves in this browser, so download a backup from More now and then.</p><button class="btn primary sm" id="bannerBulk">Bulk import</button></div>`:(state.status==="hidden"?`<div class="banner"><p><b>Hidden titles.</b> These stay out of the rest of your library. Open one and uncheck <b>“Hide from library”</b> in its editor to bring it back.</p></div>`:"");
  const vk=[state.status,state.q,state.kind,state.sub,state.format,state.genre,state.demo,state.rating,state.fan,state.year,state.sort,libView,shelfGroup,seeAll?seeAll.group+seeAll.value:""].join("|");
  if(vk!==lastViewKey){shownCount=PAGE_SIZE;lastViewKey=vk}
  /* view toggle chrome */
  const vgw=$("#vgroupWrap");if(vgw)vgw.hidden=(libView!=="shelves"||!!seeAll);
  const sgs=$("#shelfGroupSel");if(sgs)sgs.value=shelfGroup;
  $("#viewbar").querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("on",b.dataset.view===libView));
  const shelvesMode=libView==="shelves"&&!seeAll;
  $("#grid").hidden=shelvesMode;
  $("#shelves").hidden=!shelvesMode;
  if(shelvesMode){
    renderShelves(list);
    $("#moreSlot").innerHTML="";$("#seeallSlot").innerHTML="";
    $("#emptySlot").innerHTML=list.length?"":`<div class="empty">Nothing matches these filters.</div>`;
  }else{
    $("#seeallSlot").innerHTML=seeAll?`<div class="banner seeall"><p><b>${esc(seeAll.label||seeAll.value)}</b> — ${list.length} title${list.length===1?"":"s"}.</p><button class="btn sm" id="backAll">← Back to shelves</button></div>`:"";
    $("#grid").innerHTML=list.slice(0,shownCount).map(cardHTML).join("");
    const left=list.length-shownCount;
    $("#moreSlot").innerHTML=left>0?`<div class="more"><button type="button" class="btn" id="btnMore">Load ${Math.min(PAGE_SIZE,left)} more</button><span class="help">Showing ${shownCount} of ${list.length}</span></div>`:"";
    $("#emptySlot").innerHTML=list.length?"":`<div class="empty">${state.status==="fav"&&!state.q&&!state.kind&&!state.genre&&!state.demo?"No favorites yet. Tap the ♡ on any card to add one.":"Nothing matches these filters."}</div>`;
    const ba=$("#backAll");if(ba)ba.onclick=()=>{seeAll=null;render();};
  }
  const bb=$("#bannerBulk");if(bb)bb.onclick=openBulk;
  if(window.updateFilterChrome)window.updateFilterChrome();
  if(window.setRailH)window.setRailH();
}

function renderShelves(list){
  const groups=new Map();
  const statusOrder=["watching","unfinished","on_hold","completed","plan","dropped"];
  list.forEach(it=>{
    let key,label;
    if(shelfGroup==="status"){key=it.status||"plan";label=ST_LABEL[key]||key;}
    else{key=mainGenreOf(it);label=key;}
    if(!groups.has(key))groups.set(key,{label,items:[]});
    groups.get(key).items.push(it);
  });
  let entries=[...groups.entries()];
  if(shelfGroup==="status")entries.sort((a,b)=>statusOrder.indexOf(a[0])-statusOrder.indexOf(b[0]));
  else entries.sort((a,b)=>b[1].items.length-a[1].items.length||String(a[1].label).localeCompare(String(b[1].label)));
  $("#shelves").innerHTML=entries.map(([key,g])=>{
    const shown=g.items.slice(0,SHELF_CAP), more=g.items.length-shown.length;
    return `<section class="shelf"><div class="shelfhd"><span class="shelftitle">${esc(g.label)}</span><span class="shelfn">${g.items.length}</span>${more>0?`<button type="button" class="shelfsee" data-seeall="${esc(key)}">See all ${g.items.length} →</button>`:""}</div><div class="shelfrow">${shown.map(cardHTML).join("")}</div></section>`;
  }).join("")||`<div class="empty">Nothing to shelve.</div>`;
}
/* ---------- events: Anime of the Year ---------- */
$("#aoty").addEventListener("click",e=>{
  const k=e.target.closest("[data-awkey]");
  if(k){setAwardPick(k.getAttribute("data-awy"),k.getAttribute("data-awcat"),"w",k.getAttribute("data-awkey"));if(k.getAttribute("data-awkey"))aotyPicking=false;render();return;}
  const stk=e.target.closest("[data-awstack]");
  if(stk){toggleStacked(aotyOpenY);renderAoty();return;}
  const pk=e.target.closest("[data-awpick]");
  if(pk){aotyPicking=true;renderAoty();return;}
  const pd=e.target.closest("[data-awpickdone]");
  if(pd){aotyPicking=false;renderAoty();return;}
  const au=e.target.closest("[data-awauto]");
  if(au){const c=awCandsFor(aotyOpenY,aotyCat);if(c[0])setAwardPick(aotyOpenY,aotyCat,"w",c[0].key);aotyPicking=false;render();return;}
  const ch=e.target.closest("[data-awchip]");
  if(ch){aotyCat=ch.getAttribute("data-awchip");aotyPicking=false;renderAoty();return;}
  const sh=e.target.closest("[data-awshelf]");
  if(sh){aotyOpenY=+sh.getAttribute("data-awshelf");aotyCat="Anime of the Year";aotyPicking=false;renderAoty();}
});
/* ---------- events: library ---------- */
$("#rail").addEventListener("click",e=>{const b=e.target.closest("[data-axis]");if(!b)return;const a=b.dataset.axis,v=b.dataset.val;
  if(a==="reset"){state.status="all";state.kind="";state.sub="";state.format="";}
  else if(a==="status")state.status=v;
  else if(a==="fav")state.status=state.status==="fav"?"all":"fav";
  else if(a==="review")state.status=state.status==="review"?"all":"review";
  else if(a==="hidden"){ if(state.status==="hidden"){state.status="all";hiddenUnlocked=false;} else { openHidePass(); return; } }
  else if(a==="kind"){state.kind=state.kind===v?"":v;state.sub="";}
  else if(a==="sub")state.sub=state.sub===v?"":v;
  else if(a==="format")state.format=state.format===v?"":v;
  render();});
$("#subBubbles").addEventListener("click",e=>{const b=e.target.closest("[data-axis='sub']");if(!b)return;const v=b.dataset.val;
  state.sub=state.sub===v?"":v;render();});
$("#band").addEventListener("click",e=>{const d=e.target.closest("[data-dist]");if(d){lsSet("celarchive.distMode",d.dataset.dist);renderBand();return;}
  const bk=e.target.closest("[data-bucket]");if(bk){const s=BAND_SETS[bk.dataset.bucket];if(s)openSetObj(s);return;}
  const ye=e.target.closest("[data-yrexp]");if(ye){lsSet("celarchive.yrExpand",ye.dataset.yrexp==="1"?"1":"0");renderBand();return;}
  const yec=e.target.closest("[data-yrexpc]");if(yec){lsSet("celarchive.yrExpandC",yec.dataset.yrexpc==="1"?"1":"0");renderBand();return;}
  const yr=e.target.closest("[data-year]");if(yr){const s=BAND_YEAR_SETS[yr.dataset.year];if(s)openSetObj(s);return;}
  const ts=e.target.closest("[data-tileset]");if(ts){const s=BAND_TILE_SETS[ts.dataset.tileset];if(s)openSetObj(s);}});
/* stats & taste collapsible */
(function(){const t=$("#statsToggle"),box=$("#collapsibleStats");if(!t||!box)return;
  const set=open=>{box.hidden=!open;t.setAttribute("aria-expanded",String(open));t.innerHTML=(open?"▾":"▸")+" Stats &amp; taste";};
  set(lsGet("celarchive.statsOpen")==="1");
  t.onclick=()=>{const open=box.hidden;lsSet("celarchive.statsOpen",open?"1":"0");set(open);};
})();
let qTimer;$("#fq").addEventListener("input",e=>{clearTimeout(qTimer);qTimer=setTimeout(()=>{state.q=e.target.value;render()},120)});
$("#fgenre").addEventListener("change",e=>{state.genre=e.target.value;render()});
$("#fdemo").addEventListener("change",e=>{state.demo=e.target.value;render()});
$("#frating").addEventListener("change",e=>{state.rating=e.target.value;render()});
$("#ffan").addEventListener("change",e=>{state.fan=e.target.value;render()});
$("#fyear").addEventListener("change",e=>{state.year=e.target.value;render()});
$("#fsort").addEventListener("change",e=>{state.sort=e.target.value;lsSet("celarchive.sort",state.sort);render()});
/* ---- sticky filter sheet: toggle, badge, clear, outside-close ---- */
(function(){
  const btn=$("#filtBtn"),sheet=$("#filterSheet"),badge=$("#filtBadge"),clear=$("#filtClear");
  if(!btn||!sheet)return;
  const openSheet=o=>{sheet.classList.toggle("open",o);btn.classList.toggle("open",o);btn.setAttribute("aria-expanded",String(o));};
  const activeCount=()=>["genre","demo","rating","fan","year"].filter(k=>state[k]).length;
  window.updateFilterChrome=()=>{const n=activeCount();badge.textContent=n;btn.classList.toggle("has",n>0);clear.classList.toggle("show",n>0);};
  btn.onclick=e=>{e.stopPropagation();openSheet(!sheet.classList.contains("open"));};
  /* close when tapping anywhere outside the search/filters bar */
  document.addEventListener("click",e=>{if(sheet.classList.contains("open")&&!e.target.closest(".fbar"))openSheet(false);});
  /* picking any dropdown closes the sheet and refreshes the badge */
  sheet.addEventListener("change",()=>{updateFilterChrome();openSheet(false);});
  clear.onclick=()=>{state.genre="";state.demo="";state.rating="";state.fan="";state.year="";updateFilterChrome();openSheet(false);render();};
  updateFilterChrome();
  /* keep the filters bar pinned just under the rail on phones */
  window.setRailH=()=>{const r=$("#rail");if(r)document.documentElement.style.setProperty("--railH",Math.round(r.getBoundingClientRect().height)+"px");};
  window.setRailH();window.addEventListener("resize",window.setRailH);
  window.addEventListener("orientationchange",()=>setTimeout(window.setRailH,150));
})();
async function handleCardClick(e){
  const fv=e.target.closest("[data-fav]");
  if(fv){e.stopPropagation();const it=store.items.get(fv.dataset.fav);if(!it)return;
    const on=!it.favorite;
    try{await store.put({...it,favorite:on,updatedAt:Date.now()});toast(on?`♥ Added ${it.title} to favorites`:`Removed ${it.title} from favorites`)}catch(err){toast(errMsg(err))}
    return}
  const p=e.target.closest("[data-done]");
  if(p){e.stopPropagation();const it=store.items.get(p.dataset.done);if(!it)return;
    const up={...it,status:"completed",seasons:seasonsOf(it).map(s=>({...s,watched:true})),updatedAt:Date.now()};
    if(!up.watchedYear)up.watchedYear=new Date().getFullYear();
    try{await store.put(up);toast(it.score?`${it.title} marked completed`:`${it.title} completed. Tap it to give it a score.`)}catch(err){toast(errMsg(err))}
    return}
  const rc=e.target.closest("[data-recent]");
  if(rc){e.stopPropagation();const id=rc.dataset.recent;const it=store.items.get(id);if(!it)return;
    if(getRecentFinish()===id){unmarkRecentFinish(id);toast("Removed the just-finished sticker.");}
    else{markRecentFinish(id);toast(`✨ ${it.title} is now your just-finished show.`);}
    return}
  const c=e.target.closest(".card");if(!c)return;
  if(c.classList.contains("example")){toast("That’s an example card. Add your own title to get started.");return}
  openEdit(store.items.get(c.dataset.id));
}
$("#grid").addEventListener("click",handleCardClick);
$("#grid").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList.contains("card")){e.preventDefault();e.target.click()}});
$("#shelves").addEventListener("click",e=>{const sa=e.target.closest("[data-seeall]");if(sa){const key=sa.dataset.seeall;seeAll={group:shelfGroup,value:key,label:(shelfGroup==="status"?(ST_LABEL[key]||key):key)};render();return;}handleCardClick(e);});
$("#viewbar").addEventListener("click",e=>{const vb=e.target.closest("[data-view]");if(!vb)return;libView=vb.dataset.view;lsSet("celarchive.libview",libView);seeAll=null;render();});
$("#shelfGroupSel").addEventListener("change",e=>{shelfGroup=e.target.value;lsSet("celarchive.shelfgroup",shelfGroup);render();});
$("#btnAdd").onclick=()=>openEdit(null);
$("#btnBulk").onclick=openBulk;
$("#btnXlsx").onclick=openShare;
$("#btnTerms").onclick=()=>openTerms();
const menuBtn=$("#btnMenu"),menuPop=$("#menuPop");
menuBtn.onclick=e=>{e.stopPropagation();menuPop.hidden=!menuPop.hidden;menuBtn.setAttribute("aria-expanded",String(!menuPop.hidden))};
document.addEventListener("click",e=>{if(!menuPop.hidden&&!e.target.closest(".menu")){menuPop.hidden=true;menuBtn.setAttribute("aria-expanded","false")}});
$("#mExportJson").onclick=()=>{menuPop.hidden=true;exportFile("json")};
$("#mExportCsv").onclick=()=>{menuPop.hidden=true;exportFile("csv")};
$("#mImportJson").onclick=()=>{menuPop.hidden=true;$("#fileJson").click()};
$("#mPosters").onclick=()=>{menuPop.hidden=true;findPosters(items(),true)};
$("#mComm").onclick=()=>{menuPop.hidden=true;refreshCommScores(true)};
$("#mOmdb").onclick=()=>{menuPop.hidden=true;const cur=omdbKey();const k=prompt("Paste your free OMDb API key to pull IMDb community scores for animated movies.\n\nGet one at omdbapi.com/apikey.aspx (FREE tier). It is stored only in this browser, never in your code.",cur);if(k===null)return;lsSet("celarchive.omdbKey",k.trim());toast(k.trim()?"Movie-ratings key saved on this device.":"Movie-ratings key cleared.")};
$("#mDeleteAll").onclick=()=>{menuPop.hidden=true;openDeleteAll()};

/* ---------- sheets ---------- */
function openSheet(html,wide){
  const slot=$("#sheetSlot");
  slot.innerHTML=`<div class="scrim" id="scrim"><div class="sheet${wide?" wide":""}" role="dialog" aria-modal="true">${html}</div></div>`;
  const scrim=$("#scrim");
  scrim.addEventListener("mousedown",e=>{if(e.target===scrim)closeSheet()});
  slot.querySelectorAll("[data-close]").forEach(b=>b.onclick=closeSheet);
  document.body.style.overflow="hidden";
  setTimeout(()=>{const f=slot.querySelector("[autofocus]");if(f)f.focus()},30);
  return slot.querySelector(".sheet");
}
function closeSheet(){$("#sheetSlot").innerHTML="";document.body.style.overflow=""}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#scrim"))closeSheet()});

/* ---------- add / edit ---------- */
function openEdit(it){
  const isNew=!it;
  const d=it?JSON.parse(JSON.stringify(it)):{id:newId(),title:"",status:"completed",kind:"anime",type:"TV",genres:[],score:null,seasons:[{n:1,watched:true}],createdAt:Date.now()};
  let genres=[...(d.genres||[])];let score=d.score||null;const origScore=d.score||null;
  let seasons=seasonsOf(d).map(x=>({...x}));
  if(!isNew&&!isMovie(d)&&!seasons.length)seasons=[{n:1,watched:d.status==="completed"}];
  const hist=[...(d.scoreHistory||[])];
  const origSeasonCount=seasons.length;
  let alChain=(d.alSeasons&&d.alSeasons.length?d.alSeasons:null)||SEASON_CACHE[alIdFromUrl(d.alUrl)]||null;
  let alCount=alChain?alChain.length:(d.alSeasonCount||null);
  let guardOverride=false;
  const fillSeasonYears=()=>{ if(!alChain)return; seasons.forEach((s,i)=>{ if(!s.yearManual&&alChain[i]&&alChain[i].year)s.year=alChain[i].year; if(!s.monthManual&&alChain[i]&&alChain[i].month)s.month=alChain[i].month; }); };
  fillSeasonYears();
  const opt=(arr,val)=>arr.map(o=>`<option value="${esc(o.k??o)}"${(o.k??o)===val?" selected":""}>${esc(o.label??o)}</option>`).join("");
  const effOpts=v=>`<option value=""${v==null?" selected":""}>Effect on rating</option>`+[[3,"+3 raised it a lot"],[2,"+2 raised it"],[1,"+1 raised it"],[0,"±0 no change"],[-1,"−1 lowered it"],[-2,"−2 lowered it"],[-3,"−3 lowered it a lot"]].map(([k,l])=>`<option value="${k}"${v===k?" selected":""}>${l}</option>`).join("");
  const scoreOpts=v=>`<option value="">No score</option>`+Array.from({length:10},(_,i)=>`<option value="${10-i}"${v===10-i?" selected":""}>${10-i} · ${SCORE_LABEL[10-i]}</option>`).join("");
  const past="";
  const sheet=openSheet(`
    <header><h2>${isNew?"Add a title":"Edit title"}</h2><button class="x" data-close aria-label="Close">×</button></header>
    <form class="body" id="editForm" autocomplete="off">
      ${d.needsReview&&(d.flags||[]).length?`<div class="flagbox"><span class="lbl" style="color:var(--st-on_hold)">From your import, please check</span><ul>${d.flags.map(f=>`<li>${esc(f)}</li>`).join("")}</ul>${d.rawLine?`<div class="help">Original line: <span class="raw">${esc(d.rawLine)}</span></div>`:""}</div>`:""}
      <div class="pedit">
        <div id="pImgBox"></div>
        <div class="pctl"><span class="lbl">Poster</span>
          <div style="display:flex;flex-wrap:wrap;gap:6px"><button type="button" class="btn sm" id="ePFind">Find poster</button><button type="button" class="btn sm ghost" id="ePRemove">Remove</button></div>
          <span class="help" id="ePMsg">Posters come from AniList.</span>
        </div>
      </div>
      <div class="presults" id="ePResults"></div>
      ${past}
      <div class="form-grid">
        <div class="field c6"><label for="eTitle">Title</label><input type="text" id="eTitle" value="${esc(d.title)}" required${isNew?" autofocus":""}><span class="duphint" id="eDupHint"></span></div>
        <div class="field c6"><label for="eAlt">Other title <span style="text-transform:none;letter-spacing:0;font-weight:400">(Japanese, Chinese, English…)</span></label><input type="text" id="eAlt" value="${esc(d.altTitle||"")}"></div>
        <div class="field c2"><label for="eKind">Kind</label><select id="eKind">${opt(KINDS,d.kind)}</select></div>
        <div class="field c2" id="eSubWrap"${d.kind==="cartoon"?"":" hidden"}><label for="eSub">Cartoon type</label><select id="eSub"><option value="">General</option>${CARTOON_SUBS.map(s=>`<option value="${s.k}"${d.sub===s.k?" selected":""}>${s.label}</option>`).join("")}</select></div>
        <div class="field c2"><label for="eType">Format</label><select id="eType">${opt(TYPES,d.type)}</select></div>
        <div class="field c2"><label for="eYear">Release year</label><input type="number" id="eYear" min="1900" max="2100" inputmode="numeric" value="${esc(d.year||"")}"></div>
        <div class="field c2"><label for="eStatus" title="Unfinished: finished a season, then stopped. Dropped: stopped partway through a season.">Status</label><select id="eStatus">${opt(STATUSES,d.status)}</select></div>
        <div class="field c2"><label for="eDemo">Demographic</label><select id="eDemo"><option value="">—</option>${opt(DEMOS,d.demo)}</select></div>
        <div class="field c2"><label for="eWatched">Year watched</label><input type="number" id="eWatched" min="1950" max="2100" inputmode="numeric" value="${esc(d.watchedYear||"")}"></div>
        <div class="field c6"><label for="eSerial">Serialization <span style="text-transform:none;letter-spacing:0;font-weight:400">(magazine — shows a sticker on the card)</span></label>
          <select id="eSerial">
            <option value="">—</option>
            ${["shounen","seinen","shoujo"].map(dm=>`<optgroup label="${esc(DEMO_LABEL[dm])}">${SERIALIZATIONS.filter(s=>s.demo===dm).map(s=>`<option value="${s.k}"${serializationOf(d)===s.k?" selected":""}>${esc(s.label)}</option>`).join("")}</optgroup>`).join("")}
            <option value="other"${serializationOf(d)==="other"?" selected":""}>Other / original</option>
          </select>
          ${(d.serialization===undefined&&serializationOf(d))?`<span class="fieldauto">Auto-detected — change if it's wrong</span>`:""}
        </div>
      </div>
      <div class="field"><span class="lbl">Overall score${isNew?"":" (change it any time)"}</span>
        <div class="scorepick" id="scorePick">${Array.from({length:10},(_,i)=>`<button type="button" data-s="${i+1}" aria-pressed="${score===i+1}">${i+1}</button>`).join("")}</div>
        <div class="scorehint" id="scoreHint"></div>
        <div class="ecomm" id="eComm" hidden></div>
      </div>
      ${(!isNew&&d.status==="completed"&&d.kind==="anime")?`<div class="field"><button type="button" class="btn recentedit${d.id===getRecentFinish()?" on":""}" id="eRecent">${d.id===getRecentFinish()?"✨ Just finished — tap to undo":"✨ Mark as just finished"}</button></div>`:""}
      <div class="field" id="seasonsWrap"${isMovie(d)?" hidden":""}>
        <div class="shead"><span class="lbl">Seasons</span>
          <label for="eSCount" style="font-size:13px;color:var(--muted)">How many</label><input type="number" id="eSCount" min="0" max="60" inputmode="numeric" value="${seasons.length}">
          <button type="button" class="btn sm" id="eSAdd">+ New season came out</button></div>
        <div class="sguard" id="sGuard"></div>
        <div class="slist" id="sList"></div>
        <div class="shint" id="sHint"></div>
      </div>
      <div class="field"><span class="lbl" style="display:flex;justify-content:space-between;align-items:center">Genres <button type="button" class="linkbtn" id="eTermsG">What do these mean?</button></span>
        <div class="gpick" id="gPick"></div>
        <div style="display:flex;gap:6px;margin-top:4px"><input type="text" id="gCustom" placeholder="Add another genre"><button type="button" class="btn sm" id="gAdd">Add</button></div>
      </div>
      <div class="field"><label for="eTempNote">Temporary note</label>
        <input type="text" id="eTempNote" placeholder="e.g. on ep 7 · waiting for the dub · lent to Alex" value="${esc(d.tempNote||"")}"></div>
      <div class="field" id="eSynWrap"${d.synopsis?"":" hidden"}><label>Synopsis</label><div class="synbox" id="eSyn">${esc(d.synopsis||"")}</div></div>
      <div class="field"><label for="eReview">My review / hot take</label>
        <div class="stickywrap"><textarea id="eReview" class="sticky" rows="5" placeholder="Pour it out… the hot take, what hit, what didn't, the moment it clicked, who you'd recommend it to.">${esc(d.review||"")}</textarea></div></div>
      <div class="field"><label>How it made you feel</label>
        <div class="emopick" id="eEmotion">
          ${EMO.map(o=>`<button type="button" class="emo${(Array.isArray(d.emotions)&&d.emotions.includes(o.k))?" on":""}" data-emo="${o.k}" title="${esc(o.l)}">${o.e} <span class="emoname">${esc(o.l)}</span></button>`).join("")}
        </div></div>
      <div class="form-grid">
        <div class="field c3"><label for="eRe">Times rewatched</label><input type="number" id="eRe" min="0" inputmode="numeric" value="${esc(d.rewatches||"")}"></div>
        <div class="field c3" style="justify-content:flex-end"><label class="check"><input type="checkbox" id="eFav"${d.favorite?" checked":""}> Favorite</label></div>
        <div class="field c3" style="justify-content:flex-end"><label class="check"><input type="checkbox" id="eHidden"${d.hidden?" checked":""}> Hide from library</label></div>
      </div>
      <details class="opt"${d.startDate||d.finishDate?" open":""}><summary>Dates (optional)</summary>
        <div class="form-grid">
          <div class="field c3"><label for="eStart">Started</label><input type="date" id="eStart" value="${esc(d.startDate||"")}"></div>
          <div class="field c3"><label for="eFinish">Finished</label><input type="date" id="eFinish" value="${esc(d.finishDate||"")}"></div>
        </div></details>
    </form>
    <div class="foot-bar">
      ${isNew?"":`<button class="btn danger" id="eDel">Delete</button>`}
      <span class="sp"></span>
      ${d.needsReview?`<button class="btn" id="eReviewed" title="Clear it from Needs review even if something is still missing">Save & mark checked</button>`:""}
      <button class="btn" data-close>Cancel</button>
      <button class="btn primary" id="eSave">${isNew?"Add to library":"Save"}</button>
    </div>`);
  let poster=d.poster||null,alUrl=d.alUrl||null,alScore=(d.alScore!=null?d.alScore:null),synopsis=(d.synopsis||"");
  const drawSyn=()=>{const w=$("#eSynWrap"),bx=$("#eSyn");if(!w||!bx)return;if(synopsis){bx.textContent=synopsis;w.hidden=false;}else{bx.textContent="";w.hidden=true;}};
  let commName=tvmazeIdFromUrl(d.alUrl)?"TVmaze":(alIdFromUrl(d.alUrl)?"AniList":(d.kind==="cartoon"?"TVmaze":"AniList"));
  const commLine=()=>{const el=$("#eComm");if(!el)return;
    if(alScore==null){el.hidden=true;el.innerHTML="";return;}
    el.hidden=false;
    if(score==null){el.className="ecomm neutral";el.innerHTML=`<span class="cn">${alScore.toFixed(1)}<small>${commName}</small></span><span class="ct">Community score. Give it your score to compare.</span>`;return;}
    const dd=score-alScore, even=Math.abs(dd)<0.25;
    const cls=even?"even":(dd>0?"up":"down");
    const pill=even?"≈ even":(dd>0?`🔼 +${dd.toFixed(1)}`:`🔽 ${dd.toFixed(1)}`);
    const txt=even?`Right where the crowd landed.`:(dd>0?`You rated it <b>above</b> the community.`:`You rated it <b>below</b> the community.`);
    el.className="ecomm "+cls;
    el.innerHTML=`<span class="cn">${alScore.toFixed(1)}<small>${commName}</small></span><span class="ct">${txt}</span><span class="cp">${pill}</span>`;
  };
  const hint=()=>{
    $("#scoreHint").textContent=score?`${score} · ${SCORE_LABEL[score]}${origScore&&score!==origScore?` (was ${origScore})`:""} — tap again to clear`:"Not scored yet";
    commLine();
  };hint();
  $("#scorePick").onclick=e=>{const b=e.target.closest("[data-s]");if(!b)return;const s=+b.dataset.s;score=score===s?null:s;
    sheet.querySelectorAll("#scorePick button").forEach(x=>x.setAttribute("aria-pressed",String(+x.dataset.s===score)));hint()};
  if($("#eRecent"))$("#eRecent").onclick=()=>{const btn=$("#eRecent");const on=getRecentFinish()===d.id;
    if(on){unmarkRecentFinish(d.id);btn.classList.remove("on");btn.textContent="✨ Mark as just finished";}
    else{markRecentFinish(d.id);btn.classList.add("on");btn.textContent="✨ Just finished — tap to undo";}};
  /* Pull the community score from the source that matches the kind (AniList for anime, TVmaze for cartoons).
     Re-runs when the Kind dropdown changes, so switching cartoon↔anime re-pulls from the right database. */
  const srcFor=(k,t)=>k==="cartoon"?(t==="Movie"?"om":"tv"):"al";
  const SRCNAME={al:"AniList",tv:"TVmaze",om:"IMDb"};
  let commReq=0;
  const pullComm=async(forceSrc)=>{
    const myReq=++commReq;
    const el=$("#eComm");
    const titleQ=cleanForSearch($("#eTitle").value||d.title||"");
    const alid=alIdFromUrl(alUrl), tvid=tvmazeIdFromUrl(alUrl), imid=imdbIdFromUrl(alUrl);
    const src=forceSrc||(imid?"om":(tvid?"tv":(alid?"al":srcFor($("#eKind").value,$("#eType").value))));
    commName=SRCNAME[src]||"AniList";
    const haveId=src==="tv"?tvid:(src==="om"?imid:alid);
    if(!titleQ&&!haveId){alScore=null;if(el){el.hidden=true;el.innerHTML="";}return;}
    if(src==="om"&&!omdbKey()){if(el){el.hidden=false;el.className="ecomm neutral";el.innerHTML=`<span class="ct">Add a free movie-ratings key in <b>More → Movie ratings key</b> to pull IMDb scores for animated movies.</span>`;}return;}
    if(el){el.hidden=false;el.className="ecomm neutral";el.innerHTML=`<span class="ct">Checking ${commName} for the community score…</span>`;}
    try{
      let as10=null,foundUrl=null,foundPoster=null;
      if(src==="tv"){
        if(tvid){const sh=await tvmazeGet(tvid);const rr=sh&&sh.rating&&sh.rating.average;if(rr!=null)as10=rr;if(sh&&sh.url)foundUrl=sh.url;}
        else{const list=await tvmazeSearchList(titleQ);const s=list&&list[0];if(s){const rr=s.rating&&s.rating.average;if(rr!=null)as10=rr;if(s.url)foundUrl=s.url;}}
      } else if(src==="om"){
        let j=null;
        if(imid){j=await omdbGet(imid);}
        else{const list=await omdbSearchList(titleQ,"movie");const hit=list&&list[0];if(hit&&hit.imdbID)j=await omdbGet(hit.imdbID);}
        if(j){const rr=(j.imdbRating&&j.imdbRating!=="N/A")?parseFloat(j.imdbRating):null;if(rr!=null&&!isNaN(rr))as10=rr;if(j.imdbID)foundUrl="https://www.imdb.com/title/"+j.imdbID+"/";if(j.Poster&&j.Poster!=="N/A")foundPoster=j.Poster;
          if(j.Genre&&j.Genre!=="N/A"&&myReq===commReq){let added=0;alGenresToApp(j.Genre.split(",").map(s=>s.trim()).filter(g=>g&&!/^(animation|family|short)$/i.test(g))).forEach(g=>{if(!genres.includes(g)){genres.push(g);added++}});if(added&&typeof drawG==="function")drawG();}}
      } else {
        if(alid){const j=await alQuery(`query($id:Int){Media(id:$id){averageScore siteUrl description(asHtml:false)}}`,{id:alid});const md=j&&j.data&&j.data.Media;if(md){if(md.averageScore!=null)as10=md.averageScore/10;if(md.siteUrl)foundUrl=md.siteUrl;if(md.description&&!synopsis&&myReq===commReq){synopsis=stripHtmlM(md.description);drawSyn();}}}
        else{const list=await alSearchList(titleQ);const m=list&&list[0];if(m){if(m.averageScore!=null)as10=m.averageScore/10;if(m.siteUrl)foundUrl=m.siteUrl;if(m.description&&!synopsis&&myReq===commReq){synopsis=stripHtmlM(m.description);drawSyn();}}}
      }
      if(myReq!==commReq)return; /* a newer switch superseded this one */
      if(foundPoster&&!poster){poster=foundPoster;drawP&&drawP();}
      if(as10!=null){alScore=Math.round(as10*10)/10;if(foundUrl)alUrl=foundUrl;commLine();
        try{const cur=store.items.get(d.id);if(cur){cur.alScore=alScore;cur.alScoreTried=true;if(alUrl)cur.alUrl=alUrl;if(foundPoster&&!cur.poster)cur.poster=foundPoster;store.items.set(cur.id,cur);store.persistLocal();store.emit();}}catch(e){}
      } else {alScore=null;commLine();if(el&&/Checking /.test(el.textContent)){el.hidden=true;el.innerHTML="";}
        try{const cur=store.items.get(d.id);if(cur){cur.alScoreTried=true;store.items.set(cur.id,cur);store.persistLocal();}}catch(e){}
      }
    }catch(e){if(myReq===commReq&&el&&/Checking /.test(el.textContent)){el.hidden=true;el.innerHTML="";}}
  };
  if(alScore!=null)commLine(); else pullComm();
  const reSrc=()=>{alScore=null;pullComm(srcFor($("#eKind").value,$("#eType").value));};
  const syncSub=()=>{const w=$("#eSubWrap");if(w)w.hidden=$("#eKind").value!=="cartoon";};syncSub();
  $("#eKind").addEventListener("change",()=>{syncSub();reSrc();});
  $("#eType").addEventListener("change",reSrc);
  const emoWrap=$("#eEmotion");
  if(emoWrap)emoWrap.addEventListener("click",e=>{const btn=e.target.closest("[data-emo]");if(!btn)return;btn.classList.toggle("on");});
  const drawP=()=>{$("#pImgBox").innerHTML=poster?`<img class="pimg" src="${esc(poster)}" alt="" referrerpolicy="no-referrer">`:`<div class="pimg">No poster</div>`;$("#ePRemove").hidden=!poster};drawP();
  $("#ePRemove").onclick=()=>{poster=null;alUrl=null;drawP();$("#ePMsg").textContent="Poster removed. Save to keep the change."};
  const applyAniList=m=>{
    const title=m.title&&(m.title.english||m.title.romaji);
    if(title)$("#eTitle").value=title;
    const alt=(m.title&&(m.title.native||(m.title.romaji&&m.title.romaji!==title?m.title.romaji:"")))||"";
    if(alt&&!$("#eAlt").value.trim())$("#eAlt").value=alt;
    const ty=alFormatToType(m.format);
    if(ty){$("#eType").value=ty;$("#eType").dispatchEvent(new Event("change"))}
    const yr=(m.startDate&&m.startDate.year)||m.seasonYear;
    if(yr)$("#eYear").value=yr;
    const kd=alCountryToKind(m.countryOfOrigin);
    if(kd)$("#eKind").value=kd;
    const dm=alDemoFromTags(m.tags);
    if(dm)$("#eDemo").value=dm;
    let added=0;alGenresToApp(m.genres).forEach(g=>{if(!genres.includes(g)){genres.push(g);added++}});
    if(added)drawG();
    if(m.averageScore!=null){alScore=Math.round(m.averageScore)/10;commLine();}
    if(m.description){synopsis=stripHtmlM(m.description);drawSyn();}
    const got=["title","format",yr?"year":null,"genres",dm?"demographic":null,kd?"kind":null].filter(Boolean).join(", ");
    $("#ePMsg").textContent=`Filled in ${got}. Now just set the score, seasons watched and year watched.`;
  };
  const applyTvmaze=s=>{
    alScore=(s.rating&&s.rating.average!=null)?s.rating.average:null;commLine();
    if(s&&s.id){ tvmazeSeasons(s.id).then(seas=>{ if(!seas||!seas.length||!$("#sList"))return; alChain=seas;alCount=seas.length;SEASON_CACHE["tv"+s.id]=seas;fillSeasonYears();drawS(); }).catch(()=>{}); }
    if(s.name)$("#eTitle").value=s.name;
    const yr=s.premiered?+String(s.premiered).slice(0,4):null;
    if(yr)$("#eYear").value=yr;
    $("#eKind").value="cartoon";/* TVmaze is used for Western shows — default kind, user can change */
    let added=0;alGenresToApp(s.genres||[]).forEach(g=>{if(!genres.includes(g)){genres.push(g);added++}});
    if(added)drawG();
    const got=["title",yr?"year":null,"kind",added?"genres":null].filter(Boolean).join(", ");
    $("#ePMsg").textContent=`Filled in ${got}. Set the format if it's a movie, then your score, seasons watched and year watched.`;
  };
  const applyOmdb=raw=>{
    if(raw.Title)$("#eTitle").value=raw.Title;
    const yr=raw.Year?parseInt(String(raw.Year).slice(0,4)):null;if(yr)$("#eYear").value=yr;
    $("#eKind").value="cartoon";
    if(raw.Type==="movie")$("#eType").value="Movie";
    alUrl="https://www.imdb.com/title/"+raw.imdbID+"/";alScore=null;
    $("#eType").dispatchEvent(new Event("change")); /* fires reSrc → pullComm detects the IMDb id and fetches rating + poster */
    $("#ePMsg").textContent="Filled in title, year and kind. Pulling the IMDb community rating…";
  };
  $("#ePFind").onclick=async()=>{
    const q=cleanForSearch($("#eTitle").value||d.title);if(!q){$("#ePMsg").textContent="Type a title first.";return}
    const hasKey=!!omdbKey();
    $("#ePMsg").textContent=`Searching AniList + TVmaze${hasKey?" + IMDb":""}…`;$("#ePResults").innerHTML="";
    const tasks=[alSearchList(q),tvmazeSearchList(q)];if(hasKey)tasks.push(omdbSearchList(q));
    const res=await Promise.allSettled(tasks);const al=res[0],tv=res[1],om=res[2];
    const hits=[];
    if(al.status==="fulfilled")al.value.forEach(m=>{if(m&&m.coverImage&&m.coverImage.large)hits.push({poster:m.coverImage.large,title:m.title.english||m.title.romaji,sub:[m.format,m.seasonYear].filter(Boolean).join(" · "),badge:"AniList",src:"al",raw:m})});
    if(tv.status==="fulfilled")tv.value.forEach(s=>hits.push({poster:s.image.original||s.image.medium,title:s.name,sub:[s.type,s.premiered?String(s.premiered).slice(0,4):""].filter(Boolean).join(" · "),badge:"TVmaze",src:"tv",raw:s}));
    if(om&&om.status==="fulfilled")om.value.forEach(s=>{if(s&&s.Poster&&s.Poster!=="N/A")hits.push({poster:s.Poster,title:s.Title,sub:[s.Type,s.Year].filter(Boolean).join(" · "),badge:"IMDb",src:"om",raw:s})});
    if(!hits.length){
      const allFailed=al.status!=="fulfilled"&&tv.status!=="fulfilled"&&(!om||om.status!=="fulfilled");
      $("#ePMsg").textContent=allFailed?"Couldn't reach the databases. Check your connection and try again.":"No matches found. Try the exact title, or a shorter version of it.";
      return;
    }
    $("#ePMsg").textContent="Tap the right one — it fills in the details too:";
    $("#ePResults").innerHTML=hits.map((h,i)=>`<button type="button" data-pi="${i}"><img src="${esc(h.poster)}" alt="" referrerpolicy="no-referrer"><span>${esc(h.title)}</span><small>${esc([h.badge,h.sub].filter(Boolean).join(" · "))}</small></button>`).join("");
    $("#ePResults").onclick=e=>{const b=e.target.closest("[data-pi]");if(!b)return;const h=hits[+b.dataset.pi];poster=h.poster;alUrl=(h.src==="al"?h.raw.siteUrl:(h.src==="om"?("https://www.imdb.com/title/"+h.raw.imdbID+"/"):h.raw.url))||null;drawP();if(h.src==="al")applyAniList(h.raw);else if(h.src==="om")applyOmdb(h.raw);else applyTvmaze(h.raw);$("#ePResults").innerHTML="";};
  };
  const drawGuard=()=>{
    const g=$("#sGuard"),add=$("#eSAdd");if(!g||!add)return;
    if(alCount&&seasons.length>=alCount&&!guardOverride){
      add.classList.add("blocked");add.setAttribute("aria-disabled","true");
      g.className="sguard warn";
      g.innerHTML=`⚠︎ ${commName} lists ${alCount} season${alCount===1?"":"s"} for this title, so a Season ${alCount+1} isn't out yet. <button type="button" class="ovr" id="sOvr">Add anyway</button>`;
      const ov=$("#sOvr");if(ov)ov.onclick=()=>{guardOverride=true;addSeason();};
    } else {
      add.classList.remove("blocked");add.removeAttribute("aria-disabled");
      if(alChain){g.className="sguard meta";g.innerHTML=`Release years auto-filled from ${commName} (${alCount} season${alCount===1?"":"s"} known) — edit any to override.`;}
      else {g.className="sguard";g.innerHTML="";}
    }
  };
  const drawS=()=>{
    seasons.forEach((x,i)=>{x.n=i+1});
    const MOS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const moOpts=sel=>`<option value="">Mo</option>`+MOS.map((n,k)=>`<option value="${k+1}"${+sel===k+1?" selected":""}>${n}</option>`).join("");
    $("#sList").innerHTML=seasons.map((x,i)=>`<div class="srow${x._new?" new":""}" data-si="${i}">
      <span class="sn">Season ${x.n}</span>
      <label class="check"><input type="checkbox" data-sw="${i}"${x.watched?" checked":""}> Watched</label>
      <select data-se="${i}" aria-label="How season ${x.n} changed your overall rating">${effOpts(x.effect)}</select>
      <span class="syearwrap"><input type="number" class="syear" data-syr="${i}" value="${x.year!=null?esc(x.year):""}" placeholder="Year" min="1950" max="2100" inputmode="numeric" aria-label="Season ${x.n} release year"><select class="smonth" data-smo="${i}" aria-label="Season ${x.n} release month">${moOpts(x.month)}</select></span>
      <input type="text" data-sn="${i}" value="${esc(x.note||"")}" placeholder="Thoughts on season ${x.n}" aria-label="Season ${x.n} thoughts">
      <button type="button" class="btn danger sm sdel" data-sdel="${i}" aria-label="Delete season ${x.n}" title="Delete this season">Delete</button>
    </div>`).join("");
    $("#eSCount").value=seasons.length;
    drawGuard();
  };drawS();
  if(!alChain&&!isMovie(d)&&d.alUrl){
    const aid=alIdFromUrl(d.alUrl), tid=tvmazeIdFromUrl(d.alUrl);
    const g0=$("#sGuard");
    if(aid){ if(g0){g0.className="sguard meta";g0.innerHTML="Checking AniList for season info…";}
      alSeasonChain(aid).then(ch=>{ if(!ch||!ch.length||!$("#sList"))return; alChain=ch;alCount=ch.length;SEASON_CACHE[aid]=ch;fillSeasonYears();drawS(); })
        .catch(()=>{ const g=$("#sGuard");if(g&&/Checking AniList/.test(g.textContent)){g.className="sguard";g.innerHTML="";} }); }
    else if(tid){ if(g0){g0.className="sguard meta";g0.innerHTML="Checking TVmaze for season info…";}
      tvmazeSeasons(tid).then(seas=>{ if(!seas||!seas.length||!$("#sList"))return; alChain=seas;alCount=seas.length;SEASON_CACHE["tv"+tid]=seas;fillSeasonYears();drawS(); })
        .catch(()=>{ const g=$("#sGuard");if(g&&/Checking TVmaze/.test(g.textContent)){g.className="sguard";g.innerHTML="";} }); }
  }
  $("#sList").addEventListener("click",e=>{
    const b=e.target.closest("[data-sdel]");
    if(!b)return;
    const index=+b.dataset.sdel;
    if(!Number.isInteger(index)||index<0||index>=seasons.length)return;
    const removed=seasons[index];
    if(!confirm(`Delete Season ${index+1}? This will remove its watched status and notes when you save.`))return;
    seasons.splice(index,1);
    drawS();
    $("#sHint").textContent=`Season ${index+1} deleted. ${seasons.length} season${seasons.length===1?"":"s"} remain. Save to keep this change.`;
  });
  $("#sList").addEventListener("change",e=>{const t=e.target;
    if(t.dataset.sw!=null){seasons[+t.dataset.sw].watched=t.checked;
      const all=seasons.every(x=>x.watched);
      if(!all&&$("#eStatus").value==="completed"){$("#eStatus").value="watching";$("#sHint").textContent="Not every season is watched, so status is now Watching."}
      if(all&&$("#eStatus").value==="watching"){$("#eStatus").value="completed";$("#sHint").textContent="All seasons watched, so status is now Completed."}}
    if(t.dataset.se!=null){seasons[+t.dataset.se].effect=t.value===""?null:+t.value;seasons[+t.dataset.se]._manual=true}
    if(t.dataset.smo!=null){const s=seasons[+t.dataset.smo];s.month=t.value===""?null:+t.value;s.monthManual=true}
  });
  $("#sList").addEventListener("input",e=>{const t=e.target;
    if(t.dataset.sn!=null)seasons[+t.dataset.sn].note=t.value.trim()||null;
    if(t.dataset.syr!=null){const s=seasons[+t.dataset.syr];const v=toInt(t.value);s.year=v||null;s.yearManual=true}
  });
  $("#eSCount").onchange=e=>{let n=Math.max(0,Math.min(60,toInt(e.target.value)??0));const done=$("#eStatus").value==="completed";
    while(seasons.length<n)seasons.push({n:seasons.length+1,watched:done});
    while(seasons.length>n)seasons.pop();fillSeasonYears();drawS()};
  const addSeason=()=>{
    seasons.push({n:seasons.length+1,watched:false,addedAt:Date.now(),_new:true});
    fillSeasonYears();
    const st=$("#eStatus");
    if(st.value==="completed")st.value="watching";
    $("#sHint").textContent=`Season ${seasons.length} added and status set to Watching.${origScore?` You gave it ${origScore} last time.`:""} When you finish it, tick Watched and change your overall score. The season will record how much it raised or lowered it.`;
    drawS();
  };
  $("#eSAdd").onclick=()=>{ if($("#eSAdd").classList.contains("blocked"))return; addSeason(); };
  $("#eType").onchange=e=>{$("#seasonsWrap").hidden=e.target.value==="Movie";if(e.target.value!=="Movie"&&!seasons.length){seasons=[{n:1,watched:$("#eStatus").value==="completed"}];drawS()}};
  const drawG=()=>{const all=[...new Set([...GENRES,...genres])];$("#gPick").innerHTML=all.map(g=>`<button type="button" data-g="${esc(g)}" aria-pressed="${genres.includes(g)}">${esc(g)}</button>`).join("")};drawG();
  $("#gPick").onclick=e=>{const b=e.target.closest("[data-g]");if(!b)return;const g=b.dataset.g;genres=genres.includes(g)?genres.filter(x=>x!==g):[...genres,g];b.setAttribute("aria-pressed",String(genres.includes(g)))};
  const addCustom=()=>{const v=$("#gCustom").value.trim();if(!v)return;const g=GENRE_ALIAS[v.toLowerCase()];const vals=Array.isArray(g)?g:[g||v];vals.forEach(x=>{if(!genres.includes(x))genres.push(x)});$("#gCustom").value="";drawG()};
  $("#eTermsG").onclick=()=>openTerms("genres",true);
  $("#gAdd").onclick=addCustom;$("#gCustom").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();addCustom()}};
  $("#eStatus").onchange=e=>{if(e.target.value==="completed"){seasons.forEach(x=>x.watched=true);drawS();$("#sHint").textContent="";if(!$("#eWatched").value)$("#eWatched").value=new Date().getFullYear()}};
  $("#editForm").onsubmit=e=>{e.preventDefault();save(false)};
  const findDup=t=>{const n=norm(t);return n?items().find(x=>x.id!==d.id&&norm(x.title)===n):null};
  if(isNew){const upd=()=>{const x=findDup($("#eTitle").value);$("#eDupHint").textContent=x?`Already in your library as “${x.title}”. Saving updates that one instead of adding a copy.`:""};$("#eTitle").addEventListener("input",upd);upd()}
  async function save(markChecked){
    const title=$("#eTitle").value.trim();if(!title){$("#eTitle").focus();toast("Give the title a name first.");return}
    const status=$("#eStatus").value,type=$("#eType").value;
    const now=Date.now();
    const out={...d,poster:poster||null,alUrl:poster?(alUrl||null):null,posterTried:poster?false:!!d.posterTried,title,altTitle:$("#eAlt").value.trim()||null,kind:$("#eKind").value,sub:($("#eKind").value==="cartoon"?($("#eSub").value||null):null),demo:$("#eDemo").value||null,serialization:($("#eSerial")?($("#eSerial").value||null):(d.serialization||null)),type,year:toInt($("#eYear").value),
      status,watchedYear:toInt($("#eWatched").value),startDate:$("#eStart").value||null,finishDate:$("#eFinish").value||null,score,genres,
      rewatches:toInt($("#eRe").value),favorite:$("#eFav").checked,hidden:$("#eHidden").checked,notes:($("#eNotes")?($("#eNotes").value.trim()||null):(d.notes||null)),review:$("#eReview")?($("#eReview").value.trim()||null):(d.review||null),synopsis:(synopsis||d.synopsis||null),emotions:($("#eEmotion")?[...$("#eEmotion").querySelectorAll(".emo.on")].map(b=>b.dataset.emo):(Array.isArray(d.emotions)?d.emotions:[])),mainGenre:(d.mainGenre||null),tempNote:($("#eTempNote")?($("#eTempNote").value.trim()||null):(d.tempNote||null)),alScore:(alScore!=null?alScore:(d.alScore!=null?d.alScore:null)),alScoreTried:(alScore!=null?true:!!d.alScoreTried),updatedAt:now};
    delete out.epWatched;delete out.epTotal;
    const wasWatched=new Set(seasonsOf(d).filter(x=>x.watched).map(x=>x.n));
    const fin=seasons.map((x,i)=>({x,i,w:status==="completed"?true:!!x.watched})).filter(o=>o.w&&!wasWatched.has(o.i+1)&&!o.x._manual&&o.x.effect==null);
    if(!isNew&&origScore&&score&&fin.length){fin[fin.length-1].x.effect=score-origScore}
    out.seasons=type==="Movie"?[]:seasons.map((x,i)=>{const y={n:i+1,watched:status==="completed"?true:!!x.watched};if(x.effect!=null)y.effect=x.effect;if(x.note)y.note=x.note;if(x.addedAt)y.addedAt=x.addedAt;if(x.year!=null)y.year=x.year;if(x.yearManual)y.yearManual=true;if(x.month!=null)y.month=x.month;if(x.monthManual)y.monthManual=true;return y});
    if(alChain)out.alSeasons=alChain;if(alCount)out.alSeasonCount=alCount;
    if(origScore&&score!==origScore){out.scoreDate=now}
    else if(score&&!origScore){out.scoreDate=now}
    out.scoreHistory=hist;
    let reviewMsg="";
    if(d.needsReview){
      const left=[];if(!out.year)left.push("No release year");if(!out.kind)left.push("Kind not set");
      out.flags=left;out.needsReview=left.length>0;
      reviewMsg=left.length?` Still to check: ${left.join(", ").toLowerCase()}.`:" Removed from Needs review.";
    }
    if(markChecked){out.needsReview=false;out.flags=[];reviewMsg=d.needsReview?" Removed from Needs review.":""}
    let updatedDup=null;
    if(isNew){const dup=findDup(title);if(dup){
      updatedDup=dup;
      Object.assign(out,{id:dup.id,title:dup.title,createdAt:dup.createdAt||now,favorite:out.favorite||!!dup.favorite,poster:out.poster||dup.poster||null,alUrl:out.poster?out.alUrl:(dup.alUrl||null),
        notes:out.notes||dup.notes||null,review:out.review||dup.review||null,emotions:(out.emotions&&out.emotions.length?out.emotions:(dup.emotions||[])),rewatches:out.rewatches??dup.rewatches??null,startDate:out.startDate||dup.startDate||null,finishDate:out.finishDate||dup.finishDate||null,
        watchedYear:out.watchedYear||dup.watchedYear||null,year:out.year||dup.year||null,altTitle:out.altTitle||dup.altTitle||null,demo:out.demo||dup.demo||null,
        genres:out.genres.length?out.genres:(dup.genres||[])});
      if(dup.score&&out.score&&out.score!==dup.score){out.scoreDate=now}
      else if(!out.score){out.score=dup.score||null;out.scoreDate=dup.scoreDate||null;out.scoreReason=dup.scoreReason||null}
      out.scoreHistory=dup.scoreHistory||[];
      const left=[];if(!out.year)left.push("No release year");if(!out.kind)left.push("Kind not set");out.flags=left;out.needsReview=left.length>0;
    }}
    $("#eSave").disabled=true;
    try{await store.put(out);if(isNew&&!out.poster)findPosters([out],false);closeSheet();toast((updatedDup?`Updated “${updatedDup.title}”. It was already in your library, so no copy was made.`:isNew?`Added ${title}`:(origScore&&score!==origScore?`Score changed ${origScore} → ${score||"none"}.`:"Saved"))+reviewMsg)}catch(err){$("#eSave").disabled=false;toast(errMsg(err))}
  }
  $("#eSave").onclick=()=>save(false);
  const rv=$("#eReviewed");if(rv)rv.onclick=()=>save(true);
  const del=$("#eDel");
  if(del){let armed=false;del.onclick=async()=>{
    if(!armed){armed=true;del.classList.add("armed");del.textContent="Tap again to delete";setTimeout(()=>{if(del.isConnected){armed=false;del.classList.remove("armed");del.textContent="Delete"}},4000);return}
    try{await store.remove(d.id);closeSheet();toast(`Deleted ${d.title}`)}catch(err){toast(errMsg(err))}
  }}
}

/* ---------- bulk parser ---------- */
const STATUS_WORDS=[
  [/\b(unfinished|stopped\s*after|finished\s*(?:the\s*)?season)\b/i,"unfinished"],
  [/\b(plan(?:ned)?\s*to\s*watch|ptw|to[\s-]?watch|want\s*to\s*watch|watchlist|backlog|not\s*started)\b/i,"plan"],
  [/\b(on[\s-]?hold|paused|hiatus)\b/i,"on_hold"],
  [/\b(dropped|abandoned|quit|gave\s*up)\b/i,"dropped"],
  [/\b(watching|currently|in[\s-]?progress|ongoing|airing|catching\s*up)\b/i,"watching"],
  [/\b(completed?|finished|done|watched|seen)\b/i,"completed"]];
const KIND_WORDS=[[/\b(donghua|chinese\s*anim\w*|c-?anime)\b/i,"donghua"],[/\b(cartoons?|western\s*anim\w*)\b/i,"cartoon"],[/\b(aeni|korean\s*anim\w*)\b/i,"aeni"],[/\banime\b/i,"anime"]];
const TYPE_WORDS=[[/\b(movies?|films?)\b/i,"Movie"],[/\bova\b/i,"OVA"],[/\bona\b/i,"ONA"],[/\bspecials?\b/i,"Special"],[/\b(tv|series|show)\b/i,"TV"],[/\bshorts?\b/i,"Short"]];
const YEAR_RE=/^(19[2-9]\d|20[0-4]\d)(?:\s*[-–]\s*(?:19|20)?\d{2,4}|\s*[-–]\s*present)?$/i;

function statusOf(s){for(const [re,k] of STATUS_WORDS)if(re.test(s))return k;return null}
function kindOf(s){for(const [re,k] of KIND_WORDS)if(re.test(s))return k;return null}
function typeOf(s){for(const [re,k] of TYPE_WORDS)if(re.test(s))return k;return null}
function genreOf(tok){const t=tok.toLowerCase().replace(/[.\s]+$/,"").trim();const g=GENRE_ALIAS[t];return g?(Array.isArray(g)?g:[g]):null}
function scoreOf(tok){
  let m=tok.match(/^(?:score|rating|rated|my\s*score)?\s*[:=]?\s*(\d{1,3}(?:\.\d+)?)\s*\/\s*(10|5|100)$/i);
  if(m){const v=parseFloat(m[1])/(+m[2])*10;if(v>0&&v<=10)return Math.max(1,Math.round(v))}
  m=tok.match(/^(?:score|rating|rated)\s*[:=]?\s*(\d{1,2}(?:\.\d+)?)$/i);
  if(m){const v=parseFloat(m[1]);if(v>0&&v<=10)return Math.max(1,Math.round(v))}
  const stars=(tok.match(/[★⭐]/g)||[]).length;
  if(stars&&/^[\s★⭐☆]+$/.test(tok)){return Math.min(10,stars*2)}
  if(/^\d{1,2}(\.\d)?$/.test(tok)){const v=parseFloat(tok);if(v>=1&&v<=10)return Math.round(v)}
  return null;
}
function epsOf(tok){
  let m=tok.match(/^(\d{1,4})\s*(?:\/|of)\s*(\d{1,4})\s*(?:eps?|episodes?)?$/i);
  if(m&&/ep/i.test(tok))return {w:+m[1],t:+m[2]};
  m=tok.match(/^(?:eps?\.?|episodes?)\s*(\d{1,4})(?:\s*(?:\/|of)\s*(\d{1,4}))?$/i);
  if(m)return {w:+m[1],t:m[2]?+m[2]:null};
  m=tok.match(/^(\d{1,4})\s*(?:eps?|episodes?)$/i);
  if(m)return {t:+m[1]};
  return null;
}
function classifyToken(tok,rec){
  const t=tok.trim().replace(/^[\s:=]+|[\s.]+$/g,"");if(!t)return true;
  if(/^[✅✔✓☑]$/.test(t)){rec.status=rec.status||"completed";return true}
  if(/^[❌✗✘]$/.test(t)){rec.status=rec.status||"dropped";return true}
  const y=t.match(YEAR_RE);if(y){rec.year=+y[1];return true}
  const wm=t.match(/^(?:watched|finished|seen)\s*(?:in)?\s*(19[5-9]\d|20[0-4]\d)$/i);if(wm){rec.watchedYear=+wm[1];rec.status=rec.status||"completed";return true}
  const sc=scoreOf(t);if(sc){rec.score=sc;return true}
  const sn=t.match(/^(\d{1,2})\s*seasons?$/i)||t.match(/^seasons?\s*[:=]?\s*(\d{1,2})$/i)||t.match(/^s(?:easons?)?\s*1\s*[-–]\s*s?(\d{1,2})$/i);if(sn){rec.seasonCount=+sn[1];return true}
  const ep=epsOf(t);if(ep){if(ep.w!=null)rec.epWatched=ep.w;if(ep.t!=null)rec.epTotal=ep.t;return true}
  const dm0=/^(sh[oō]u?nen|seinen|sh[oō]u?jo|josei|kodomo)$/i.test(t)?demoOf(t):null;if(dm0){rec.demo=dm0;return true}
  const g=genreOf(t);if(g){g.forEach(x=>{if(!rec.genres.includes(x))rec.genres.push(x)});return true}
  if(t.includes("/")){const ps=t.split("/").map(genreOf);if(ps.every(Boolean)){ps.flat().forEach(x=>{if(!rec.genres.includes(x))rec.genres.push(x)});return true}}
  if(/^(season|s)\s*\d+$/i.test(t)||/^(part|cour)\s*\d+$/i.test(t)){rec._titleAppend=(rec._titleAppend||[]).concat(t);return true}
  const words=t.split(/\s+/).length;
  if(words<=4){
    let hit=false;const st=statusOf(t);if(st){rec.status=st;hit=true}
    const k=kindOf(t);if(k){rec.kind=k;hit=true}
    const ty=typeOf(t);if(ty){rec.type=ty;hit=true}
    if(hit)return true;
  }
  return false;
}
function parseSegment(seg,rec){
  const toks=seg.split(/\s*[,;]\s*|\s+&\s+|\s+and\s+/i);
  const left=[];
  toks.forEach(tk=>{if(!classifyToken(tk,rec))left.push(tk.trim())});
  if(left.length===0)return {consumed:true,left:[]};
  if(left.length===toks.length)return {consumed:false,left:[seg.trim()]};
  return {consumed:true,left};
}
function parseLine(raw,ctx){
  let line=raw.replace(/ /g," ").trim();
  line=line.replace(/^(?:[-*•·●▪◦>–—]+|\d{1,4}[.)]|\[[ xX✓]?\]|☐)\s*/,"");
  let checkMark=null;
  if(/[✅✔✓☑]/.test(line)){checkMark="completed";line=line.replace(/[✅✔✓☑]/g," ")}
  if(/❌/.test(line)){checkMark="dropped";line=line.replace(/❌/g," ")}
  line=line.replace(/\s+/g," ").trim();
  if(!line)return null;
  const rec={title:"",genres:[],flags:[],rawLine:raw.trim()};
  const meta=[];
  // bracketed groups are always metadata candidates
  let title=line.replace(/[(\[{]([^()\[\]{}]*)[)\]}]/g,(m,inner)=>{meta.push({text:inner,br:true});return " "}).trim();
  // split on separators
  const parts=title.split(/\s+[-–—|•·]\s+|\s*\t\s*|\s+[:>]\s+(?=\S)/).map(s=>s.trim()).filter(Boolean);
  title=parts.shift()||"";
  parts.forEach(p=>meta.push({text:p,br:false}));
  // inline score in title part: "Naruto 8/10"
  title=title.replace(/\s*[-:]?\s*(\d{1,3}(?:\.\d+)?)\s*\/\s*(10|5|100)\s*$/,(m)=>{const s=scoreOf(m.replace(/^[\s:-]+/,""));if(s){rec.score=s;return ""}return m}).trim();
  title=title.replace(/\s+[★⭐]+\s*$/,m=>{rec.score=Math.min(10,(m.match(/[★⭐]/g)||[]).length*2);return ""}).trim();
  const leftovers=[];let titleExtra=[];
  meta.forEach((mseg,i)=>{
    const r=parseSegment(mseg.text,rec);
    if(!r.consumed){
      // unbracketed segment right after the title with nothing recognizable = subtitle
      if(!mseg.br&&leftovers.length===0&&meta.slice(0,i).every(x=>!x.br||true)&&i===meta.findIndex(x=>!x.br)){titleExtra.push(mseg.text);return}
      if(mseg.br&&/^(season|part|s)\s*\d+|^\d+(st|nd|rd|th)\s*season/i.test(mseg.text)){titleExtra.push("("+mseg.text+")");return}
      leftovers.push(mseg.text);
    }else r.left.forEach(x=>leftovers.push(x));
  });
  if(titleExtra.length)title=[title,...titleExtra.filter(x=>!x.startsWith("("))].join(" - ")+titleExtra.filter(x=>x.startsWith("(")).map(x=>" "+x).join("");
  if(rec._titleAppend){title+=" "+rec._titleAppend.join(" ");delete rec._titleAppend}
  // year stuck to the end of an unbracketed title: "Your Name 2016"
  if(!rec.year){const m=title.match(/\s(19[5-9]\d|20[0-4]\d)$/);if(m&&title.length>6){rec.year=+m[1];title=title.slice(0,-5).trim();rec.flags.push(`Read ${m[1]} as the release year from the end of the title`)}}
  title=title.replace(/[\s\-–—:|,;]+$/,"").trim();
  rec.title=title;
  if(checkMark&&!rec.status)rec.status=checkMark;
  if(!rec.status&&ctx.status){rec.status=ctx.status}
  if(!rec.kind&&ctx.kind)rec.kind=ctx.kind;
  if(!rec.type&&ctx.type)rec.type=ctx.type;
  if(!rec.watchedYear&&ctx.watchedYear)rec.watchedYear=ctx.watchedYear;
  if(leftovers.length){rec.notes=leftovers.join("; ");rec.flags.push(`Didn’t recognize “${leftovers.join("”, “")}”. Kept it in notes`)}
  if(!rec.title){return null}
  return rec;
}
function headerOf(line){
  let l=line.replace(/ /g," ").trim();
  const md=/^#{1,6}\s+/.test(l);l=l.replace(/^#{1,6}\s+/,"").replace(/^[*_]+|[*_]+$/g,"").trim();
  const colon=/:\s*$/.test(l);l=l.replace(/:\s*$/,"").trim();
  if(!(md||colon))return null;
  if(l.length>48||/\d{1,2}\s*\/\s*10/.test(l))return null;
  const h={};
  const st=statusOf(l);if(st)h.status=st;
  const k=kindOf(l);if(k)h.kind=k;
  const ty=typeOf(l);if(ty&&!/\bshow/i.test(l)||/movies?|films?/i.test(l))h.type=typeOf(l);
  const y=l.match(/\b(19[5-9]\d|20[0-4]\d)\b/);if(y)h.watchedYear=+y[1];
  h.label=l;return h;
}
function parseCSV(text){
  const delim=text.split("\n")[0].includes("\t")?"\t":",";
  const rows=[];let row=[],cur="",q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
    else if(c==='"')q=true;else if(c===delim){row.push(cur);cur=""}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cur);rows.push(row);row=[];cur=""}
    else cur+=c}
  if(cur||row.length){row.push(cur);rows.push(row)}
  return rows.filter(r=>r.some(x=>x.trim()));
}
function looksLikeCSV(text){const first=text.split(/\r?\n/)[0]||"";return /(^|[,\t])\s*"?(title|name|anime|show)"?\s*([,\t]|$)/i.test(first)&&/[,\t]/.test(first)}
function fromCSV(text){
  const rows=parseCSV(text);const head=rows.shift().map(h=>h.trim().toLowerCase());
  const col=re=>head.findIndex(h=>re.test(h));
  const di=head.findIndex(h=>/demograph|audience|target/.test(h));
  const ix={title:col(/^(title|name|anime|show)/),alt:col(/(alt|english|japanese|native|other).*title|romaji/),year:col(/^(year|release|aired|premiere)/),score:col(/score|rating|rated/),status:col(/status|state/),genres:col(/genre|tags?/),type:col(/^(type|format)/),kind:col(/kind|origin|country|category/),eps:col(/^(episodes?|eps|total)/),prog:col(/progress|watched\s*ep/),wy:col(/watched|year\s*seen|finished/),notes:col(/notes?|comment|review/)};
  return rows.map(r=>{
    const g=i=>i>=0?(r[i]||"").trim():"";
    const rec={title:g(ix.title),genres:[],flags:[],rawLine:r.join(" | ")};
    if(!rec.title)return null;
    if(g(ix.alt))rec.altTitle=g(ix.alt);
    const y=g(ix.year).match(/(19|20)\d\d/);if(y)rec.year=+y[0];
    if(g(ix.score)){const s=scoreOf(g(ix.score));if(s)rec.score=s;else rec.flags.push(`Couldn’t read score “${g(ix.score)}”`)}
    if(g(ix.status)){const s=statusOf(g(ix.status));if(s)rec.status=s;else rec.flags.push(`Unknown status “${g(ix.status)}”`)}
    g(ix.genres).split(/[,;/|]/).forEach(t=>{t=t.trim();if(!t)return;const gg=genreOf(t);(gg||[t]).forEach(x=>{if(!rec.genres.includes(x))rec.genres.push(x)})});
    if(g(ix.type))rec.type=typeOf(g(ix.type))||TYPES.find(t=>t.toLowerCase()===g(ix.type).toLowerCase())||undefined;
    if(g(ix.kind))rec.kind=kindOf(g(ix.kind))||(/japan/i.test(g(ix.kind))?"anime":/china/i.test(g(ix.kind))?"donghua":/korea/i.test(g(ix.kind))?"aeni":/us|america|west/i.test(g(ix.kind))?"cartoon":/other|filipin/i.test(g(ix.kind))?"other":undefined);
    {const si=head.findIndex(h=>/^seasons?$/.test(h));if(si>=0&&toInt(r[si])!=null)rec.seasonCount=toInt(r[si])}
    if(toInt(g(ix.eps))!=null)rec.epTotal=toInt(g(ix.eps));
    if(g(ix.prog)){const e=g(ix.prog).match(/(\d+)(?:\s*\/\s*(\d+))?/);if(e){rec.epWatched=+e[1];if(e[2])rec.epTotal=+e[2]}}
    const wy=g(ix.wy).match(/(19|20)\d\d/);if(wy)rec.watchedYear=+wy[0];
    if(g(ix.notes))rec.notes=g(ix.notes);
    if(di>=0&&demoOf(r[di]))rec.demo=demoOf(r[di]);
    rec.genres=rec.genres.filter(x=>{const dm=/^(sh[oō]u?nen|seinen|sh[oō]u?jo|josei)$/i.test(x)?demoOf(x):null;if(dm){rec.demo=rec.demo||dm;return false}return true});
    return rec;
  }).filter(Boolean);
}
function parseBulk(text){
  text=text.replace(/\r\n?/g,"\n");
  if(looksLikeCSV(text))return fromCSV(text);
  const out=[];const ctx={};
  text.split("\n").forEach(raw=>{
    if(!raw.trim()){return}
    const h=headerOf(raw);
    if(h){Object.keys(ctx).forEach(k=>delete ctx[k]);Object.assign(ctx,h);return}
    const rec=parseLine(raw,ctx);if(rec)out.push(rec);
  });
  return out;
}
function finalizeRows(rows,defaultStatus){
  const lib=new Map(items().map(x=>[norm(x.title),x]));
  const seen=new Map();
  return rows.map((r,i)=>{
    const row={...r,_i:i,_include:true};
    row.kind=row.kind||null;row.type=row.type||null;
    if(!row.status){row.status=defaultStatus;row._statusGuessed=true}
    const n=norm(row.title);
    if(seen.has(n)){const prev=seen.get(n);prev._include=false;prev._dup="batch"}
    if(lib.has(n)){row._dup="library";row._existingId=lib.get(n).id}
    seen.set(n,row);
    if(row.status==="completed"&&row.epTotal&&row.epWatched==null)row.epWatched=row.epTotal;
    return row;
  });
}
function rowFlags(r){
  const f=[...(r.flags||[])];
  if(r._dup==="batch")f.unshift("Listed again further down, so that line is used instead");
  if(!r.year)f.push("No release year");
  if(!r.kind)f.push("Kind not set");
  if(r._statusGuessed)f.push(`No status found, using “${ST_LABEL[r.status]}”`);
  if(r.title.length>80)f.push("Very long title, may contain notes");
  return f;
}

/* ---------- bulk import sheet ---------- */
let bulk={rows:[],defaultStatus:"completed",stage:"paste",text:""};
function openBulk(){bulk={rows:[],defaultStatus:"completed",stage:"paste",text:bulk.text||""};drawBulk()}
function drawBulk(){
  if(bulk.stage==="paste"){
    openSheet(`
      <header><h2>Bulk import</h2><button class="x" data-close aria-label="Close">×</button></header>
      <div class="body">
        <p class="help">In Google Docs, select all (Ctrl/⌘ + A), copy, and paste below. One title per line. Anything else on the line is read if it looks like a year, score, status, genre, format or number of seasons (e.g. <code>3 seasons</code>). Headings ending in a colon, such as <code>Completed:</code>, <code>Movies:</code>, <code>Donghua:</code> or <code>2023:</code>, apply to the lines under them. A spreadsheet export (.csv) with a Title column also works.</p>
        <p class="help">Examples that read cleanly: <code>Attack on Titan (2013) - Action, Drama - 9/10 - completed</code> · <code>Mo Dao Zu Shi | donghua | 10</code> · <code>Your Name movie 2016 ✅</code></p>
        <div class="field"><label for="bText">Your list</label><textarea id="bText" rows="12" placeholder="Paste your list here" autofocus>${esc(bulk.text)}</textarea></div>
        <div class="form-grid">
          <div class="field c3"><label for="bDef">Lines with no status become</label><select id="bDef">${STATUSES.map(s=>`<option value="${s.k}"${s.k===bulk.defaultStatus?" selected":""}>${s.label}</option>`).join("")}</select></div>
          <div class="field c3" style="justify-content:flex-end"><button type="button" class="btn" id="bFile">Upload a .txt or .csv instead</button></div>
        </div>
      </div>
      <div class="foot-bar"><span class="sp help" id="bCount"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="bRead">Read my list</button></div>`,true);
    const upd=()=>{const n=$("#bText").value.split(/\n/).filter(x=>x.trim()).length;$("#bCount").textContent=n?`${n} non-empty lines`:""};upd();
    $("#bText").oninput=()=>{bulk.text=$("#bText").value;upd()};
    $("#bDef").onchange=e=>bulk.defaultStatus=e.target.value;
    $("#bFile").onclick=()=>$("#fileText").click();
    $("#bRead").onclick=()=>{
      const text=$("#bText").value;if(!text.trim()){toast("Paste your list first.");return}
      bulk.text=text;bulk.rows=finalizeRows(parseBulk(text),bulk.defaultStatus);
      if(!bulk.rows.length){toast("No titles found in that text.");return}
      bulk.stage="review";drawBulk();
    };
    return;
  }
  const inc=bulk.rows.filter(r=>r._include);
  const flagged=bulk.rows.filter(r=>r._include&&rowFlags(r).length).length;
  const upd=inc.filter(r=>r._dup==="library").length;
  const sheet=openSheet(`
    <header><h2>Check ${bulk.rows.length} titles</h2><button class="x" data-close aria-label="Close">×</button></header>
    <div class="body">
      <div class="isum"><span><b>${inc.length-upd}</b> new</span><span><b>${upd}</b> will update shows you already have</span><span><b>${flagged}</b> have something to check</span><span><b>${bulk.rows.length-inc.length}</b> skipped</span></div>
      <p class="help">Fix anything here, or import as is: titles with open questions get a <b>Needs review</b> tab in your library so you can sort them out later.</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        <select id="bShow" style="width:auto"><option value="all">Show all rows</option><option value="flag">Only rows to check</option></select>
      </div>
      <div class="progressline" id="bProg" hidden><b></b></div>
      <div class="help" id="bAIMsg"></div>
      <div class="irows" id="bRows"></div>
    </div>
    <div class="foot-bar"><button class="btn ghost" id="bBack">← Edit text</button><span class="sp"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="bGo"${inc.length?"":" disabled"}>${upd?`Import (${inc.length-upd} new, ${upd} updates)`:`Import ${inc.length} titles`}</button></div>`,true);
  const showOnly=bulk._show||"all";$("#bShow").value=showOnly;
  const rowsEl=$("#bRows");
  const kindOpts=v=>`<option value="">—</option>`+KINDS.map(k=>`<option value="${k.k}"${k.k===v?" selected":""}>${k.label}</option>`).join("");
  const typeOpts=v=>`<option value="">—</option>`+TYPES.map(t=>`<option${t===v?" selected":""}>${t}</option>`).join("");
  const stOpts=v=>STATUSES.map(s=>`<option value="${s.k}"${s.k===v?" selected":""}>${s.label}</option>`).join("");
  const scOpts=v=>`<option value="">—</option>`+Array.from({length:10},(_,i)=>`<option value="${10-i}"${v===10-i?" selected":""}>${10-i}</option>`).join("");
  rowsEl.innerHTML=bulk.rows.map(r=>{
    const f=rowFlags(r);if(showOnly==="flag"&&(!f.length||!r._include))return "";
    const i=r._i;
    return `<div class="irow${r._include?"":" off"}${f.length?" flagged":""}" data-i="${i}">
      <label class="inc check" title="Include"><input type="checkbox" data-f="_include" id="inc${i}"${r._include?" checked":""} aria-label="Include ${esc(r.title)}"></label>
      <div class="field tt"><label for="t${i}">Title</label><input type="text" id="t${i}" data-f="title" value="${esc(r.title)}"></div>
      <div class="field"><label for="s${i}">Status</label><select id="s${i}" data-f="status">${stOpts(r.status)}</select></div>
      <div class="field"><label for="sc${i}">Score</label><select id="sc${i}" data-f="score">${scOpts(r.score)}</select></div>
      <div class="field"><label for="y${i}">Year</label><input type="number" id="y${i}" data-f="year" inputmode="numeric" value="${esc(r.year||"")}"></div>
      <div class="field"><label for="k${i}">Kind</label><select id="k${i}" data-f="kind">${kindOpts(r.kind)}</select></div>
      <div class="field"><label for="dm${i}">Demographic</label><select id="dm${i}" data-f="demo"><option value="">—</option>${DEMOS.map(x=>`<option value="${x.k}"${x.k===r.demo?" selected":""}>${x.label}</option>`).join("")}</select></div>
      <div class="field"><label for="ty${i}">Format</label><select id="ty${i}" data-f="type">${typeOpts(r.type)}</select></div>
      <div class="field"><label for="sn${i}">Seasons</label><input type="number" id="sn${i}" data-f="seasonCount" min="0" inputmode="numeric" value="${esc(r.type==="Movie"?"":(r.seasonCount||1))}"></div>
      <div class="field genres"><label for="g${i}">Genres</label><input type="text" id="g${i}" data-f="genres" value="${esc((r.genres||[]).join(", "))}" placeholder="Action, Fantasy"></div>
      <div class="under">${r._dup==="library"&&r._include?`<span class="flag upd">Updates the one in your library</span>`:""}${f.map(x=>`<span class="flag">${esc(x)}</span>`).join("")}<span class="raw" title="Original line">${esc(r.rawLine.length>120?r.rawLine.slice(0,117)+"…":r.rawLine)}</span></div>
    </div>`}).join("")||`<div class="empty">No rows need checking.</div>`;
  rowsEl.addEventListener("change",e=>{
    const el=e.target;const f=el.dataset.f;if(!f)return;const i=+el.closest(".irow").dataset.i;const r=bulk.rows.find(x=>x._i===i);
    if(f==="_include"){r._include=el.checked;drawBulk();return}
    if(f==="score")r.score=safeScore(el.value);
    else if(f==="seasonCount")r.seasonCount=toInt(el.value);
    else if(f==="year")r.year=toInt(el.value);
    else if(f==="genres"){r.genres=[];el.value.split(/[,;/]/).forEach(t=>{t=t.trim();if(!t)return;(genreOf(t)||[t]).forEach(x=>{if(!r.genres.includes(x))r.genres.push(x)})})}
    else if(f==="status"){r.status=el.value;r._statusGuessed=false}
    else r[f]=el.value||null;
  });
  $("#bShow").onchange=e=>{bulk._show=e.target.value;drawBulk()};
  $("#bBack").onclick=()=>{bulk.stage="paste";drawBulk()};
  $("#bGo").onclick=()=>runImport();
}
$("#fileText").addEventListener("change",async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  const text=await f.text();bulk.text=text;
  if($("#bText")){$("#bText").value=text;$("#bText").dispatchEvent(new Event("input"))}
});

function mergeImported(ex,r,now){
  const out={...ex,updatedAt:now,rawLine:r.rawLine||ex.rawLine||null};
  if(r.altTitle)out.altTitle=r.altTitle;
  ["kind","demo","type","year","watchedYear"].forEach(k=>{if(r[k])out[k]=r[k]});
  const statusChanged=!r._statusGuessed&&r.status&&r.status!==ex.status;
  if(!r._statusGuessed&&r.status)out.status=r.status;
  if(r.genres&&r.genres.length)out.genres=[...r.genres];
  if(r.notes&&!(ex.notes||"").includes(r.notes))out.notes=ex.notes?`${ex.notes}\n${r.notes}`:r.notes;
  if(r.score&&r.score!==ex.score){
    out.score=r.score;out.scoreDate=now;
  }
  if(out.type==="Movie")out.seasons=[];
  else{
    const old=seasonsOf(ex),cnt=Math.max(1,r.seasonCount||old.length||1);
    out.seasons=Array.from({length:cnt},(_,j)=>{const o={...(old[j]||{}),n:j+1};
      if(out.status==="completed")o.watched=true;
      else if(statusChanged&&(out.status==="dropped"||out.status==="plan"))o.watched=false;
      else if(statusChanged&&out.status==="unfinished")o.watched=j===0||!!o.watched;
      else o.watched=!!o.watched;
      return o});
  }
  const left=[];if(!out.year)left.push("No release year");if(!out.kind)left.push("Kind not set");
  out.flags=left;out.needsReview=left.length>0;
  return out;
}
async function runImport(){
  const inc=bulk.rows.filter(r=>r._include&&r.title&&r.title.trim());
  if(!inc.length)return;
  const now=Date.now();
  const docs=inc.map((r,k)=>{
    const ex=r._existingId&&store.items.get(r._existingId);
    if(ex)return mergeImported(ex,r,now-k);
    const flags=rowFlags(r);
    return {id:newId()+k.toString(36),title:r.title.trim(),altTitle:r.altTitle||null,kind:r.kind||null,demo:r.demo||null,type:r.type||null,year:r.year||null,status:r.status,
      score:r.score||null,scoreDate:r.score?now:null,scoreHistory:[],genres:r.genres||[],watchedYear:r.watchedYear||null,notes:r.notes||null,
      seasons:r.type==="Movie"?[]:Array.from({length:Math.max(1,r.seasonCount||1)},(_,j)=>({n:j+1,watched:r.status==="completed"||(r.status==="unfinished"&&j===0)})),
      favorite:false,rewatches:null,startDate:null,finishDate:null,needsReview:flags.length>0,flags,rawLine:r.rawLine||null,
      createdAt:now,updatedAt:now-k,source:"bulk"}});
  const go=$("#bGo");go.disabled=true;$("#bBack").disabled=true;
  const prog=$("#bProg");prog.hidden=false;const bar=prog.querySelector("b");bar.style.width="0";
  $("#bAIMsg").textContent=`Saving 0 of ${docs.length}…`;
  const failed=await writeMany(docs,(d,t)=>{bar.style.width=Math.round(d/t*100)+"%";$("#bAIMsg").textContent=`Saving ${d} of ${t}…`},4);
  if(failed.length){$("#bAIMsg").textContent=`${docs.length-failed.length} saved. ${failed.length} failed: ${errMsg(failed[0].e)}`;go.disabled=false;
    const failedIds=new Set(failed.map(f=>f.it.title));bulk.rows.forEach(r=>{if(!failedIds.has(r.title.trim()))r._include=false});return}
  const nr=docs.filter(d=>d.needsReview).length;
  const nUpd=inc.filter(r=>r._existingId&&store.items.get(r._existingId)).length;
  setTimeout(()=>findPosters(docs,false),1500);
  bulk.text="";closeSheet();
  state.status=nr?"review":"all";render();
  toast(`${nUpd?`Added ${docs.length-nUpd} new, updated ${nUpd}`:`Imported ${docs.length} titles`}${nr?`. ${nr} are in Needs review`:""}`);
}

/* ---------- export / restore / delete all ---------- */
async function exportFile(kind){
  const list=items();if(!list.length){toast("Your library is empty, nothing to download yet.");return}
  let data,filename;const stamp=new Date().toISOString().slice(0,10);
  if(kind==="json"){data=JSON.stringify({app:"cel-archive",version:1,exportedAt:new Date().toISOString(),items:list},null,2);filename=`cel-archive-backup-${stamp}.json`}
  else{
    const cols=["title","altTitle","kind","demographic","type","year","status","score","previousScores","seasons","seasonEffects","genres","watchedYear","startDate","finishDate","rewatches","favorite","notes"];
    const q=v=>{v=Array.isArray(v)?v.join(", "):(v==null?"":String(v));if(cols&&kind)v=v;return /[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v};
    data=[cols.join(","),...list.map(it=>cols.map(c=>c==="status"?q(ST_LABEL[it.status]):c==="kind"?q(KIND_LABEL[it.kind]||""):c==="demographic"?q(DEMO_LABEL[it.demo]||""):c==="previousScores"?q((it.scoreHistory||[]).map(h=>h.score).join(" > ")):c==="seasons"?q(seasonsOf(it).length||""):c==="seasonEffects"?q(seasonsOf(it).filter(x=>x.effect!=null).map(x=>`S${x.n} ${x.effect>0?"+":""}${x.effect}`).join(" | ")):q(it[c])).join(","))].join("\n");
    filename=`cel-archive-${stamp}.csv`;
  }
  if(saveBlob(new Blob([data],{type:kind==="json"?"application/json":"text/csv"}),filename)){if(kind==="json"){lsSet("celarchive.lastBackup",String(Date.now()));store.emit()}toast(`Downloaded ${filename}`);return}
  openSheet(`<header><h2>Copy your ${kind.toUpperCase()}</h2><button class="x" data-close aria-label="Close">×</button></header>
    <div class="body"><p class="help">Downloads aren’t available in this view. Copy the text below and save it as <code>${esc(filename)}</code>.</p>
    <textarea id="cpText" rows="14" readonly class="mono">${esc(data)}</textarea></div>
    <div class="foot-bar"><span class="sp"></span><button class="btn" data-close>Close</button><button class="btn primary" id="cpBtn">Copy</button></div>`,true);
  $("#cpBtn").onclick=async()=>{const t=$("#cpText");try{await navigator.clipboard.writeText(t.value);toast("Copied")}catch(e){t.focus();t.select();toast("Selected. Press Ctrl/⌘ + C to copy")}};
}
$("#fileJson").addEventListener("change",async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  let parsed;try{parsed=JSON.parse(await f.text())}catch(err){toast("That file isn’t a Cel Archive backup (.json). Save one from More → Save backup file on your other device.");return}
  const arr=Array.isArray(parsed)?parsed:parsed&&parsed.items;
  if(!Array.isArray(arr)||!arr.length){toast("No titles found in that backup.");return}
  const docs=arr.filter(x=>x&&x.title).map(x=>({...x,id:typeof x.id==="string"&&/^[\w\-.~:@+]+$/.test(x.id)?x.id:newId()}));
  const byTitle=new Map(items().map(x=>[norm(x.title),x]));
  let newer=0,added=0,older=0;
  docs.forEach(d=>{const ex=store.items.get(d.id)||byTitle.get(norm(d.title));if(!ex)added++;else if((d.updatedAt||0)>(ex.updatedAt||0))newer++;else older++});
  const when=parsed&&parsed.exportedAt?new Date(parsed.exportedAt).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"}):"";
  openSheet(`<header><h2>Load backup</h2><button class="x" data-close aria-label="Close">×</button></header>
    <div class="body">
      <p class="help" style="margin:0">Backup${when?` saved ${esc(when)}`:""} with <b>${docs.length}</b> titles. This device has <b>${store.items.size}</b>.</p>
      <div class="isum"><span><b>${added}</b> new here</span><span><b>${newer}</b> edited more recently in the backup</span><span><b>${older}</b> already up to date here</span></div>
      <div class="flagbox" style="border-color:var(--line)">
        <b>Merge (recommended)</b>
        <span class="help">Adds the new titles and updates shows you changed more recently on the other device. Matches shows by title, so nothing gets doubled. Nothing here is deleted.</span>
      </div>
      <div class="flagbox" style="border-color:var(--line)">
        <b>Replace</b>
        <span class="help">Makes this device an exact copy of the backup. Anything only on this device is deleted.</span>
      </div>
      <div class="progressline" id="rsProg" hidden><b></b></div>
    </div>
    <div class="foot-bar"><button class="btn danger" id="rsReplace">Replace</button><span class="sp"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="rsMerge">Merge</button></div>`);
  const run=async mode=>{
    $("#rsMerge").disabled=$("#rsReplace").disabled=true;const prog=$("#rsProg");prog.hidden=false;const bar=prog.querySelector("b");
    let list=[];
    if(mode==="replace"){
      const keep=new Set(docs.map(d=>d.id));const gone=[...store.items.keys()].filter(id=>!keep.has(id));
      for(const id of gone){try{await withRetry(()=>store.remove(id))}catch(e){}}
      list=docs;
    }else{
      const map=new Map(items().map(x=>[norm(x.title),x]));
      docs.forEach(d=>{const ex=store.items.get(d.id)||map.get(norm(d.title));
        if(!ex)list.push(d);else if((d.updatedAt||0)>(ex.updatedAt||0))list.push({...d,id:ex.id})});
    }
    const failed=await writeMany(list,(n,t)=>{bar.style.width=Math.round(n/t*100)+"%"},4);
    closeSheet();
    toast(failed.length?`${list.length-failed.length} saved, ${failed.length} failed. ${errMsg(failed[0].e)}`:mode==="replace"?`This device now matches the backup (${docs.length} titles).`:`Merged: ${added} added, ${newer} updated.`);
  };
  $("#rsMerge").onclick=()=>run("merge");
  let armed=false;$("#rsReplace").onclick=()=>{if(!armed){armed=true;$("#rsReplace").classList.add("armed");$("#rsReplace").textContent="Tap again to replace";return}run("replace")};
});
function openDeleteAll(){
  const n=store.items.size;if(!n){toast("Your library is already empty.");return}
  openSheet(`<header><h2>Delete entire library</h2><button class="x" data-close aria-label="Close">×</button></header>
    <div class="body"><p class="help">This permanently removes all <b>${n}</b> titles on every device. Download a backup first if you might want them back.</p>
    <div class="field"><label for="daIn">Type DELETE to confirm</label><input type="text" id="daIn" autocomplete="off" autofocus></div>
    <div class="progressline" id="daProg" hidden><b></b></div></div>
    <div class="foot-bar"><button class="btn" id="daBackup">Download backup first</button><span class="sp"></span><button class="btn" data-close>Cancel</button><button class="btn danger" id="daGo" disabled>Delete ${n} titles</button></div>`);
  $("#daIn").oninput=e=>$("#daGo").disabled=e.target.value.trim()!=="DELETE";
  $("#daBackup").onclick=()=>exportFile("json");
  $("#daGo").onclick=async()=>{
    $("#daGo").disabled=true;const ids=[...store.items.keys()];const prog=$("#daProg");prog.hidden=false;
    let i=0,done=0;const worker=async()=>{while(i<ids.length){const id=ids[i++];try{await withRetry(()=>store.remove(id))}catch(e){}prog.querySelector("b").style.width=Math.round(++done/ids.length*100)+"%"}};
    await Promise.all([worker(),worker(),worker(),worker()]);
    closeSheet();toast("Library deleted");
  };
}

/* XLSX-BUILDER-START */
function buildWorkbook(ExcelJS,list,opts){
  opts=opts||{};
  list=list.map(it=>({...it,score:safeScore(it.score)}));/* backstop: never feed an out-of-range score to the sheet */
  const STL={watching:"Watching",completed:"Completed",unfinished:"Unfinished",on_hold:"On hold",dropped:"Dropped",plan:"Plan to watch"};
  const STC={watching:["FF23805A","FFE3F2EA"],completed:["FF2C5FB3","FFE2EAF8"],unfinished:["FF7A4FB5","FFEFE7F9"],on_hold:["FF9A6C0C","FFF8EED6"],dropped:["FFA83246","FFF6E0E4"],plan:["FF5F6371","FFECEDF0"]};
  const KL={anime:"Anime",donghua:"Donghua",cartoon:"Cartoon",aeni:"Aeni (Korean)",other:"Other"};
  const SL={10:"Masterpiece",9:"Great",8:"Very good",7:"Good",6:"Fine",5:"Average",4:"Bad",3:"Very bad",2:"Horrible",1:"Appalling"};
  const SCOREFILL={10:"FF1E7A4F",9:"FF2E8B57",8:"FF5BA85B",7:"FF94BF4E",6:"FFC9C443",5:"FFE0B040",4:"FFE08A3C",3:"FFD9663A",2:"FFC94A3A",1:"FFA8323A"};
  const INK="FF171A28",ACC="FFD3305A",PAPER="FFFAFBF6",ZEBRA="FFF1F3EC",LINE="FFD5D9CF",MUTED="FF5B6070";
  const FONT="Arial";
  const order={watching:0,completed:1,unfinished:2,on_hold:3,dropped:4,plan:5};
  const rows=[...list].sort((a,b)=>(order[a.status]??9)-(order[b.status]??9)||(b.score||0)-(a.score||0)||String(a.title).localeCompare(String(b.title)));
  const scored=list.filter(x=>x.score);
  const mean=scored.length?scored.reduce((s,x)=>s+x.score,0)/scored.length:null;
  const seas=list.reduce((s,x)=>s+(Array.isArray(x.seasons)?x.seasons.filter(y=>y.watched).length:0),0);
  const kc=k=>list.filter(x=>x.status==="completed"&&kindMatch(x.kind,k)).length;
  const done=list.filter(x=>x.status==="completed").length;
  const today=new Date().toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"});
  const owner=(opts.owner||"").trim();
  const heading=owner?`${owner}’s Animation Library`:"My Animation Library";

  const wb=new ExcelJS.Workbook();wb.creator="Cel Archive";wb.created=new Date();
  const thin={style:"thin",color:{argb:LINE}};
  const fill=c=>({type:"pattern",pattern:"solid",fgColor:{argb:c}});

  /* ---- Library sheet ---- */
  const ws=wb.addWorksheet("Library",{properties:{tabColor:{argb:ACC}},views:[{state:"frozen",ySplit:5,xSplit:2,showGridLines:false}]});
  const cols=[
    {h:"#",w:5},{h:"Title",w:38},{h:"Other title",w:26},{h:"Kind",w:12},{h:"Format",w:10},{h:"Year",w:7},
    {h:"Status",w:15},{h:"Score",w:7},{h:"Rating",w:13},{h:"Seasons",w:18},{h:"Genres",w:30},{h:"Watched",w:9},{h:"♥",w:4},{h:"Notes",w:40}];
  ws.columns=cols.map(c=>({width:c.w}));
  const last=cols.length;
  ws.mergeCells(1,1,1,last);ws.mergeCells(2,1,2,last);ws.mergeCells(3,1,3,last);
  const t=ws.getCell(1,1);t.value=heading;t.font={name:"Arial Black",size:22,color:{argb:"FFFFFFFF"}};t.alignment={vertical:"middle",indent:1};
  const s=ws.getCell(2,1);
  s.value=`${done} watched   ·   ${kc("anime")} anime   ·   ${kc("donghua")} donghua   ·   ${kc("cartoon")} cartoons   ·   ${seas} seasons   ·   mean score ${mean?mean.toFixed(2):"—"}`;
  s.font={name:FONT,size:11,color:{argb:"FFE8EAF0"}};s.alignment={vertical:"middle",indent:1};
  const d=ws.getCell(3,1);d.value=`Shared ${today} from Cel Archive`;d.font={name:FONT,size:9,italic:true,color:{argb:"FF9BA1B4"}};d.alignment={vertical:"top",indent:1};
  for(let r=1;r<=3;r++)for(let c=1;c<=last;c++)ws.getCell(r,c).fill=fill(INK);
  ws.getRow(1).height=40;ws.getRow(2).height=20;ws.getRow(3).height=18;
  for(let c=1;c<=last;c++)ws.getCell(4,c).fill=fill(ACC);ws.getRow(4).height=5;
  const hr=ws.getRow(5);hr.height=24;
  cols.forEach((c,i)=>{const cell=hr.getCell(i+1);cell.value=c.h;cell.font={name:FONT,bold:true,size:10,color:{argb:INK}};cell.fill=fill("FFE3E6DD");
    cell.alignment={vertical:"middle",horizontal:[0,5,7,11,12].includes(i)?"center":"left",indent:[0,5,7,11,12].includes(i)?0:1};cell.border={bottom:{style:"medium",color:{argb:INK}}}});
  rows.forEach((it,k)=>{
    const r=ws.getRow(6+k);r.height=20;
    const ssA=Array.isArray(it.seasons)?it.seasons:[];const ssW=ssA.filter(y=>y.watched).length;
    const fxs=ssA.filter(y=>y.effect!=null&&y.effect!==0).map(y=>`S${y.n} ${y.effect>0?"+":"−"}${Math.abs(y.effect)}`).join(", ");
    const epTxt=(it.type==="Movie"?"Film":(ssA.length?(it.status==="completed"?String(ssA.length):`${ssW} / ${ssA.length}`):""))+(fxs?`  (${fxs})`:"");
    const prevS=(it.scoreHistory||[]).slice(-1)[0];
    const vals=[k+1,it.title||"",it.altTitle||"",KL[it.kind]||"",it.type||"",it.year||"",STL[it.status]||"",it.score||"",(it.score?SL[Math.round(it.score)]:"")+(prevS&&prevS.score!==it.score?` (was ${prevS.score})`:""),epTxt,[({shounen:"Shounen",seinen:"Seinen",shoujo:"Shoujo",josei:"Josei",kodomo:"Kids",general:"General"})[it.demo],(it.genres||[]).join(", ")].filter(Boolean).join(" · "),it.watchedYear||"",it.favorite?"♥":"",it.notes||""];
    const base=k%2?ZEBRA:PAPER;
    vals.forEach((v,i)=>{
      const cell=r.getCell(i+1);cell.value=v;cell.fill=fill(base);cell.border={bottom:thin};
      cell.font={name:FONT,size:10,color:{argb:i===0||i===2||i===13?MUTED:INK}};
      cell.alignment={vertical:"middle",horizontal:[0,5,7,9,11,12].includes(i)?"center":"left",indent:[0,5,7,9,11,12].includes(i)?0:1,wrapText:i===13};
    });
    r.getCell(2).font={name:FONT,size:10.5,bold:true,color:{argb:INK}};
    const sc=STC[it.status];if(sc){const c=r.getCell(7);c.fill=fill(sc[1]);c.font={name:FONT,size:10,bold:true,color:{argb:sc[0]}}}
    if(it.score){const c=r.getCell(8);c.fill=fill(SCOREFILL[Math.round(it.score)]);c.font={name:"Arial Black",size:11,color:{argb:"FFFFFFFF"}};
      r.getCell(9).font={name:FONT,size:9.5,italic:true,color:{argb:MUTED}}}
    r.getCell(13).font={name:FONT,size:12,color:{argb:ACC}};
    if(it.notes&&String(it.notes).length>60)r.height=Math.min(80,20+Math.ceil(String(it.notes).length/60)*12);
  });
  const lastRow=5+rows.length;
  ws.autoFilter={from:{row:5,column:1},to:{row:Math.max(5,lastRow),column:last}};
  ws.pageSetup={orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:"5:5",margins:{left:.4,right:.4,top:.5,bottom:.5,header:.2,footer:.2}};
  ws.headerFooter={oddFooter:`&L&8${heading}&R&8Page &P of &N`};

  /* ---- Summary sheet ---- */
  const sm=wb.addWorksheet("Summary",{properties:{tabColor:{argb:INK}},views:[{showGridLines:false}]});
  sm.columns=[{width:3},{width:20},{width:9},{width:34},{width:4},{width:20},{width:9},{width:34}];
  sm.mergeCells("A1:H1");const st=sm.getCell("A1");st.value="At a glance";st.font={name:"Arial Black",size:18,color:{argb:"FFFFFFFF"}};st.alignment={vertical:"middle",indent:1};
  for(let c=1;c<=8;c++)sm.getCell(1,c).fill=fill(INK);sm.getRow(1).height=36;
  for(let c=1;c<=8;c++)sm.getCell(2,c).fill=fill(ACC);sm.getRow(2).height=4;
  // KPI row
  const kpis=[["Watched · all",done],["Anime",kc("anime")],["Donghua",kc("donghua")],["Cartoons",kc("cartoon")]];
  const kcols=[2,4,6,8];
  kpis.forEach(([lab,val],i)=>{const c=kcols[i];
    const a=sm.getCell(4,c);a.value=lab.toUpperCase();a.font={name:FONT,size:8.5,bold:true,color:{argb:MUTED}};
    const b=sm.getCell(5,c);b.value=val;b.font={name:"Arial Black",size:20,color:{argb:i===0?ACC:INK}};b.alignment={horizontal:"left"}});
  sm.getRow(5).height=30;
  const bar=(n,max)=>max?"■".repeat(Math.max(n?1:0,Math.round(n/max*24))):"";
  function table(r0,c0,title,data,colorFor){
    const h=sm.getCell(r0,c0);h.value=title;h.font={name:FONT,bold:true,size:11,color:{argb:INK}};
    [c0,c0+1,c0+2].forEach(c=>{sm.getCell(r0,c).border={bottom:{style:"medium",color:{argb:INK}}}});
    const max=Math.max(0,...data.map(x=>x[1]));
    data.forEach(([lab,n],i)=>{const r=r0+1+i;
      const a=sm.getCell(r,c0);a.value=lab;a.font={name:FONT,size:10,color:{argb:INK}};
      const b=sm.getCell(r,c0+1);b.value=n;b.font={name:FONT,size:10,bold:true,color:{argb:INK}};b.alignment={horizontal:"center"};
      const g=sm.getCell(r,c0+2);g.value=bar(n,max);g.font={name:FONT,size:9,color:{argb:(colorFor&&colorFor(lab,i))||ACC}};
      [c0,c0+1,c0+2].forEach(c=>sm.getCell(r,c).border={bottom:thin});
    });
    return r0+1+data.length;
  }
  const byStatus=Object.keys(STL).map(k=>[STL[k],list.filter(x=>x.status===k).length]);
  const byKind=Object.keys(KL).map(k=>[KL[k],list.filter(x=>x.kind===k).length]).filter(x=>x[1]);
  const gc={};list.forEach(x=>(x.genres||[]).forEach(g=>gc[g]=(gc[g]||0)+1));
  const topG=Object.entries(gc).sort((a,b)=>b[1]-a[1]).slice(0,10);
  const dist=Array.from({length:10},(_,i)=>[`${10-i} · ${SL[10-i]}`,scored.filter(x=>Math.round(x.score)===10-i).length]);
  const stColor=lab=>{const k=Object.keys(STL).find(k=>STL[k]===lab);return k?STC[k][0]:ACC};
  let a=table(7,2,"By status",byStatus,stColor);
  let b=table(7,6,"Score distribution",dist,(lab,i)=>SCOREFILL[10-i]);
  let r2=Math.max(a,b)+2;
  a=table(r2,2,"By kind",byKind.length?byKind:[["—",0]]);
  b=table(r2,6,"Top genres",topG.length?topG:[["—",0]]);

  /* ---- Top rated sheet ---- */
  const top=list.filter(x=>x.score>=9||x.favorite).sort((a,b)=>(b.score||0)-(a.score||0)||(b.favorite?1:0)-(a.favorite?1:0));
  if(top.length){
    const tp=wb.addWorksheet("Top picks",{properties:{tabColor:{argb:"FF1E7A4F"}},views:[{showGridLines:false,state:"frozen",ySplit:3}]});
    tp.columns=[{width:3},{width:7},{width:40},{width:12},{width:7},{width:32}];
    tp.mergeCells("A1:F1");const tt=tp.getCell("A1");tt.value="Top picks — scored 9+ or favorited";tt.font={name:"Arial Black",size:16,color:{argb:"FFFFFFFF"}};tt.alignment={vertical:"middle",indent:1};
    for(let c=1;c<=6;c++){tp.getCell(1,c).fill=fill(INK);tp.getCell(2,c).fill=fill(ACC)}tp.getRow(1).height=34;tp.getRow(2).height=4;
    ["","Score","Title","Kind","Year","Genres"].forEach((h,i)=>{const c=tp.getCell(3,i+1);c.value=h;c.font={name:FONT,bold:true,size:10};c.border={bottom:{style:"medium",color:{argb:INK}}}});
    top.forEach((it,k)=>{const r=4+k;tp.getRow(r).height=20;
      const sc=tp.getCell(r,2);sc.value=it.score||"♥";sc.alignment={horizontal:"center",vertical:"middle"};
      if(it.score){sc.fill=fill(SCOREFILL[Math.round(it.score)]);sc.font={name:"Arial Black",size:11,color:{argb:"FFFFFFFF"}}}else sc.font={name:FONT,size:12,color:{argb:ACC}};
      const ti=tp.getCell(r,3);ti.value=(it.favorite&&it.score?"♥ ":"")+it.title;ti.font={name:FONT,bold:true,size:10.5};ti.alignment={vertical:"middle",indent:1};
      [[4,KL[it.kind]||""],[5,it.year||""],[6,(it.genres||[]).join(", ")]].forEach(([c,v])=>{const x=tp.getCell(r,c);x.value=v;x.font={name:FONT,size:10,color:{argb:MUTED}};x.alignment={vertical:"middle",horizontal:c===5?"center":"left",indent:c===5?0:1}});
      for(let c=1;c<=6;c++)tp.getCell(r,c).border={bottom:thin};
    });
  }
  return wb;
}

function saveBlob(blob,filename){
  try{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);return true}catch(e){return false}
}
function loadExcel(){
  if(window.ExcelJS)return Promise.resolve();
  const srcs=["https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js","https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js"];
  const tryOne=i=>new Promise((res,rej)=>{if(i>=srcs.length)return rej(new Error("offline"));const sc=document.createElement("script");sc.src=srcs[i];sc.onload=()=>window.ExcelJS?res():tryOne(i+1).then(res,rej);sc.onerror=()=>{sc.remove();tryOne(i+1).then(res,rej)};document.head.appendChild(sc)});
  return tryOne(0);
}
function openShare(){
  const list=items();if(!list.length){toast("Add some titles first, then share them.");return}
  const counts=STATUSES.map(x=>[x.k,list.filter(i=>i.status===x.k).length]);
  openSheet(`<header><h2>Share as Excel</h2><button class="x" data-close aria-label="Close">×</button></header>
    <div class="body">
      <p class="help">Makes a styled spreadsheet with three tabs: your full library, an at-a-glance summary, and your top picks. Anyone can open it in Excel, Google Sheets or Numbers.</p>
      <div class="field"><label for="shName">Your name on the sheet</label><input type="text" id="shName" value="${esc(lsGet("celarchive.owner")||"")}" placeholder="e.g. Raymond → “Raymond’s Animation Library”"></div>
      <div class="field"><span class="lbl">Include</span>
        <div style="display:flex;flex-wrap:wrap;gap:8px 18px">${counts.map(([k,n])=>`<label class="check"><input type="checkbox" data-shst="${k}" checked> ${ST_LABEL[k]} <span class="mono" style="color:var(--muted)">${n}</span></label>`).join("")}</div>
      </div>
      <label class="check"><input type="checkbox" id="shNotes" checked> Include my notes</label>
    </div>
    <div class="foot-bar"><span class="sp"></span><button class="btn" data-close>Cancel</button><button class="btn primary" id="shGo">Download .xlsx</button></div>`);
  $("#shGo").onclick=async()=>{
    const owner=$("#shName").value.trim();lsSet("celarchive.owner",owner);
    const keep=new Set([...document.querySelectorAll("[data-shst]")].filter(x=>x.checked).map(x=>x.dataset.shst));
    let sel=list.filter(x=>keep.has(x.status));
    if(!sel.length){toast("Tick at least one status to share.");return}
    if(!$("#shNotes").checked)sel=sel.map(x=>({...x,notes:null}));
    $("#shGo").disabled=true;$("#shGo").textContent="Building…";
    try{await loadExcel()}catch(e){$("#shGo").disabled=false;$("#shGo").textContent="Download .xlsx";toast("Connect to the internet to build the spreadsheet. Your library itself works offline.");return}
    try{
      const wb=buildWorkbook(window.ExcelJS,sel,{owner});
      const buf=await wb.xlsx.writeBuffer();
      const slug=(owner?owner.replace(/[^\w]+/g,"-")+"-":"")+"animation-library";
      saveBlob(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),`${slug}-${new Date().toISOString().slice(0,10)}.xlsx`);
      closeSheet();toast(`Spreadsheet with ${sel.length} titles downloaded`);
    }catch(e){$("#shGo").disabled=false;$("#shGo").textContent="Download .xlsx";toast("Couldn’t build the spreadsheet. Try again.")}
  };
}
/* ---------- posters (AniList) ---------- */
const AL_URL="https://graphql.anilist.co";
function cleanForSearch(t){return String(t||"").replace(/\([^)]*\)/g," ").replace(/\s+/g," ").trim()}
async function alQuery(query,variables){
  for(let a=0;a<5;a++){
    const r=await fetch(AL_URL,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({query,variables})});
    if(r.status===429){const ra=+(r.headers.get("Retry-After")||"30");await sleep(Math.min(90,ra)*1000+500);continue}
    const j=await r.json().catch(()=>null);if(j)return j;
    await sleep(2000);
  }
  throw new Error("anilist");
}
async function alSearchList(q){const j=await alQuery(`query($q:String){Page(perPage:8){media(search:$q,type:ANIME,sort:SEARCH_MATCH){id siteUrl seasonYear format genres countryOfOrigin averageScore description(asHtml:false) startDate{year} title{romaji english native} tags{name category} coverImage{large}}}}`,{q});return (j.data&&j.data.Page&&j.data.Page.media)||[]}
/* TVmaze — free, no API key, for Western cartoons/animation AniList doesn't list. Returns only shows that have a poster image. */
async function tvmazeSearchList(q){
  const r=await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`);
  if(!r.ok)throw new Error("tvmaze "+r.status);
  const arr=await r.json();
  return (arr||[]).map(x=>x&&x.show).filter(s=>s&&s.image&&(s.image.original||s.image.medium)).slice(0,8);
}
function tvmazeIdFromUrl(u){const m=String(u||"").match(/tvmaze\.com\/shows\/(\d+)/);return m?+m[1]:null}
/* OMDb — for animated MOVIES (and anything AniList/TVmaze can't match). Needs a free key (More → Movie ratings key),
   stored only in this browser. imdbRating is already 0–10. */
function omdbKey(){return (lsGet("celarchive.omdbKey")||"").trim()}
function imdbIdFromUrl(u){const m=String(u||"").match(/(tt\d{5,})/);return m?m[1]:null}
async function omdbGet(id){const k=omdbKey();if(!k)return null;const r=await fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(k)}&i=${encodeURIComponent(id)}`);if(!r.ok)throw new Error("omdb "+r.status);const j=await r.json();return (j&&j.Response!=="False")?j:null;}
async function omdbSearchList(q,type){const k=omdbKey();if(!k)return [];const r=await fetch(`https://www.omdbapi.com/?apikey=${encodeURIComponent(k)}&s=${encodeURIComponent(q)}${type?`&type=${type}`:""}`);if(!r.ok)throw new Error("omdb "+r.status);const j=await r.json();return (j&&j.Search)||[];}
async function tvmazeGet(id){const r=await fetch(`https://api.tvmaze.com/shows/${id}`);if(!r.ok)throw new Error("tvmaze "+r.status);return r.json();}
/* TVmaze seasons → the app's season-chain shape [{year,month}], ordered by season number */
async function tvmazeSeasons(id){
  const r=await fetch(`https://api.tvmaze.com/shows/${id}/seasons`);if(!r.ok)throw new Error("tvmaze "+r.status);
  const arr=await r.json();
  return (arr||[]).filter(s=>s).sort((a,b)=>(a.number||0)-(b.number||0)).map(s=>{const d=s.premiereDate||"";return {year:d?+d.slice(0,4)||null:null,month:d?+d.slice(5,7)||null:null};});
}
/* map AniList fields to this app's own vocabulary */
function alFormatToType(f){return ({TV:"TV",TV_SHORT:"Short",MOVIE:"Movie",SPECIAL:"Special",OVA:"OVA",ONA:"ONA",MUSIC:"Short"})[f]||null}
function alCountryToKind(c){return ({JP:"anime",CN:"donghua",KR:"aeni"})[c]||null}
function alDemoFromTags(tags){if(!Array.isArray(tags))return null;
  const demo=tags.filter(t=>t&&/demograph/i.test(t.category||""));
  for(const t of demo){const d=demoOf(t.name);if(d)return d}
  for(const t of tags){const d=demoOf(t&&t.name);if(d)return d}
  return null}
function alGenresToApp(gs){const out=[];(gs||[]).forEach(g=>{const a=GENRE_ALIAS[String(g).toLowerCase()];const vals=Array.isArray(a)?a:[a||g];vals.forEach(x=>{if(x&&!out.includes(x))out.push(x)})});return out}
async function alSearchMany(list){
  const defs=[],parts=[],vars={};
  list.forEach((it,i)=>{defs.push(`$s${i}:String`);vars["s"+i]=cleanForSearch(it.title);
    parts.push(`m${i}:Media(search:$s${i},type:ANIME${it.type==="Movie"?",format:MOVIE":""}){id siteUrl seasonYear format averageScore description(asHtml:false) coverImage{large}}`)});
  const j=await alQuery(`query(${defs.join(",")}){${parts.join(" ")}}`,vars);
  return list.map((_,i)=>(j.data&&j.data["m"+i])||null);
}
/* ---- AniList season chain: walk SEQUEL/PREQUEL edges among TV entries to list a franchise's seasons + release years ---- */
const SEASON_CACHE={};
function alIdFromUrl(u){const m=String(u||"").match(/anime\/(\d+)/);return m?+m[1]:null}
async function alSeasonChain(id){
  const Q=`query($id:Int){Media(id:$id){id type format seasonYear startDate{year month} title{romaji english} relations{edges{relationType node{id type format seasonYear startDate{year month} title{romaji english}}}}}}`;
  const yearOf=n=>n?(n.seasonYear||(n.startDate&&n.startDate.year)||null):null;
  const monthOf=n=>n&&n.startDate&&n.startDate.month||null;
  const isTV=n=>n&&n.type==="ANIME"&&(n.format==="TV"||n.format==="TV_SHORT");
  const edge=(node,rel)=>{const es=(node.relations&&node.relations.edges)||[];const e=es.find(x=>x.relationType===rel&&isTV(x.node));return e?e.node:null};
  const nodeOf=async nid=>{const j=await alQuery(Q,{id:nid});return j&&j.data&&j.data.Media};
  const start=await nodeOf(id); if(!start)return null;
  let root=start,g=0,seen={};seen[start.id]=1;
  while(g++<12){const p=edge(root,"PREQUEL");if(!p||seen[p.id])break;seen[p.id]=1;const pn=await nodeOf(p.id);if(!pn)break;root=pn;}
  const name=n=>(n.title&&(n.title.english||n.title.romaji))||"";
  const chain=[{id:root.id,year:yearOf(root),month:monthOf(root),title:name(root)}];
  let cur=root,g2=0,vis={};vis[root.id]=1;
  while(g2++<12){const s=edge(cur,"SEQUEL");if(!s||vis[s.id])break;vis[s.id]=1;const sn=await nodeOf(s.id);if(!sn)break;chain.push({id:sn.id,year:yearOf(sn),month:monthOf(sn),title:name(sn)});cur=sn;}
  return chain;
}
let postersRunning=false;
async function findPosters(src,manual){
  if(postersRunning){if(manual)toast("Already finding posters…");return}
  const todo=src.filter(x=>x&&x.id&&!x.poster&&(manual||!x.posterTried)&&!x._example).map(x=>store.items.get(x.id)||x);
  if(!todo.length){if(manual)toast("Every title already has a poster, or AniList doesn't list it.");return}
  postersRunning=true;let found=0,done=0;const B=10;
  try{
    for(let i=0;i<todo.length;i+=B){
      const batch=todo.slice(i,i+B);
      toast(`Finding posters… ${done} of ${todo.length}`);
      let res;try{res=await alSearchMany(batch)}catch(e){toast("Couldn't reach AniList for posters. Try More → Find missing posters later.");break}
      for(let k=0;k<batch.length;k++){
        const cur=store.items.get(batch[k].id);if(!cur)continue;const m=res[k];
        const yearOk=!m||!cur.year||!m.seasonYear||Math.abs(m.seasonYear-cur.year)<=3;
        const cs=(m&&m.averageScore!=null)?Math.round(m.averageScore)/10:null;
        const syn=(m&&m.description&&!cur.synopsis)?stripHtmlM(m.description):(cur.synopsis||null);
        const up=m&&m.coverImage&&m.coverImage.large&&yearOk?{...cur,poster:m.coverImage.large,alUrl:m.siteUrl,posterTried:false,alScore:(cs!=null?cs:(cur.alScore!=null?cur.alScore:null)),alScoreTried:true,synopsis:syn,synopsisTried:(m?true:cur.synopsisTried)}:{...cur,posterTried:true};
        if(up.poster)found++;
        try{await store.put(up)}catch(e){}
      }
      done+=batch.length;
      if(i+B<todo.length)await sleep(2200);
    }
  }finally{postersRunning=false;store.emit();}
  const miss=done-found;
  toast(`Added ${found} poster${found===1?"":"s"}.${miss?` ${miss} not found. Open a show and tap Find poster to pick one by hand.`:""}`);
}
/* ---------- background: pull AniList community scores for titles already linked ---------- */
let commRunning=false;
async function refreshCommScores(manual){
  if(commRunning){if(manual)toast("Already refreshing community scores…");return}
  commRunning=true;
  try{
    /* community scores back-fill on every load (small); the heavier synopsis back-fill
       only on a manual Refresh, so it never competes with interactive poster searches */
    const pool=items().filter(x=>x&&x.id&&x.alUrl&&!x._example&&((x.alScore==null&&(manual||!x.alScoreTried))||(manual&&!x.synopsis&&!x.synopsisTried)));
    const alTodo=pool.filter(x=>alIdFromUrl(x.alUrl)).slice(0,manual?700:150);
    const tvTodo=pool.filter(x=>!alIdFromUrl(x.alUrl)&&tvmazeIdFromUrl(x.alUrl)).slice(0,manual?400:60);
    const omTodo=omdbKey()?pool.filter(x=>!alIdFromUrl(x.alUrl)&&!tvmazeIdFromUrl(x.alUrl)&&imdbIdFromUrl(x.alUrl)).slice(0,manual?400:40):[];
    if(!alTodo.length&&!tvTodo.length&&!omTodo.length){if(manual)toast("Every linked title already has a community score.");return}
    const total=alTodo.length+tvTodo.length+omTodo.length;
    let changed=false,got=0,done=0;
    const mark=(it,as,desc)=>{const cur=store.items.get(it.id);if(!cur)return;cur.alScore=(as!=null?as:(cur.alScore!=null?cur.alScore:null));cur.alScoreTried=true;if(desc!==undefined){if(desc&&!cur.synopsis)cur.synopsis=stripHtmlM(desc);cur.synopsisTried=true;}store.items.set(cur.id,cur);changed=true;if(as!=null)got++;};
    // AniList — batched by id (averageScore is 0–100)
    for(let i=0;i<alTodo.length;i+=25){
      const chunk=alTodo.slice(i,i+25);
      if(manual)toast(`Pulling community scores… ${done} of ${total}`);
      const defs=[],parts=[],vars={};
      chunk.forEach((it,k)=>{const id=alIdFromUrl(it.alUrl);defs.push(`$i${k}:Int`);vars["i"+k]=id;parts.push(`m${k}:Media(id:$i${k}){id averageScore description(asHtml:false)}`)});
      let j;try{j=await alQuery(`query(${defs.join(",")}){${parts.join(" ")}}`,vars)}catch(e){if(manual)toast("Couldn't reach AniList. Try again in a bit.");break}
      chunk.forEach((it,k)=>{const m=j&&j.data&&j.data["m"+k];mark(it,(m&&m.averageScore!=null)?Math.round(m.averageScore)/10:null,(m?(m.description||""):undefined))});
      done+=chunk.length;
      if(i+25<alTodo.length)await sleep(manual?1100:1800);
    }
    // TVmaze — one call per show (rating.average is already 1–10)
    for(let i=0;i<tvTodo.length;i++){
      const it=tvTodo[i];
      if(manual&&i%5===0)toast(`Pulling community scores… ${done} of ${total}`);
      try{const sh=await tvmazeGet(tvmazeIdFromUrl(it.alUrl));const rr=sh&&sh.rating&&sh.rating.average;mark(it,rr!=null?Math.round(rr*10)/10:null);}catch(e){}
      done++;
      await sleep(manual?260:500);
    }
    // OMDb — one call per title (imdbRating is already 0–10)
    for(let i=0;i<omTodo.length;i++){
      const it=omTodo[i];
      if(manual&&i%5===0)toast(`Pulling community scores… ${done} of ${total}`);
      try{const j=await omdbGet(imdbIdFromUrl(it.alUrl));const rr=(j&&j.imdbRating&&j.imdbRating!=="N/A")?parseFloat(j.imdbRating):null;mark(it,(rr!=null&&!isNaN(rr))?Math.round(rr*10)/10:null);}catch(e){}
      done++;
      await sleep(manual?260:500);
    }
    if(changed){store.flush();store.emit();}
    if(manual)toast(`Added community scores to ${got} title${got===1?"":"s"}.`);
  }finally{commRunning=false;}
}

/* ---------- terms reference ---------- */
const TERMS=[
 {id:"demographics",title:"Demographics · who a show is made for",note:"Japanese manga is published in magazines aimed at a specific audience, and the anime keeps that label. It describes the target reader, not the content. Plenty of adults love shounen, and plenty of teens watch seinen.",items:[
  ["Shounen","少年 · “boy”","Aimed at teen boys (about 12–18). Big battles, friendship, rivals, training arcs, and a hero who keeps getting stronger.","Naruto, Demon Slayer, Jujutsu Kaisen, My Hero Academia"],
  ["Seinen","青年 · “young man”","Aimed at adult men (18+). Darker or more complex stories, moral grey areas, violence and slower, more psychological storytelling.","Vinland Saga, Tokyo Ghoul, Made in Abyss, Steins;Gate"],
  ["Shoujo","少女 · “girl”","Aimed at teen girls. Focus on feelings, relationships and first love, often with a softer art style.","My Little Monster, Diabolik Lovers, Yamada-kun Lv999"],
  ["Josei","女性 · “woman”","Aimed at adult women. More grounded romance and everyday adult life, like work and relationships.","Wotakoi, Koikimo"],
  ["Kodomo","子供 · “child”","Made for young kids. Simple, upbeat stories, often tied to toys or games.","Beyblade, Pokémon, Dinosaur King"],
  ["General / all ages","","Not tied to a magazine audience. Used here for original films and shows meant for everyone, like Ghibli and Makoto Shinkai movies.","Spirited Away, Your Name, Wolf Children"]]},
 {id:"genres",title:"Japanese genre terms",note:"Common labels in anime fandom that don't have a simple English equivalent.",items:[
  ["Isekai","異世界 · “another world”","The main character is transported or reborn into another world, usually a fantasy one with game-like powers.","Re:Zero, Mushoku Tensei, Slime"],
  ["Iyashikei","癒し系 · “healing”","Calm, cozy shows meant to relax you. Little conflict, lots of atmosphere and small everyday moments.","Frieren, Today's Menu for the Emiya Family"],
  ["Mahou Shoujo","魔法少女 · “magical girl”","Girls who transform and fight with magic. Some are sweet, some twist the idea into something dark.","Madoka Magica, Prisma Illya"],
  ["Mecha","メカ","Giant robots piloted by people, often with war and sci-fi themes.","Code Geass, Evangelion, Darling in the Franxx"],
  ["Harem","ハーレム","One main character surrounded by several love interests. “Reverse harem” is the same with a female lead.","Quintessential Quintuplets, High School DxD"],
  ["Ecchi","エッチ","Sexual humor and fan service without being explicit.","Prison School, High School DxD"],
  ["Yuri","百合 · “lily”","Romance or deep bonds between women. Also called GL (girls' love).",""],
  ["Yaoi (BL)","やおい · Boys' Love","Romance between men. BL is the more common term today.","Given"],
  ["Idol","アイドル","About pop idols: training, performing and the industry behind it.","Oshi no Ko"],
  ["Slice of Life","日常 · nichijou","Everyday life with no big plot. The charm is in the characters and small moments.","Kakushigoto, Wotakoi"],
  ["Gore","","Graphic violence and blood as a regular part of the show.","Tokyo Ghoul, Another, Chainsaw Man"],
  ["Cultivation","修仙 · xiuxian","Chinese fantasy where characters train their inner energy to climb ranks of power, sometimes toward immortality. Very common in donghua.",""],
  ["Wuxia","武侠 · “martial hero”","Chinese martial-arts adventure grounded in history, with swordplay and codes of honor.","Biao Ren: Blades of the Guardians"],
  ["Xianxia","仙侠 · “immortal hero”","Wuxia plus gods, magic and immortals. Mythic Chinese fantasy.","Mo Dao Zu Shi, Heaven Official's Blessing"]]},
 {id:"kinds",title:"Kinds of animation",items:[
  ["Anime","アニメ","Animation made in Japan.",""],
  ["Donghua (dongman)","动画 / 动漫","Chinese animation. “Donghua” means animation; “dongman” covers animation and comics together.","Link Click, Lord of the Mysteries"],
  ["Aeni","애니","Korean animation.","Lookism, Lost in Starlight"],
  ["Cartoon","","Western animation, mostly from the US and Europe.","Arcane, Avatar: The Last Airbender"]]},
 {id:"formats",title:"Formats",items:[
  ["TV","","A series that aired on television, usually in seasons of about 12 or 24 episodes.",""],
  ["Movie","","A standalone film released in theaters or streaming.",""],
  ["OVA","Original Video Animation","Released straight to home video, not broadcast. Often side stories or extra episodes.",""],
  ["ONA","Original Net Animation","Released first on the internet or a streaming service. Most donghua are ONAs.",""],
  ["Special","","A one-off extra episode or short, often bundled with a series.",""],
  ["Cour","クール","A 3-month broadcast block of about 12–13 episodes. A “2-cour” season runs about 24 episodes.",""]]},
 {id:"statuses",title:"Your statuses",items:[
  ["Completed","","You watched everything that's out.",""],
  ["Watching","","You're in the middle of it now.",""],
  ["Unfinished","","You finished at least one full season, then stopped.",""],
  ["Dropped","","You stopped partway through a season.",""],
  ["On hold","","Paused, but you plan to come back.",""],
  ["Plan to watch","","On your list, not started.",""]]},
 {id:"scores",title:"Score scale",note:"The same 1–10 scale MyAnimeList uses.",items:Object.keys(SCORE_LABEL).sort((a,b)=>b-a).map(k=>[`${k} · ${SCORE_LABEL[k]}`,"","",""])}
];
function openTerms(focus,fromEdit){
  const back=fromEdit?document.getElementById("sheetSlot").innerHTML:null;
  const secs=TERMS.map(sec=>`<section class="gl-sec" id="gl-${sec.id}"><h3>${esc(sec.title)}</h3>${sec.note?`<p class="help">${esc(sec.note)}</p>`:""}
    <dl class="gl-list">${sec.items.map(([t,sub,d,ex])=>`<div class="gl-item" data-q="${esc((t+" "+sub+" "+d+" "+ex).toLowerCase())}"><dt>${esc(t)}${sub?`<small>${esc(sub)}</small>`:""}</dt>${d?`<dd>${esc(d)}</dd>`:""}${ex?`<dd>e.g. <i>${esc(ex)}</i></dd>`:""}</div>`).join("")}</dl></section>`).join("");
  if(fromEdit){
    const wrap=document.createElement("div");wrap.className="scrim";wrap.style.zIndex="60";
    wrap.innerHTML=`<div class="sheet wide" role="dialog" aria-modal="true"><header><h2>Terms</h2><button class="x" aria-label="Close">×</button></header><div class="body">${secs}</div></div>`;
    document.body.appendChild(wrap);
    const close=()=>wrap.remove();wrap.querySelector(".x").onclick=close;wrap.addEventListener("mousedown",e=>{if(e.target===wrap)close()});
    const el=wrap.querySelector("#gl-"+focus);if(el)setTimeout(()=>el.scrollIntoView&&el.scrollIntoView({block:"start"}),30);
    return;
  }
  openSheet(`<header><h2>Terms</h2><button class="x" data-close aria-label="Close">×</button></header>
    <div class="body"><div class="field"><label for="glq">Look up a term</label><input type="search" id="glq" placeholder="e.g. seinen, isekai, OVA"></div>${secs}</div>
    <div class="foot-bar"><span class="sp"></span><button class="btn" data-close>Close</button></div>`,true);
  $("#glq").oninput=e=>{const q=e.target.value.trim().toLowerCase();
    document.querySelectorAll(".gl-item").forEach(x=>{const m=!q||x.dataset.q.includes(q);x.hidden=!m;x.classList.toggle("hit",!!q&&m)});
    document.querySelectorAll(".gl-sec").forEach(sec=>{sec.hidden=![...sec.querySelectorAll(".gl-item")].some(x=>!x.hidden)})};
  if(focus){const el=document.getElementById("gl-"+focus);if(el)setTimeout(()=>el.scrollIntoView&&el.scrollIntoView({block:"start"}),30)}
}

/* ---------- boot ---------- */
$("#moreSlot").addEventListener("click",e=>{if(e.target.closest("#btnMore")){shownCount+=PAGE_SIZE;render()}});
window.addEventListener("pagehide",()=>store.flush());
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")store.flush()});
store.onChange(()=>{
  const lb=+lsGet("celarchive.lastBackup")||0;
  const days=lb?Math.floor((Date.now()-lb)/864e5):null;
  const stale=store.items.size&&(days===null||days>=14);
  setSync(stale?"local":"ok","Saved on this device · "+(lb?(days===0?"backed up today":`last backup ${days} day${days===1?"":"s"} ago`):"no backup yet"));
  render();
});
render();
store.init();
setTimeout(()=>{try{refreshCommScores()}catch(e){}},3000);
})();
