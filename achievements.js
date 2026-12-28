/* ============================================================================
   Cel Archive — Achievements   (celarchive-achievements.js)
   An auto-earned badge shelf computed from your real library. Locked badges
   show how close you are. Mounts into the Stats tab (celarchive-nav.js), under
   your existing stats. No fake levels — everything unlocks from what you log.
   Add with:  <script src="celarchive-achievements.js" defer><\/script>  (after nav)
   ========================================================================== */
(function () {
  "use strict";
  var LS_LIB = "celarchive.items.v1";
  var page = null;

  function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function lib(){try{var a=JSON.parse(lsGet(LS_LIB)||"[]");return Array.isArray(a)?a.filter(function(x){return x&&!x.hidden}):[]}catch(e){return []}}

  function isAdult(x){return !!(x&&(x.isAdult===true||(x.genres||[]).some(function(g){return /^\s*hentai\s*$/i.test(String(g))})));}
  function animeCompleted(){return lib().filter(function(x){return x.status==="completed"&&x.kind==="anime"&&!isAdult(x)}).length;}

  /* Real anitubers with verified, public MyAnimeList lists. Their "completed
     anime" number is pulled LIVE from MAL via the keyless Jikan API and refreshed
     automatically — the fallback is just the last-known real value for first paint
     / offline, and gets overwritten by the live fetch. */
  var CREATORS = [
    /* anitubers (verified public MAL lists) */
    {name:"Digibro",         tag:"anituber · Digital Boy",   mal:"digibro",   fallback:656},
    {name:"Aleczandxr",      tag:"anituber · lore & analysis",mal:"Aleczandxr",fallback:631},
    {name:"Gigguk",          tag:"anituber · Trash Taste",   mal:"gigguk",    fallback:320},
    {name:"Glass Reflection",tag:"anituber · Arkada",        mal:"Arkada",    fallback:306},
    {name:"RogersBase",      tag:"anituber",                 mal:"RogersBase",fallback:97},
    {name:"Misty Chronexia", tag:"anituber",                 mal:"chronexia", fallback:88},
    /* random real public MAL users — a spread of casual to hardcore */
    {name:"ACasualViewer",   tag:"random MAL user (the name lies)", mal:"ACasualViewer", fallback:1270},
    {name:"secondbestgirl",  tag:"random MAL user · 3.3k sampled",  mal:"secondbestgirl",fallback:874},
    {name:"5kander",         tag:"random MAL user",                 mal:"5kander",       fallback:266},
    {name:"mt_5950",         tag:"casual · just getting started",   mal:"mt_5950",       fallback:29}
  ];
  var LB_CACHE="celarchive.lbcache.v1";
  function cacheGet(){try{return JSON.parse(lsGet(LB_CACHE)||"{}")||{}}catch(e){return {}}}
  function cacheSet(o){try{localStorage.setItem(LB_CACHE,JSON.stringify(o))}catch(e){}}
  function countFor(c,cache){var e=cache[c.mal];return (e&&typeof e.n==="number")?e.n:c.fallback;}
  function fetchAll(done){
    if(typeof fetch!=="function"){done&&done();return;}
    var cache=cacheGet(), now=Date.now(), i=0, changed=false, SIX_H=6*3600*1000;
    (function next(){
      if(i>=CREATORS.length){ if(changed)cacheSet(cache); done&&done(); return; }
      var c=CREATORS[i++], e=cache[c.mal];
      if(e&&typeof e.n==="number"&&(now-(e.ts||0))<SIX_H){ return next(); }
      fetch("https://api.jikan.moe/v4/users/"+encodeURIComponent(c.mal)+"/statistics")
        .then(function(r){return r&&r.ok?r.json():null;})
        .then(function(j){var n=j&&j.data&&j.data.anime&&typeof j.data.anime.completed==="number"?j.data.anime.completed:null;
          if(n!=null){cache[c.mal]={n:n,ts:Date.now()};changed=true;}})
        .catch(function(){})
        .then(function(){ setTimeout(next,500); }); /* stay under Jikan's rate limit */
    })();
  }

  function stats(){
    var items=lib(), SEEN={completed:1,watching:1,unfinished:1,dropped:1,on_hold:1};
    var seasonsOf=function(x){return Array.isArray(x.seasons)?x.seasons:[]};
    var seen=items.filter(function(x){return SEEN[x.status]});
    var done=items.filter(function(x){return x.status==="completed"});
    var scored=items.filter(function(x){return x.score});
    var kinds={}; seen.forEach(function(x){if(x.kind)kinds[x.kind]=1});
    var kindN={}; seen.forEach(function(x){if(x.kind)kindN[x.kind]=(kindN[x.kind]||0)+1});
    var genres={}; items.forEach(function(x){(x.genres||[]).forEach(function(g){genres[g]=1})});
    var decades={}; items.forEach(function(x){if(x.year)decades[Math.floor(x.year/10)*10]=1});
    return {
      total:items.length, done:done.length, scored:scored.length,
      tens:scored.filter(function(x){return Math.round(x.score)===10}).length,
      nines:scored.filter(function(x){return x.score>=9}).length,
      genres:Object.keys(genres).length, decades:Object.keys(decades).length,
      seasonsWatched:items.reduce(function(a,x){return a+seasonsOf(x).filter(function(s){return s.watched}).length},0),
      movies:done.filter(function(x){return x.type==="Movie"}).length,
      favs:items.filter(function(x){return x.favorite}).length,
      rew:items.reduce(function(a,x){return a+(x.rewatches||0)},0),
      maxRewatch:items.reduce(function(a,x){return Math.max(a,x.rewatches||0)},0),
      maxSeasons:items.reduce(function(a,x){return Math.max(a,seasonsOf(x).length)},0),
      kindCount:["anime","donghua","cartoon","aeni"].filter(function(k){return kinds[k]}).length,
      animeN:kindN.anime||0, donghuaN:kindN.donghua||0, cartoonN:kindN.cartoon||0,
      before2000:Object.keys(decades).some(function(d){return +d<2000}),
      before1980:Object.keys(decades).some(function(d){return +d<1980})
    };
  }

  var BADGES = [
    {n:"First Archive",       d:"Log your first title",                 c:function(S){return {on:S.total>=1}}},
    {n:"Fifty Club",          d:"Complete 50 titles",                   c:function(S){return {cur:S.done,goal:50}}},
    {n:"Century Club",        d:"Complete 100 titles",                  c:function(S){return {cur:S.done,goal:100}}},
    {n:"Critic",              d:"Rate 50 titles",                       c:function(S){return {cur:S.scored,goal:50}}},
    {n:"Perfectionist",       d:"Hand out ten 10/10s",                  c:function(S){return {cur:S.tens,goal:10}}},
    {n:"Marathoner",          d:"Finish a 5+ season series",            c:function(S){return {cur:Math.min(S.maxSeasons,5),goal:5}}},
    {n:"Genre Explorer",      d:"Watch 12 different genres",            c:function(S){return {cur:S.genres,goal:12}}},
    {n:"Decade Hunter",       d:"Watch titles from 6 decades",          c:function(S){return {cur:S.decades,goal:6}}},
    {n:"Globe Trotter",       d:"Anime + Donghua + Cartoon + Aeni",     c:function(S){return {cur:S.kindCount,goal:4}}},
    {n:"Movie Buff",          d:"Complete 10 movies",                   c:function(S){return {cur:S.movies,goal:10}}},
    {n:"Binge Master",        d:"Watch 100 seasons",                    c:function(S){return {cur:S.seasonsWatched,goal:100}}},
    {n:"Favorites Curator",   d:"Mark 10 favorites",                    c:function(S){return {cur:S.favs,goal:10}}},
    {n:"Rewatcher",           d:"Rack up 10 rewatches",                 c:function(S){return {cur:S.rew,goal:10}}},
    {n:"Classic Connoisseur", d:"Watch something from before 2000",     c:function(S){return {on:S.before2000}}},

    /* ---- hard tier ---- */
    {n:"Double Century",      d:"Complete 250 titles",                  c:function(S){return {cur:S.done,goal:250}}},
    {n:"Half-Thousand",       d:"Complete 500 titles",                  c:function(S){return {cur:S.done,goal:500}}},
    {n:"Archivist Supreme",   d:"Complete 1,000 titles",                c:function(S){return {cur:S.done,goal:1000}}},
    {n:"Seasoned Critic",     d:"Rate 250 titles",                      c:function(S){return {cur:S.scored,goal:250}}},
    {n:"Review Machine",      d:"Rate 500 titles",                      c:function(S){return {cur:S.scored,goal:500}}},
    {n:"Discerning Eye",      d:"Rate 100 titles 9/10 or higher",       c:function(S){return {cur:S.nines,goal:100}}},
    {n:"Perfect Vision",      d:"Hand out fifty 10/10s",                c:function(S){return {cur:S.tens,goal:50}}},
    {n:"Hall of Tens",        d:"Hand out one hundred 10/10s",          c:function(S){return {cur:S.tens,goal:100}}},
    {n:"Genre Master",        d:"Watch 20 different genres",            c:function(S){return {cur:S.genres,goal:20}}},
    {n:"Genre Omnivore",      d:"Watch 25 different genres",            c:function(S){return {cur:S.genres,goal:25}}},
    {n:"Time Traveler",       d:"Watch titles from 8 decades",          c:function(S){return {cur:S.decades,goal:8}}},
    {n:"Ancient History",     d:"Watch something from before 1980",     c:function(S){return {on:S.before1980}}},
    {n:"Epic Marathoner",     d:"Finish a 10+ season series",           c:function(S){return {cur:Math.min(S.maxSeasons,10),goal:10}}},
    {n:"Season Devourer",     d:"Watch 500 seasons",                    c:function(S){return {cur:S.seasonsWatched,goal:500}}},
    {n:"Thousand Seasons",    d:"Watch 1,000 seasons",                  c:function(S){return {cur:S.seasonsWatched,goal:1000}}},
    {n:"Comfort Classic",     d:"Rewatch one title 5+ times",           c:function(S){return {cur:Math.min(S.maxRewatch,5),goal:5}}},
    {n:"Rewatch Fanatic",     d:"Rack up 50 rewatches",                 c:function(S){return {cur:S.rew,goal:50}}},
    {n:"Eternal Rewatcher",   d:"Rack up 100 rewatches",                c:function(S){return {cur:S.rew,goal:100}}},
    {n:"Film Buff",           d:"Complete 50 movies",                   c:function(S){return {cur:S.movies,goal:50}}},
    {n:"Cinephile",           d:"Complete 100 movies",                  c:function(S){return {cur:S.movies,goal:100}}},
    {n:"Curator Royale",      d:"Mark 50 favorites",                    c:function(S){return {cur:S.favs,goal:50}}},
    {n:"Otaku Elite",         d:"Watch 50 anime",                       c:function(S){return {cur:S.animeN,goal:50}}},
    {n:"Donghua Devotee",     d:"Watch 25 donghua",                     c:function(S){return {cur:S.donghuaN,goal:25}}},
    {n:"Toon Titan",          d:"Watch 25 cartoons",                    c:function(S){return {cur:S.cartoonN,goal:25}}}
  ];

  function styleEl(){
    if(document.getElementById("cab-style"))return;
    var s=document.createElement("style");s.id="cab-style";
    s.textContent=
      ".rc-head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:28px 0 12px}"+
      ".rc-head h2{font-size:19px;font-weight:900;margin:0;color:var(--ink)}"+
      ".rc-head .sub{font-size:13px;color:var(--muted)}"+
      ".rc-empty{background:var(--surface);border:1px dashed var(--line);border-radius:12px;padding:22px 16px;color:var(--muted);font-size:13.5px;line-height:1.6}"+
      ".rc-empty b{color:var(--ink)}"+
      ".rc-list{display:flex;flex-direction:column;gap:9px}"+
      ".rc-row{display:flex;gap:11px;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px}"+
      ".rc-row.cur{border-color:#f0a020;background:#f0a0200d}"+
      ".rc-pos{flex:0 0 auto;width:46px;height:66px;border-radius:7px;overflow:hidden;background:var(--surface-2);display:flex;align-items:center;justify-content:center}"+
      ".rc-pos img{width:100%;height:100%;object-fit:cover}"+
      ".rc-pos span{font-size:18px;opacity:.6}"+
      ".rc-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}"+
      ".rc-t{font-weight:700;font-size:14px;color:var(--ink);line-height:1.2}"+
      ".rc-t .cur-tag{font-size:10px;font-weight:800;color:#f0a020;margin-left:6px}"+
      ".rc-sub{font-size:11.5px;color:var(--muted);line-height:1.3}"+
      ".rc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}"+
      ".rc-chip{font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;border:1px solid var(--line);white-space:nowrap}"+
      ".rc-chip.up{color:#2f9e44;border-color:#2f9e4455;background:#2f9e4415}"+
      ".rc-chip.down{color:#e8590c;border-color:#e8590c55;background:#e8590c15}"+
      ".rc-chip.even{color:var(--muted)}"+
      ".rc-chip.drastic{color:#e03131;border-color:#e0313155;background:#e0313112}"+
      ".rc-chip.diff{color:#1c7ed6;border-color:#1c7ed655;background:#1c7ed612}"+
      ".rc-chip.similar{color:#2f9e44;border-color:#2f9e4455;background:#2f9e4412}"+
      ".rc-chip.mild{color:var(--muted)}"+
      ".rc-more{margin:12px auto 0;display:block;background:var(--surface);border:1px solid var(--line);color:var(--ink);border-radius:999px;padding:8px 18px;font-weight:700;font-size:13px;cursor:pointer;font-family:inherit}"+
      ".rc-foot{font-size:11px;color:var(--muted);margin:12px 2px 0;line-height:1.5}";
    document.head.appendChild(s);
  }

  /* ---- recently-finished history ---- */
  var RECENT_KEY="celarchive.recentFinish", FINISH_HIST="celarchive.finishHistory.v1", rcShowAll=false;
  function getRecentFinish(){return lsGet(RECENT_KEY)||""}
  function getFinishHist(){try{var a=JSON.parse(lsGet(FINISH_HIST)||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}}
  function norm(s){return String(s||"").trim().toLowerCase()}
  function fmtAgo(ts){if(!ts)return "";var s=Math.round((Date.now()-ts)/1000);if(s<60)return "just now";var m=Math.round(s/60);if(m<60)return m+"m ago";var h=Math.round(m/60);if(h<24)return h+"h ago";var d=Math.round(h/24);if(d<30)return d+"d ago";var mo=Math.round(d/30);if(mo<12)return mo+"mo ago";return Math.round(mo/12)+"y ago";}
  function resolveEntry(h,byId){
    var live=byId[h.id];
    return {id:h.id,at:h.at,
      title:(live&&live.title)||h.title||"Untitled",
      poster:(live&&live.poster)||h.poster||null,
      score:(live&&live.score!=null)?live.score:(h.score!=null?h.score:null),
      alScore:(live&&live.alScore!=null)?live.alScore:(h.alScore!=null?h.alScore:null),
      genres:((live&&live.genres&&live.genres.length)?live.genres:(h.genres||[]))};
  }
  function fansChip(e){
    if(e.score==null||e.alScore==null)return "";
    var d=e.score-e.alScore,even=Math.abs(d)<0.25,cls=even?"even":(d>0?"up":"down"),ar=even?"≈":(d>0?"▲":"▼");
    return '<span class="rc-chip '+cls+'" title="You '+e.score+' · fans '+e.alScore.toFixed(1)+'">You '+e.score+' · Fans '+e.alScore.toFixed(1)+' '+ar+(even?"":(d>0?" +":" ")+d.toFixed(1))+'</span>';
  }
  function changeChip(cur,prev){
    if(!prev)return '<span class="rc-chip mild">first tracked finish</span>';
    var swing=(cur.score!=null&&prev.score!=null)?(cur.score-prev.score):null;
    var cg=(cur.genres||[]).map(norm),pg=(prev.genres||[]).map(norm);
    var shared=cg.filter(function(g){return pg.indexOf(g)>=0}).length;
    var genreDiff=(cg.length&&pg.length)?(shared===0):false;
    var bigSwing=swing!=null&&Math.abs(swing)>=3;
    var label,cls;
    if(bigSwing&&genreDiff){label="⚡ Drastic change";cls="drastic";}
    else if(bigSwing){label=(swing>0?"▲":"▼")+" Big swing "+(swing>0?"+":"")+swing;cls=swing>0?"up":"down";}
    else if(genreDiff){label="🔀 Different genre";cls="diff";}
    else if(shared>0&&(swing==null||Math.abs(swing)<=1)){label="≈ Similar vibe";cls="similar";}
    else {label="~ Some change";cls="mild";}
    return '<span class="rc-chip '+cls+'" title="vs your previous finish: '+esc(prev.title)+'">'+label+'</span>';
  }
  function render(){
    if(!page)return;
    var wrap=page.querySelector("#cab-wrap");if(!wrap)return;
    var hist=getFinishHist(), curId=getRecentFinish();
    var byId={};lib().forEach(function(x){if(x&&x.id)byId[x.id]=x;});
    var head='<div class="rc-head"><h2>Recently finished</h2><span class="sub">your finish history — ratings vs fans, genres, and how your taste shifts</span></div>';
    if(!hist.length){
      wrap.innerHTML=head+'<div class="rc-empty">Nothing tracked yet. When you actually finish an anime, tap the <b>✨</b> on its card (or <b>Mark as just finished</b> in its editor). Only one show wears the sticker at a time — every stamp is logged here with a before/after on your ratings and taste.</div>';
      return;
    }
    var resolved=hist.map(function(h){return resolveEntry(h,byId);});
    var shown=rcShowAll?resolved:resolved.slice(0,10);
    var rowsHtml=shown.map(function(e,i){
      var prev=resolved[i+1], cur=(e.id===curId&&i===0);
      return '<div class="rc-row'+(cur?" cur":"")+'">'+
        '<div class="rc-pos">'+(e.poster?'<img src="'+esc(e.poster)+'" alt="" referrerpolicy="no-referrer" onerror="this.remove()">':'<span>🎬</span>')+'</div>'+
        '<div class="rc-main">'+
          '<div class="rc-t">'+esc(e.title)+(cur?'<span class="cur-tag">✨ current</span>':"")+'</div>'+
          '<div class="rc-sub">finished '+fmtAgo(e.at)+(e.genres.length?" · "+esc(e.genres.slice(0,3).join(", ")):"")+'</div>'+
          '<div class="rc-chips">'+fansChip(e)+changeChip(e,prev)+'</div>'+
        '</div>'+
      '</div>';
    }).join("");
    var moreBtn=(resolved.length>10)?'<button type="button" class="rc-more" id="rc-more">'+(rcShowAll?"Show less":"Show all "+resolved.length)+'</button>':"";
    wrap.innerHTML=head+'<div class="rc-list">'+rowsHtml+'</div>'+moreBtn+'<p class="rc-foot">Logged only when you tap “just finished”, so retro-adding a show you finished years ago won’t clutter this. Each comparison is against the finish right before it.</p>';
    var mb=wrap.querySelector("#rc-more");if(mb)mb.onclick=function(){rcShowAll=!rcShowAll;render();};
  }

  function build(){
    styleEl();
    var wrap=document.createElement("div");wrap.id="cab-wrap";
    page.appendChild(wrap);
    window.CelArchiveRecency={refresh:render};
    render();
    var navBtn=document.querySelector('#canv-nav [data-view="stats"]');
    if(navBtn)navBtn.addEventListener("click",function(){render();});
  }

  function mount(tries){
    tries=tries||0;
    var nav=window.CelArchiveNav;
    if(nav&&nav.pages&&nav.pages.stats){page=nav.pages.stats;build();return}
    if(tries<40)return void setTimeout(function(){mount(tries+1)},100);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){mount(0)});else mount(0);
})();
