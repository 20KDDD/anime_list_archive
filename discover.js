/* ============================================================================
   Cel Archive — Discover   (celarchive-discover.js)
   Four feeds, live from AniList: For You (taste recs), Trending, This Season,
   Top Rated. One-tap "+ Plan" drops a title into the main Library. Mounts into
   the Discover tab created by celarchive-nav.js.
   ========================================================================== */
(function(){
  "use strict";
  var AL="https://graphql.anilist.co";
  var FRAG="id title{english romaji native} coverImage{large} format episodes seasonYear startDate{year} genres averageScore siteUrl isAdult countryOfOrigin";
  var page=null, sub="foryou", topGenre="";
  var cache={foryou:null,trending:null,season:null,top:null};
  var gen={foryou:0,trending:0,season:0,top:0}; /* guards against stale responses overwriting fresh ones */
  var SUBS=[{k:"foryou",label:"For You"},{k:"trending",label:"Trending"},{k:"season",label:"This Season"},{k:"top",label:"Top Rated"}];
  try{var sv=localStorage.getItem("celarchive.discoverSub"); if(sv)sub=sv;}catch(e){}

  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function titleOf(m){return (m.title&&(m.title.english||m.title.romaji||m.title.native))||"Untitled"}
  function fmtType(f){return f==="MOVIE"?"Movie":f==="OVA"?"OVA":f==="ONA"?"ONA":f==="SPECIAL"?"Special":f==="MUSIC"?"Music":"TV"}
  function nowTime(){try{return new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}catch(e){return ""}}

  function al(query,variables){
    return fetch(AL,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","Accept":"application/json"},
      body:JSON.stringify({query:query,variables:variables||{}})}).then(function(r){if(!r.ok)throw 0;return r.json()});
  }
  function curSeason(){
    var d=new Date(), m=d.getMonth()+1, y=d.getFullYear();
    var s = m<=3?"WINTER":m<=6?"SPRING":m<=9?"SUMMER":"FALL";
    return {s:s,y:y,label:s.charAt(0)+s.slice(1).toLowerCase()+" "+y};
  }
  /* AniList id behind a library item (al-123 id, or its anilist.co URL) */
  function libAlId(it){
    if(!it)return null;
    var m=String(it.id||"").match(/^al-(\d+)$/); if(m)return +m[1];
    var u=String(it.alUrl||it.siteUrl||"").match(/anilist\.co\/anime\/(\d+)/); if(u)return +u[1];
    return null;
  }
  function ownedIds(){
    var L=window.CelArchiveLibrary, set={};
    if(L&&L.all)L.all().forEach(function(it){var id=libAlId(it); if(id)set[id]=true;});
    return set;
  }
  function notAdult(m){ return !(m&&(m.isAdult===true||(m.genres||[]).some(function(g){return /hentai/i.test(g)}))); }

  /* ---------- fetchers ---------- */
  function fetchTrending(){
    return al("query{Page(perPage:30){media(type:ANIME,sort:TRENDING_DESC){"+FRAG+"}}}",{})
      .then(function(j){return {items:((j.data&&j.data.Page&&j.data.Page.media)||[]).filter(notAdult)}});
  }
  function fetchSeason(){
    var cs=curSeason();
    return al("query($s:MediaSeason,$y:Int){Page(perPage:30){media(type:ANIME,season:$s,seasonYear:$y,sort:POPULARITY_DESC){"+FRAG+"}}}",{s:cs.s,y:cs.y})
      .then(function(j){return {items:((j.data&&j.data.Page&&j.data.Page.media)||[]).filter(notAdult),label:cs.label}});
  }
  function fetchTop(){
    var q = topGenre
      ? "query($g:String){Page(perPage:30){media(type:ANIME,sort:SCORE_DESC,genre:$g){"+FRAG+"}}}"
      : "query{Page(perPage:30){media(type:ANIME,sort:SCORE_DESC){"+FRAG+"}}}";
    return al(q, topGenre?{g:topGenre}:{}).then(function(j){return {items:((j.data&&j.data.Page&&j.data.Page.media)||[]).filter(notAdult)}});
  }
  /* For You: aggregate AniList "recommendations" + sequels across your highest-rated shows */
  function fetchForYou(){
    var L=window.CelArchiveLibrary;
    var lib=(L&&L.all)?L.all():[];
    var sources=lib.filter(function(it){return it&&it.kind==="anime"&&(it.score||0)>=8&&libAlId(it)&&!(L.isAdult&&L.isAdult(it))})
                    .sort(function(a,b){return (b.score||0)-(a.score||0)}).slice(0,10);
    if(sources.length<3) return Promise.resolve({cold:true});
    var owned=ownedIds();
    var ids=sources.map(libAlId);
    var byId={}; sources.forEach(function(it){byId[libAlId(it)]=it});
    var q="query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){id title{english romaji} "+
          "recommendations(perPage:12,sort:RATING_DESC){nodes{rating mediaRecommendation{"+FRAG+"}}} "+
          "relations{edges{relationType node{type "+FRAG+"}}}}}}";
    return al(q,{ids:ids}).then(function(j){
      var src=(j.data&&j.data.Page&&j.data.Page.media)||[];
      var agg={}; /* recId -> {m, score, from:[], sequel:bool} */
      src.forEach(function(sm){
        var srcTitle=(sm.title&&(sm.title.english||sm.title.romaji))||"a show you rated high";
        var srcScore=(byId[sm.id]&&byId[sm.id].score)||null;
        /* sequels of loved shows */
        ((sm.relations&&sm.relations.edges)||[]).forEach(function(ed){
          if(ed.relationType!=="SEQUEL")return;
          var n=ed.node; if(!n||n.type!=="ANIME"||!notAdult(n)||owned[n.id])return;
          if(!agg[n.id])agg[n.id]={m:n,score:0,from:[],sequel:false};
          agg[n.id].sequel=true; agg[n.id].seqOf=srcTitle; agg[n.id].seqScore=srcScore; agg[n.id].score+=50;
        });
        /* "fans also liked" */
        ((sm.recommendations&&sm.recommendations.nodes)||[]).forEach(function(nd){
          var n=nd&&nd.mediaRecommendation; if(!n||!notAdult(n)||owned[n.id])return;
          if(!agg[n.id])agg[n.id]={m:n,score:0,from:[],sequel:false};
          agg[n.id].score += Math.max(1,(nd.rating||1));
          if(agg[n.id].from.indexOf(srcTitle)<0)agg[n.id].from.push(srcTitle);
        });
      });
      /* drop any that are themselves source shows */
      ids.forEach(function(id){delete agg[id]});
      var list=Object.keys(agg).map(function(k){return agg[k]}).sort(function(a,b){return b.score-a.score}).slice(0,30);
      var reasons={};
      list.forEach(function(e){
        if(e.sequel){ reasons[e.m.id]="↳ Next season of "+esc(e.seqOf)+(e.seqScore?" (you rated "+e.seqScore+")":""); }
        else { var n=e.from.length; reasons[e.m.id]="↳ Liked by fans of "+esc(e.from[0])+(n>1?" & "+(n-1)+" other"+(n>2?"s":""):""); }
      });
      return {items:list.map(function(e){return e.m}), reasons:reasons};
    });
  }

  function load(which,force){
    if(cache[which]&&cache[which].loaded&&!force)return;
    var g=++gen[which]; /* only this, the newest request for `which`, may write its cache */
    cache[which]={loaded:false,failed:false,items:[],reasons:null,cold:false,ts:0};
    render();
    var p = which==="foryou"?fetchForYou() : which==="trending"?fetchTrending() : which==="season"?fetchSeason() : fetchTop();
    p.then(function(res){
      if(gen[which]!==g)return; /* a newer load superseded this one */
      /* cold start: fall back to Trending data under the For You tab */
      if(which==="foryou"&&res.cold){
        fetchTrending().then(function(t){ if(gen.foryou!==g)return; cache.foryou={loaded:true,failed:false,items:t.items||[],reasons:null,cold:true,ts:Date.now()}; if(sub==="foryou")render(); })
                       .catch(function(){ if(gen.foryou!==g)return; cache.foryou={loaded:true,failed:true,items:[],cold:true,ts:Date.now()}; if(sub==="foryou")render(); });
        cache.foryou={loaded:true,failed:false,items:[],reasons:null,cold:true,ts:Date.now()};
        render(); return;
      }
      cache[which]={loaded:true,failed:false,items:res.items||[],reasons:res.reasons||null,cold:!!res.cold,label:res.label||"",ts:Date.now()};
      render();
    }).catch(function(){ if(gen[which]!==g)return; cache[which]={loaded:true,failed:true,items:[],ts:Date.now()}; render(); });
  }

  /* ---------- rendering ---------- */
  function styleEl(){
    if(document.getElementById("disc-style"))return;
    var s=document.createElement("style");s.id="disc-style";
    s.textContent=
      ".disc-sub{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 12px}"+
      ".disc-stab{background:var(--surface);border:1px solid var(--line);color:var(--muted);font-family:inherit;font-weight:800;font-size:12.5px;border-radius:999px;padding:7px 15px;cursor:pointer}"+
      ".disc-stab[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}"+
      ".disc-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}"+
      ".disc-refresh{background:var(--surface-2);border:1px solid var(--line);color:var(--ink);font-family:inherit;font-weight:700;font-size:12px;border-radius:9px;padding:6px 12px;cursor:pointer}"+
      ".disc-refresh:hover{border-color:var(--accent);color:var(--accent)}"+
      ".disc-upd{font-size:11.5px;color:var(--muted)}"+
      ".disc-ctx{font-size:12.5px;color:var(--muted);line-height:1.5;margin:0 0 14px}"+
      ".disc-ctx b{color:var(--ink)}"+
      ".disc-note{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 13px;color:var(--muted);font-size:12.5px;margin:0 0 14px}"+
      ".disc-note b{color:var(--ink)}"+
      ".disc-gf{margin-left:auto;display:flex;align-items:center;gap:7px;font-size:12px;color:var(--muted)}"+
      ".disc-gf select{background:var(--surface-2);border:1px solid var(--line);color:var(--ink);font-family:inherit;font-size:12px;border-radius:8px;padding:5px 9px}"+
      ".disc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}"+
      ".disc-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}"+
      ".disc-card.owned{opacity:.78}"+
      ".disc-pw{position:relative;display:block;aspect-ratio:3/4;background:var(--surface-2)}"+
      ".disc-poster{width:100%;height:100%;object-fit:cover;display:block}"+
      ".disc-score{position:absolute;top:7px;right:7px;background:var(--accent);color:var(--accent-ink);font-weight:900;font-size:12.5px;min-width:30px;height:30px;padding:0 6px;border-radius:999px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 7px rgba(0,0,0,.45)}"+
      ".disc-score.none{background:var(--surface-2);color:var(--muted)}"+
      ".disc-rank{position:absolute;top:7px;left:7px;background:rgba(8,6,16,.82);color:#fff;font-weight:900;font-size:11px;padding:3px 8px;border-radius:8px}"+
      ".disc-info{padding:9px 10px 11px;display:flex;flex-direction:column;gap:6px}"+
      ".disc-t{font-weight:800;font-size:13px;line-height:1.25;color:var(--ink);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}"+
      ".disc-stks{display:flex;gap:4px;flex-wrap:wrap}"+
      ".disc-pubst{font-size:8.5px;font-weight:900;letter-spacing:.05em;padding:2px 6px;border-radius:5px;line-height:1}"+
      ".disc-pubst.jump{background:#e60012;color:#fff}"+
      ".disc-meta{font-size:10.5px;color:var(--muted);font-family:ui-monospace,monospace}"+
      ".disc-genres{font-size:10px;color:var(--muted);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}"+
      ".disc-why{font-size:10.5px;color:var(--accent);background:color-mix(in srgb,var(--accent) 12%,transparent);border:1px solid color-mix(in srgb,var(--accent) 28%,transparent);border-radius:7px;padding:5px 7px;line-height:1.3}"+
      ".disc-add{margin-top:1px;border:1px solid var(--accent);background:color-mix(in srgb,var(--accent) 13%,transparent);color:var(--accent);font-family:inherit;font-weight:800;font-size:12px;padding:7px;border-radius:9px;cursor:pointer}"+
      ".disc-add:hover{background:color-mix(in srgb,var(--accent) 22%,transparent)}"+
      ".disc-add.owned{border-color:var(--line);background:var(--surface-2);color:var(--muted);cursor:default}"+
      ".disc-empty{border:1px dashed var(--line);border-radius:16px;padding:42px 22px;text-align:center;color:var(--muted)}"+
      ".disc-empty h3{color:var(--ink);font-size:17px;margin:0 0 6px}"+
      ".disc-empty button{margin-top:12px;background:var(--accent);color:var(--accent-ink);border:none;border-radius:10px;font-family:inherit;font-weight:800;font-size:13px;padding:8px 16px;cursor:pointer}";
    document.head.appendChild(s);
  }

  function cardHTML(m,reasons,owned){
    var L=window.CelArchiveLibrary;
    var k=String(m.id), title=titleOf(m), img=m.coverImage&&m.coverImage.large;
    var sc=(m.averageScore!=null)?(m.averageScore/10).toFixed(1):null;
    var meta=[fmtType(m.format),(m.seasonYear||(m.startDate&&m.startDate.year)||""),(m.episodes?m.episodes+" ep":"")].filter(Boolean).join(" · ");
    var genres=(m.genres||[]).filter(function(g){return !/hentai/i.test(g)}).slice(0,3).join(" · ");
    var isJump=L&&L.isJump&&L.isJump({title:(m.title&&m.title.english)||title,altTitle:(m.title&&m.title.romaji)||""});
    var why=reasons&&reasons[m.id];
    var isOwned=!!owned[m.id];
    return '<div class="disc-card'+(isOwned?" owned":"")+'">'+
      '<a class="disc-pw" href="'+esc(m.siteUrl||"#")+'" target="_blank" rel="noopener noreferrer">'+
        (img?'<img class="disc-poster" src="'+esc(img)+'" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.style.display=\'none\'">':'')+
        '<span class="disc-score'+(sc?"":" none")+'">'+(sc||"–")+'</span>'+
      '</a>'+
      '<div class="disc-info">'+
        '<div class="disc-t" title="'+esc(title)+'">'+esc(title)+'</div>'+
        (isJump?'<div class="disc-stks"><span class="disc-pubst jump">JUMP</span></div>':'')+
        (meta?'<div class="disc-meta">'+esc(meta)+'</div>':'')+
        (genres?'<div class="disc-genres">'+esc(genres)+'</div>':'')+
        (why?'<div class="disc-why">'+why+'</div>':'')+
        (isOwned
          ? '<button type="button" class="disc-add owned" disabled>\u2713 In your library</button>'
          : '<button type="button" class="disc-add" data-add="'+esc(k)+'">+ Plan to watch</button>')+
      '</div></div>';
  }

  function allGenresList(){
    return ["Action","Adventure","Comedy","Drama","Fantasy","Horror","Mahou Shoujo","Mecha","Music","Mystery","Psychological","Romance","Sci-Fi","Slice of Life","Sports","Supernatural","Thriller","Ecchi"];
  }

  function render(){
    if(!page)return;
    var body=page.querySelector("#disc-body"); if(!body)return;
    var c=cache[sub];
    var html="";
    /* context line / notes */
    if(sub==="foryou"){
      if(c&&c.loaded&&c.cold){
        html+='<div class="disc-note"><b>Rate more to unlock recommendations.</b> Once you\u2019ve rated a few shows 8+, this tab fills with picks based on your taste. For now, here\u2019s what\u2019s trending.</div>';
      } else {
        html+='<div class="disc-ctx">Picks based on the shows you rated highest \u2014 AniList \u201cfans also liked\u201d plus next seasons of what you loved, minus anything already in your library.</div>';
      }
    } else if(sub==="trending"){
      html+='<div class="disc-ctx">What the community is watching right now, from AniList.</div>';
    } else if(sub==="season"){
      html+='<div class="disc-ctx">This season\u2019s anime'+(c&&c.label?' \u2014 <b>'+esc(c.label)+'</b>':'')+', by popularity.</div>';
    } else if(sub==="top"){
      var opts='<option value="">All genres</option>'+allGenresList().map(function(g){return '<option value="'+esc(g)+'"'+(g===topGenre?" selected":"")+'>'+esc(g)+'</option>'}).join("");
      html+='<div class="disc-ctx" style="display:flex;align-items:center;flex-wrap:wrap;gap:8px">Highest community scores of all time.<span class="disc-gf">Genre <select id="disc-genre">'+opts+'</select></span></div>';
    }
    /* body states */
    if(!c||!c.loaded){
      html+='<div class="disc-empty"><h3>Loading\u2026</h3><p>Pulling from AniList.</p></div>';
    } else if(c.failed){
      html+='<div class="disc-empty"><h3>Couldn\u2019t reach AniList</h3><p>Check your connection and try again.</p><button type="button" data-retry>Retry</button></div>';
    } else if(!c.items.length){
      html+='<div class="disc-empty"><h3>Nothing to show</h3><p>No titles came back for this view.</p></div>';
    } else {
      var owned=ownedIds();
      html+='<div class="disc-grid">'+c.items.map(function(m){return cardHTML(m,c.reasons,owned)}).join("")+'</div>';
    }
    body.innerHTML=html;
  }

  function setSub(k){ sub=k; try{localStorage.setItem("celarchive.discoverSub",k)}catch(e){} renderTabs(); render(); load(k,false); }

  function renderTabs(){
    if(!page)return;
    var bar=page.querySelector("#disc-tabs"); if(!bar)return;
    bar.innerHTML=SUBS.map(function(t){return '<button type="button" class="disc-stab" data-sub="'+t.k+'" aria-pressed="'+(t.k===sub)+'">'+t.label+'</button>'}).join("");
  }

  function addToPlan(m){
    var L=window.CelArchiveLibrary; if(!L)return;
    var lid="al-"+m.id;
    if(L.has(lid)){ var ex=L.get(lid); if(ex){ex.status=ex.status||"plan"; ex.updatedAt=Date.now(); L.put(ex);} render(); return; }
    var f=m.format, type=f==="MOVIE"?"Movie":f==="OVA"?"OVA":f==="ONA"?"ONA":f==="SPECIAL"?"Special":"TV";
    L.put({id:lid, title:titleOf(m), kind:"anime", type:type,
      year:(m.seasonYear||(m.startDate&&m.startDate.year)||null),
      genres:(m.genres||[]).filter(function(g){return !/hentai/i.test(g)}).slice(),
      poster:(m.coverImage&&m.coverImage.large)||null,
      alUrl:m.siteUrl||null, alScore:(m.averageScore!=null?Math.round(m.averageScore)/10:null), alScoreTried:true,
      status:"plan", seasons:[], favorite:false, score:null, updatedAt:Date.now(), _fromDiscover:true});
    render();
  }

  function build(){
    styleEl();
    page.innerHTML='<div class="canv-phead"><h2>Discover</h2><div class="sub">recommendations &amp; what to watch next \u2014 live from AniList</div></div>'+
      '<div class="disc-sub" id="disc-tabs"></div>'+
      '<div class="disc-bar"><button type="button" class="disc-refresh" data-refresh>\u21bb Refresh</button><span class="disc-upd" id="disc-upd"></span></div>'+
      '<div id="disc-body"></div>';
    renderTabs(); render();
    page.addEventListener("click",function(e){
      var st=e.target.closest("[data-sub]"); if(st){setSub(st.getAttribute("data-sub"));return}
      if(e.target.closest("[data-refresh]")){load(sub,true);return}
      if(e.target.closest("[data-retry]")){load(sub,true);return}
      var ab=e.target.closest("[data-add]"); if(ab){
        var k=ab.getAttribute("data-add"), c=cache[sub], m=null,i;
        if(c&&c.items)for(i=0;i<c.items.length;i++)if(String(c.items[i].id)===k){m=c.items[i];break}
        if(m)addToPlan(m);
        return;
      }
    });
    page.addEventListener("change",function(e){
      var g=e.target.closest("#disc-genre"); if(g){topGenre=g.value; load("top",true);}
    });
    /* re-pull when the Discover tab is (re)opened: recomputes For You against the
       current library and refreshes anything older than 2 min */
    var navBtn=document.querySelector('#canv-nav [data-view="discover"]');
    if(navBtn)navBtn.addEventListener("click",function(){
      var c=cache[sub];
      if(sub==="foryou"&&c&&c.cold){load("foryou",true);return;}   /* library may have loaded since */
      if(c&&c.ts&&Date.now()-c.ts>120000)load(sub,true);
    });
    /* wait for the library to finish loading before the first For You pass,
       so a not-yet-loaded library isn't mistaken for "too few ratings" */
    (function kickoff(tries){
      tries=tries||0;
      var L=window.CelArchiveLibrary;
      if(sub==="foryou" && L && L.loaded && !L.loaded() && tries<50){ return void setTimeout(function(){kickoff(tries+1)},120); }
      load(sub,false);
    })(0);
  }

  function mount(tries){
    tries=tries||0;
    var nav=window.CelArchiveNav;
    if(nav&&nav.pages&&nav.pages.discover){page=nav.pages.discover;build();return}
    if(tries<40)return void setTimeout(function(){mount(tries+1)},100);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){mount(0)});else mount(0);
})();
