/* ============================================================================
   Cel Archive — Reading   (celarchive-reading.js)
   A SEPARATE tracker for manga / manhwa / manhua, kept apart from the show
   Library. Its own localStorage key (celarchive.reading.v1), its own add/edit
   sheet, grid, filters and backup. Mounts into the Reading tab from the nav.
   ========================================================================== */
(function () {
  "use strict";
  var LS = "celarchive.reading.v1";
  function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  /* AniList descriptions arrive as HTML — turn them into clean plain text */
  function stripHtml(s){if(!s)return "";return String(s).replace(/<br\s*\/?>(\n)?/gi,"\n").replace(/<\/p>/gi,"\n\n").replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#0?39;|&apos;|&rsquo;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&nbsp;/g," ").replace(/\n{3,}/g,"\n\n").trim();}
  function newId(){return "r"+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}

  var TYPES = [
    ["manga","Manga","JP"],
    ["manhwa","Manhwa","KR"],
    ["manhua","Manhua","CN"],
    ["ln","Light novel",""]
  ];
  var TYPE_LABEL={}, TYPE_ORIGIN={}; TYPES.forEach(function(t){TYPE_LABEL[t[0]]=t[1];TYPE_ORIGIN[t[0]]=t[2]});
  var STATUS = [
    ["reading","Reading"],["caught_up","Caught up"],["completed","Completed"],["on_hold","On hold"],
    ["dropped","Dropped"],["plan","Plan to read"]
  ];
  var STATUS_LABEL={}; STATUS.forEach(function(s){STATUS_LABEL[s[0]]=s[1]});
  var SORTS=[["updated","Recently updated"],["title","Title A–Z"],["score","Your score"],["chapters","Chapters read"]];
  var GENRES=["Action","Adventure","Comedy","Drama","Fantasy","Romance","Sci-Fi","Slice of Life","Mystery","Horror","Thriller","Psychological","Supernatural","Sports","Mecha","Historical","Martial Arts","Military","School","Isekai","Seinen","Shounen","Shoujo","Josei","Harem","Ecchi","Yuri","Yaoi (BL)","Gore","Cultivation","Wuxia","Xianxia","Regression","System","Villainess"];
  var SCORE_LABEL={10:"Masterpiece",9:"Great",8:"Very good",7:"Good",6:"Fine",5:"Average",4:"Bad",3:"Very bad",2:"Horrible",1:"Appalling"};

  /* normalize stored genres (older entries saved a comma string) to an array */
  function genreArr(g){return Array.isArray(g)?g.slice():(typeof g==="string"&&g.trim()?g.split(/\s*,\s*/).filter(Boolean):[])}

  var items = load();
  var filterType = "all";
  var filterColl = "all";  /* "all" | "fav" | a status key */
  var q = "";
  var sort = lsGet("celarchive.readsort") || "updated";
  var page = null;

  function load(){try{var a=JSON.parse(lsGet(LS)||"[]");return Array.isArray(a)?a:[]}catch(e){return []}}
  function save(){lsSet(LS, JSON.stringify(items))}
  function find(id){for(var i=0;i<items.length;i++)if(items[i].id===id)return items[i];return null}

  /* ---- notifications store ---- */
  var NOTES_LS="celarchive.readnotes.v1";
  function loadNotes(){try{var a=JSON.parse(lsGet(NOTES_LS)||"[]");return Array.isArray(a)?a:[]}catch(e){return []}}
  function saveNotes(a){lsSet(NOTES_LS, JSON.stringify(a.slice(0,60)))}

  /* ---- AniList (manga / manhwa / manhua / light novels live under type MANGA) ---- */
  var PUB_STATUS={
    RELEASING:{l:"Ongoing",c:"#2f9e44"},
    FINISHED:{l:"Ended",c:"#1c7ed6"},
    NOT_YET_RELEASED:{l:"Not yet released",c:"#868e96"},
    CANCELLED:{l:"Cancelled",c:"#e03131"},
    HIATUS:{l:"On hiatus",c:"#f08c00"}
  };
  function alTitleOf(m){return (m&&m.title&&(m.title.english||m.title.romaji||m.title.native))||""}
  function typeFromAL(m){
    if(m.format==="NOVEL")return "ln";
    var c=m.countryOfOrigin;
    if(c==="KR")return "manhwa"; if(c==="CN")return "manhua"; return "manga";
  }
  function alAuthorOf(m){
    var edges=(m.staff&&m.staff.edges)||[];
    var story=edges.filter(function(e){return /story|author|original creator|art/i.test(e.role||"")});
    var pick=(story.length?story:edges).slice(0,2).map(function(e){return e.node&&e.node.name&&e.node.name.full}).filter(Boolean);
    return pick.join(", ");
  }
  function alTotalOf(m){return typeFromAL(m)==="ln"?(m.volumes||m.chapters||null):(m.chapters||m.volumes||null)}
  function alSearch(query){
    var gql="query($q:String){Page(perPage:10){media(search:$q,type:MANGA,sort:SEARCH_MATCH){id title{english romaji native} coverImage{large} chapters volumes status format countryOfOrigin genres siteUrl averageScore description(asHtml:false) staff(perPage:6){edges{role node{name{full}}}}}}}";
    return fetch("https://graphql.anilist.co",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:gql,variables:{q:query}})})
      .then(function(r){if(!r.ok)throw new Error("anilist "+r.status);return r.json()})
      .then(function(j){return (j.data&&j.data.Page&&j.data.Page.media)||[]});
  }
  function alByIds(ids){
    var gql="query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:MANGA){id title{english romaji} chapters volumes status format countryOfOrigin}}}";
    return fetch("https://graphql.anilist.co",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:gql,variables:{ids:ids}})})
      .then(function(r){if(!r.ok)throw new Error("anilist "+r.status);return r.json()})
      .then(function(j){return (j.data&&j.data.Page&&j.data.Page.media)||[]});
  }
  function fmtAgoG(ts){if(!ts)return "";var s=Math.round((Date.now()-ts)/1000);if(s<60)return "just now";var m=Math.round(s/60);if(m<60)return m+"m ago";var h=Math.round(m/60);if(h<24)return h+"h ago";return Math.round(h/24)+"d ago";}

  /* ---- MangaDex: how many chapters/volumes are ACTUALLY out right now
         (AniList only stores the final count, so ongoing titles come back blank).
         Only covers manga / manhwa / manhua — MangaDex has no light novels. ---- */
  function mdFind(title, alId){
    var url="https://api.mangadex.org/manga?limit=5&order[relevance]=desc&title="+encodeURIComponent(title);
    return fetch(url,{headers:{"Accept":"application/json"}})
      .then(function(r){if(!r.ok)throw new Error("md "+r.status);return r.json()})
      .then(function(j){
        var data=(j&&j.data)||[]; if(!data.length)return null;
        var pick=null;
        if(alId){var want=String(alId);pick=data.filter(function(m){return m.attributes&&m.attributes.links&&String(m.attributes.links.al)===want})[0];}
        return pick||data[0];
      });
  }
  function mdAggregate(id){
    return fetch("https://api.mangadex.org/manga/"+id+"/aggregate?translatedLanguage[]=en",{headers:{"Accept":"application/json"}})
      .then(function(r){if(!r.ok)throw new Error("md agg "+r.status);return r.json()})
      .then(function(j){
        var vols=(j&&j.volumes)||{}, volNums=[], chNums=[];
        Object.keys(vols).forEach(function(vk){
          if(vk!=="none"&&!isNaN(+vk))volNums.push(+vk);
          var chs=(vols[vk]&&vols[vk].chapters)||{};
          Object.keys(chs).forEach(function(ck){if(!isNaN(+ck))chNums.push(+ck);});
        });
        return {volumes:volNums.length?Math.max.apply(null,volNums):null, chapters:chNums.length?Math.max.apply(null,chNums):null};
      });
  }
  /* returns {id, volumes, chapters} of what's currently released, or null */
  function mdCurrent(title, alId){
    return mdFind(title, alId).then(function(m){ if(!m)return null; return mdAggregate(m.id).then(function(a){return {id:m.id, volumes:a.volumes, chapters:a.chapters};}); });
  }

  /* ---- notifications feed ---- */
  function noteText(n){
    if(n.kind==="chapters")return '📖 <b>'+esc(n.title)+'</b> — '+(n.unit==="vol"?"new volume":"new chapters")+': '+n.from+' → '+n.to;
    if(n.kind==="ended")return '🏁 <b>'+esc(n.title)+'</b> has officially ended';
    if(n.kind==="cancelled")return '🚫 <b>'+esc(n.title)+'</b> was cancelled';
    if(n.kind==="hiatus")return '⏸️ <b>'+esc(n.title)+'</b> went on hiatus';
    return esc(n.title||"");
  }
  function notesPanel(){
    var notes=loadNotes(); var unread=notes.filter(function(n){return !n.read});
    if(!unread.length)return "";
    return '<div class="rd-notes"><div class="rd-noteshd"><span class="rd-notesttl">🔔 Updates <b>'+unread.length+'</b></span><span class="sp"></span><button type="button" class="rd-link" data-notes-read>Mark all read</button><button type="button" class="rd-link" data-notes-clear>Clear</button></div>'+
      unread.slice(0,12).map(function(n){return '<div class="rd-noterow"'+(n.rid?' data-noteopen="'+esc(n.rid)+'"':'')+'><span class="rd-notemsg">'+noteText(n)+'</span><span class="rd-noteat">'+fmtAgoG(n.at)+'</span></div>'}).join("")+
      '</div>';
  }

  /* ---- sync: refresh tracked titles from AniList, diff, write notifications ---- */
  var syncing=false;
  function syncAL(force){
    if(syncing)return Promise.resolve();
    var withId=items.filter(function(x){return x.alId});
    if(!withId.length)return Promise.resolve();
    var last=+(lsGet("celarchive.readsyncAt")||0);
    if(!force && last && (Date.now()-last)<6*3600*1000)return Promise.resolve();
    syncing=true;
    var ids=withId.map(function(x){return x.alId}), chunks=[];
    for(var i=0;i<ids.length;i+=50)chunks.push(ids.slice(i,i+50));
    var notes=loadNotes();
    /* bump a title's count and log it, flipping Caught up → On hold on new releases */
    function bump(x,newTot,unit){
      var prev=(x.cBase!=null?x.cBase:null);
      if(newTot!=null && prev!=null && newTot>prev){
        notes.unshift({id:newId(),kind:"chapters",title:x.title,from:prev,to:newTot,unit:unit,at:Date.now(),read:false,rid:x.id});
        x.total=newTot; if(x.status==="caught_up")x.status="on_hold";
      } else if(newTot!=null && x.total==null){ x.total=newTot; }
    }
    return Promise.all(chunks.map(function(c){return alByIds(c).catch(function(){return []})})).then(function(parts){
      var byId={}; parts.forEach(function(arr){arr.forEach(function(m){byId[m.id]=m})});
      withId.forEach(function(x){
        var m=byId[x.alId]; if(!m)return;
        /* status changes (ended / cancelled / hiatus) always come from AniList */
        if(m.status && m.status!==x.alStatus){
          if(m.status==="FINISHED")notes.unshift({id:newId(),kind:"ended",title:x.title,at:Date.now(),read:false,rid:x.id});
          else if(m.status==="CANCELLED")notes.unshift({id:newId(),kind:"cancelled",title:x.title,at:Date.now(),read:false,rid:x.id});
          else if(m.status==="HIATUS")notes.unshift({id:newId(),kind:"hiatus",title:x.title,at:Date.now(),read:false,rid:x.id});
          x.alStatus=m.status;
        }
        /* for titles NOT tracked on MangaDex, use AniList's count (final count) */
        if(!x.mdId){
          var ln=x.type==="ln", newTot=ln?(m.volumes||null):(m.chapters||null);
          x.cBase=(x.alChapters!=null?x.alChapters:null);
          bump(x,newTot,ln?"vol":"ch");
          if(newTot!=null)x.alChapters=newTot;
          delete x.cBase;
        }
        x.alSyncAt=Date.now();
      });
      /* MangaDex pass: real "currently out" counts, one title at a time (rate-limit friendly) */
      var mdItems=items.filter(function(x){return x.mdId});
      function mdPass(i){
        if(i>=mdItems.length)return Promise.resolve();
        var x=mdItems[i];
        return mdAggregate(x.mdId).then(function(a){
          x.cBase=(x.curChapters!=null?x.curChapters:null);
          bump(x,a.chapters,"ch");
          if(a.chapters!=null)x.curChapters=a.chapters;
          if(a.volumes!=null)x.curVolumes=a.volumes;
          delete x.cBase; x.alSyncAt=Date.now();
        }).catch(function(){}).then(function(){return new Promise(function(r){setTimeout(function(){r(mdPass(i+1))},220)})});
      }
      return mdPass(0).then(function(){
        saveNotes(notes); lsSet("celarchive.readsyncAt",String(Date.now()));
        save(); syncing=false; if(page)render();
        return true;
      });
    }).catch(function(){syncing=false;});
  }

  function grad(seed){var s=String(seed||""),h=0,i;for(i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;var a=h%360,b=(a+38)%360;return "linear-gradient(150deg,hsl("+a+" 42% 32%),hsl("+b+" 52% 46%))"}
  function ini(n){return esc((String(n||"?").trim().split(/\s+/).map(function(w){return w[0]}).join("")||"?").slice(0,2)).toUpperCase()}

  /* ---- styles ---- */
  function styleEl(){
    if(document.getElementById("rd-style"))return;
    var s=document.createElement("style");s.id="rd-style";
    s.textContent=
      ".rd-phead{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:6px}"+
      ".rd-phead h2{margin:0;font-family:var(--display,inherit);font-size:clamp(22px,4vw,30px);line-height:1.05}"+
      ".rd-phead .sub{color:var(--muted);font-size:13px;margin-bottom:3px}"+
      ".rd-phead .sp{flex:1}"+
      ".rd-add{background:var(--accent);color:var(--accent-ink);border:none;border-radius:999px;font-family:inherit;font-weight:800;font-size:13.5px;padding:9px 18px;cursor:pointer}"+
      ".rd-add:hover{filter:brightness(1.06)}"+
      ".rd-notes{background:color-mix(in srgb,var(--accent) 10%,var(--surface));border:1px solid var(--accent);border-radius:14px;padding:10px 14px;margin:14px 0 4px}"+
      ".rd-noteshd{display:flex;align-items:center;gap:8px;margin-bottom:4px}"+
      ".rd-notesttl{font-weight:800;font-size:13px;color:var(--ink)}"+
      ".rd-notesttl b{background:var(--accent);color:var(--accent-ink);border-radius:999px;padding:1px 7px;font-size:11px;margin-left:3px}"+
      ".rd-noterow{display:flex;align-items:center;gap:10px;padding:5px 0;border-top:1px solid color-mix(in srgb,var(--accent) 22%,transparent);font-size:13px}"+
      ".rd-noterow[data-noteopen]{cursor:pointer}"+
      ".rd-noterow[data-noteopen]:hover .rd-notemsg{text-decoration:underline}"+
      ".rd-notemsg{flex:1;color:var(--ink)}.rd-notemsg b{font-weight:700}"+
      ".rd-noteat{color:var(--muted);font-size:11.5px;flex:0 0 auto}"+
      ".rd-syncbar{display:flex;align-items:center;gap:12px;margin:10px 0 0}"+
      ".rd-synced{font-size:12px;color:var(--muted)}"+
      ".rd-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0}"+
      ".rd-stat{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:2px;min-width:0}"+
      ".rd-stat .k{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:700}"+
      ".rd-stat .v{font-family:var(--display,inherit);font-size:26px;line-height:1.1;font-variant-numeric:tabular-nums}"+
      ".rd-rail{display:flex;align-items:center;gap:6px;overflow-x:auto;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px;margin:14px 0 10px;scrollbar-width:none;scroll-behavior:smooth;-webkit-overflow-scrolling:touch}"+
      ".rd-rail::-webkit-scrollbar{display:none}"+
      ".rd-railSec{display:flex;align-items:center;gap:6px;flex:0 0 auto}"+
      ".rd-railSec+.rd-railSec{border-left:1px solid var(--line);padding-left:8px}"+
      ".rd-railLbl{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:800;white-space:nowrap;padding:0 2px}"+
      ".rd-railItem{display:flex;align-items:center;gap:6px;white-space:nowrap;flex:0 0 auto;background:var(--surface);border:1px solid var(--line);color:var(--ink);font-family:inherit;font-size:13px;font-weight:600;padding:7px 12px;border-radius:999px;cursor:pointer}"+
      ".rd-railItem[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}"+
      ".rd-rn{font-size:11.5px;color:var(--muted);font-variant-numeric:tabular-nums}"+
      ".rd-railItem[aria-pressed=true] .rd-rn{color:var(--accent-ink)}"+
      ".rd-rdot{width:7px;height:7px;border-radius:999px;flex:0 0 auto}"+
      ".rd-ctrls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0 16px}"+
      ".rd-search{flex:1;min-width:150px;background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:9px 15px;font-family:inherit;font-size:14px;color:var(--ink)}"+
      ".rd-chips{display:flex;gap:6px;flex-wrap:wrap}"+
      ".rd-chip{background:var(--surface);border:1px solid var(--line);color:var(--muted);font-family:inherit;font-weight:700;font-size:12.5px;border-radius:999px;padding:7px 14px;cursor:pointer}"+
      ".rd-chip[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}"+
      ".rd-coll{margin:2px 0 10px}"+
      ".rd-ct{font-weight:800;opacity:.75;margin-left:3px;font-variant-numeric:tabular-nums}"+
      ".rd-chlbl{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);align-self:center;margin-right:2px}"+
      ".rd-favchip[aria-pressed=true]{background:#ff6b9d;border-color:#ff6b9d;color:#fff}"+
      ".rd-sel{background:var(--surface);border:1px solid var(--line);color:var(--ink);font-family:inherit;font-size:13px;border-radius:999px;padding:8px 13px;cursor:pointer}"+
      ".rd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}"+
      ".rd-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;transition:transform .12s,box-shadow .12s;text-align:left;font-family:inherit;color:inherit;padding:0}"+
      ".rd-card:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(0,0,0,.18)}"+
      ".rd-cover{aspect-ratio:3/4;position:relative;display:flex;align-items:center;justify-content:center;color:#fff}"+
      ".rd-cover .rd-ini{font-family:var(--display,inherit);font-size:34px;opacity:.9;text-shadow:0 2px 10px rgba(0,0,0,.3)}"+
      ".rd-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}"+
      ".rd-badge{position:absolute;top:8px;left:8px;background:rgba(0,0,0,.55);color:#fff;font-size:10.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:3px 8px;border-radius:999px;backdrop-filter:blur(3px)}"+
      ".rd-fav{position:absolute;top:6px;right:6px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1;border-radius:999px;background:rgba(0,0,0,.45);color:#fff;cursor:pointer;backdrop-filter:blur(3px);transition:transform .12s,color .12s}"+
      ".rd-fav:hover{transform:scale(1.12)}"+
      ".rd-fav.on{color:#ff6b9d}"+
      ".rd-score{position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,.55);color:#ffd36b;font-size:12px;font-weight:800;padding:3px 8px;border-radius:999px;backdrop-filter:blur(3px)}"+
      ".rd-pill{position:absolute;bottom:8px;left:8px;font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:999px;color:#fff}"+
      ".rd-s-reading{background:#2f9e44}.rd-s-caught_up{background:#0c8599}.rd-s-completed{background:#1c7ed6}.rd-s-on_hold{background:#f08c00}.rd-s-dropped{background:#e03131}.rd-s-plan{background:#6741d9}"+
      ".rd-body{padding:10px 12px 12px;display:flex;flex-direction:column;gap:4px}"+
      ".rd-title{font-weight:700;font-size:13.5px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}"+
      ".rd-meta{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}"+
      ".rd-prog{height:5px;border-radius:999px;background:var(--surface-2,rgba(127,127,127,.18));overflow:hidden;margin-top:3px}"+
      ".rd-prog b{display:block;height:100%;background:var(--accent)}"+
      ".rd-note{font-size:11.5px;color:var(--muted);margin-top:2px;display:flex;align-items:center;gap:5px}"+
      ".rd-dot{width:7px;height:7px;border-radius:999px;display:inline-block;flex:0 0 auto}"+
      ".rd-empty{background:var(--surface);border:1px dashed var(--line);border-radius:16px;padding:40px 24px;text-align:center;color:var(--muted)}"+
      ".rd-empty h3{margin:0 0 6px;color:var(--ink);font-family:var(--display,inherit)}"+
      ".rd-scrim{position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:flex-start;justify-content:center;padding:28px 16px;overflow:auto;z-index:9000}"+
      ".rd-modal{background:var(--bg,var(--surface));border:1px solid var(--line);border-radius:18px;width:100%;max-width:520px;padding:20px 22px 22px;box-shadow:0 20px 60px rgba(0,0,0,.4)}"+
      ".rd-mh{display:flex;align-items:center;gap:10px;margin-bottom:14px}"+
      ".rd-mh h2{margin:0;font-family:var(--display,inherit);font-size:21px;flex:1}"+
      ".rd-x{background:var(--surface);border:1px solid var(--line);color:var(--ink);border-radius:999px;width:34px;height:34px;font-size:18px;cursor:pointer;line-height:1}"+
      ".rd-field{margin-bottom:13px}"+
      ".rd-field label{display:block;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin-bottom:5px}"+
      ".rd-field input,.rd-field select,.rd-field textarea{width:100%;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-family:inherit;font-size:14px;color:var(--ink)}"+
      ".rd-field textarea{min-height:70px;resize:vertical;font-family:inherit}"+
      ".rd-step{display:flex;align-items:stretch}"+
      ".rd-step input{flex:1;width:100%;border-radius:0;text-align:center;border-left:none;border-right:none;min-width:0;padding:12px 2px;font-size:20px;font-variant-numeric:tabular-nums}"+
      ".rd-step input::-webkit-outer-spin-button,.rd-step input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}"+
      ".rd-step input[type=number]{-moz-appearance:textfield;appearance:textfield}"+
      ".rd-stepb{flex:0 0 auto;width:42px;padding:0;background:var(--surface);border:1px solid var(--line);color:var(--ink);font-size:22px;line-height:1;font-family:inherit;cursor:pointer;user-select:none}"+
      ".rd-stepb:first-child{border-radius:10px 0 0 10px}.rd-stepb:last-child{border-radius:0 10px 10px 0}"+
      ".rd-stepb:active{background:var(--accent);color:var(--accent-ink)}"+
      ".rd-scorepick{display:grid;grid-template-columns:repeat(10,1fr);gap:4px}"+
      ".rd-scorepick button{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:8px;padding:9px 0;font-family:var(--mono,inherit);font-weight:600;font-size:14px;cursor:pointer}"+
      ".rd-scorepick button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}"+
      ".rd-scorehint{font-size:12.5px;color:var(--muted);min-height:1.2em;margin-top:6px}"+
      ".rd-ecomm{display:flex;align-items:center;gap:10px;margin-top:9px;background:var(--surface-2,rgba(127,127,127,.12));border:1px solid var(--line);border-radius:11px;padding:9px 11px}"+
      ".rd-ecomm[hidden]{display:none}"+
      ".rd-ecomm.up{border-color:#2f9e4488}.rd-ecomm.down{border-color:#e0313188}"+
      ".rd-ecomm .cn{font-family:var(--mono,inherit);font-weight:800;font-size:16px;color:#1c7ed6;flex:none;text-align:center;line-height:1}"+
      ".rd-ecomm .cn small{display:block;font-size:8px;color:var(--muted);font-weight:700;letter-spacing:.04em;margin-top:2px}"+
      ".rd-ecomm .ct{font-size:12.5px;color:var(--muted);line-height:1.35}.rd-ecomm .ct b{color:var(--ink)}"+
      ".rd-ecomm .cp{margin-left:auto;flex:none;font-weight:800;font-size:12px;border-radius:999px;padding:4px 10px;border:1px solid var(--line)}"+
      ".rd-ecomm.up .cp{color:#2f9e44;border-color:#2f9e4488;background:#2f9e4420}"+
      ".rd-ecomm.down .cp{color:#e03131;border-color:#e0313188;background:#e0313120}"+
      ".rd-ecomm.even .cp{color:var(--muted)}"+
      ".rd-gpick{display:flex;flex-wrap:wrap;gap:6px}"+
      ".rd-gpick button{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:5px 11px;font-size:12.5px;font-family:inherit;cursor:pointer}"+
      ".rd-gpick button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}"+
      ".rd-gadd{display:flex;gap:6px;margin-top:8px}"+
      ".rd-gadd input{flex:1}"+
      ".rd-gaddbtn{background:var(--surface);border:1px solid var(--line);color:var(--ink);border-radius:10px;padding:0 16px;font-family:inherit;font-weight:700;font-size:13px;cursor:pointer}"+
      ".rd-alsearch{position:relative}"+
      ".rd-alsearch input{border-color:var(--accent)}"+
      ".rd-allbl{font-weight:600;letter-spacing:0;text-transform:none;color:var(--muted);opacity:.85}"+
      ".rd-alres{position:absolute;left:0;right:0;top:100%;z-index:30;margin-top:4px;background:var(--bg,var(--surface));border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 40px rgba(0,0,0,.4);max-height:320px;overflow:auto}"+
      ".rd-alrow{display:flex;gap:10px;align-items:center;width:100%;background:transparent;border:none;border-bottom:1px solid var(--line);padding:8px 10px;cursor:pointer;text-align:left;font-family:inherit;color:inherit}"+
      ".rd-alrow:last-child{border-bottom:none}"+
      ".rd-alrow:hover{background:color-mix(in srgb,var(--accent) 12%,transparent)}"+
      ".rd-alrow img,.rd-alph{width:38px;height:54px;object-fit:cover;border-radius:6px;flex:0 0 auto;background:var(--surface-2,rgba(127,127,127,.2))}"+
      ".rd-alinfo{display:flex;flex-direction:column;gap:2px;min-width:0}"+
      ".rd-aln{font-weight:700;font-size:13.5px;line-height:1.2;color:var(--ink)}"+
      ".rd-alsub{font-size:12px;color:var(--muted)}"+
      ".rd-alempty{padding:12px 14px;font-size:13px;color:var(--muted)}"+
      ".rd-pedit{display:flex;gap:12px;align-items:flex-start}"+
      ".rd-pbox{width:84px;aspect-ratio:2/3;border-radius:8px;background:var(--surface-2,rgba(127,127,127,.18));flex:0 0 auto;overflow:hidden;border:1px dashed var(--line);display:flex;align-items:center;justify-content:center}"+
      ".rd-pbox img{width:100%;height:100%;object-fit:cover}"+
      ".rd-pph{font-size:11px;color:var(--muted);text-align:center;padding:4px}"+
      ".rd-pctl{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}"+
      ".rd-pbtns{display:flex;flex-wrap:wrap;gap:6px}"+
      ".rd-pfind{background:var(--accent);color:var(--accent-ink);border:none;border-radius:999px;font-family:inherit;font-weight:800;font-size:12.5px;padding:7px 14px;cursor:pointer}"+
      ".rd-premove{background:transparent;border:1px solid var(--line);color:var(--muted);border-radius:999px;font-family:inherit;font-weight:700;font-size:12.5px;padding:7px 14px;cursor:pointer}"+
      ".rd-phelp{font-size:11.5px;color:var(--muted)}"+
      ".rd-pres{display:grid;grid-template-columns:repeat(auto-fill,minmax(82px,1fr));gap:8px;margin-top:10px;grid-column:1/-1}"+
      ".rd-pres button{border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:4px;display:flex;flex-direction:column;gap:3px;text-align:left;font-size:11px;line-height:1.2;color:var(--ink);cursor:pointer;font-family:inherit}"+
      ".rd-pres button img{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:5px}"+
      ".rd-pres button small{color:var(--muted);font-size:10px}"+
      ".rd-pres button:hover{border-color:var(--accent)}"+
      ".rd-albanner{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin-bottom:13px;font-size:12.5px}"+
      ".rd-pstat{color:#fff;font-weight:800;font-size:11px;letter-spacing:.04em;padding:3px 10px;border-radius:999px}"+
      ".rd-binfo{color:var(--muted)}"+
      ".rd-row{display:flex;gap:10px}.rd-row>.rd-field{flex:1}"+
      ".rd-sticky textarea{background:#fff8c8;color:#3a3208;border-color:#e6d98a;font-family:var(--mono,ui-monospace,monospace);line-height:1.5}"+
      ".rd-synsrc{font-weight:600;letter-spacing:0;text-transform:none;color:var(--muted);opacity:.8}"+
      ".rd-syn{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.55;color:var(--ink);max-height:150px;overflow:auto;white-space:pre-wrap;-webkit-overflow-scrolling:touch}"+
      ".rd-mact{display:flex;align-items:center;gap:10px;margin-top:6px}"+
      ".rd-mact .sp{flex:1}"+
      ".rd-del{background:transparent;border:1px solid var(--line);color:#e03131;border-radius:10px;padding:9px 14px;font-family:inherit;font-weight:700;cursor:pointer}"+
      ".rd-favtog{background:transparent;border:1px solid var(--line);color:var(--muted);border-radius:10px;padding:9px 14px;font-family:inherit;font-weight:700;cursor:pointer}"+
      ".rd-favtog.on{background:#ff6b9d;border-color:#ff6b9d;color:#fff}"+
      ".rd-save{background:var(--accent);color:var(--accent-ink);border:none;border-radius:10px;padding:10px 20px;font-family:inherit;font-weight:800;cursor:pointer}"+
      ".rd-link{background:transparent;border:none;color:var(--muted);font-family:inherit;font-size:12.5px;text-decoration:underline;cursor:pointer;padding:4px}"+
      "@media(max-width:560px){.rd-stats{grid-template-columns:repeat(2,1fr)}}";
    document.head.appendChild(s);
  }

  /* ---- render ---- */
  function visible(){
    var list = items.slice();
    if(filterType!=="all") list=list.filter(function(x){return x.type===filterType});
    if(filterColl==="fav") list=list.filter(function(x){return !!x.fav});
    else if(filterColl!=="all") list=list.filter(function(x){return x.status===filterColl});
    if(q){var qq=q.toLowerCase();list=list.filter(function(x){return (x.title||"").toLowerCase().indexOf(qq)>=0 || (x.author||"").toLowerCase().indexOf(qq)>=0});}
    list.sort(function(a,b){
      if(sort==="title")return String(a.title).localeCompare(String(b.title));
      if(sort==="score")return (b.score||0)-(a.score||0)||String(a.title).localeCompare(String(b.title));
      if(sort==="chapters")return (b.chapters||0)-(a.chapters||0);
      return (b.updatedAt||0)-(a.updatedAt||0);
    });
    return list;
  }

  function card(x){
    var pct = (x.total && x.chapters) ? Math.min(100, Math.round(x.chapters/x.total*100)) : (x.status==="completed"?100:0);
    var unit = x.type==="ln" ? "vol" : "ch";
    var chText = x.chapters ? (unit+" "+x.chapters+(x.total?" / "+x.total:"")) : (x.total?("0 / "+x.total):"—");
    return '<button type="button" class="rd-card" data-id="'+esc(x.id)+'">'+
      '<div class="rd-cover" style="background:'+grad(x.title)+'">'+
        (x.cover?'<img src="'+esc(x.cover)+'" alt="" referrerpolicy="no-referrer" onerror="this.remove();var s=this.parentNode.querySelector(\'.rd-ini\');if(s)s.style.display=\'flex\'">':'')+
        '<span class="rd-ini"'+(x.cover?' style="display:none"':'')+'>'+ini(x.title)+'</span>'+
        '<span class="rd-badge">'+esc(TYPE_LABEL[x.type]||x.type)+'</span>'+
        '<span class="rd-fav'+(x.fav?" on":"")+'" data-fav="'+esc(x.id)+'" role="button" tabindex="0" title="'+(x.fav?"Remove from favorites":"Add to favorites")+'" aria-label="Favorite">'+(x.fav?"♥":"♡")+'</span>'+
        (x.score?'<span class="rd-score">★ '+esc(x.score)+'</span>':'')+
        '<span class="rd-pill rd-s-'+esc(x.status)+'">'+esc(STATUS_LABEL[x.status]||x.status)+'</span>'+
      '</div>'+
      '<div class="rd-body">'+
        '<div class="rd-title">'+esc(x.title||"Untitled")+'</div>'+
        '<div class="rd-meta">'+chText+(x.author?' · '+esc(x.author):'')+'</div>'+
        ((x.total||x.status==="completed")?'<div class="rd-prog"><b style="width:'+pct+'%"></b></div>':'')+
        (x.alStatus&&PUB_STATUS[x.alStatus]?'<div class="rd-note"><span class="rd-dot" style="background:'+PUB_STATUS[x.alStatus].c+'"></span>'+esc(PUB_STATUS[x.alStatus].l)+'</div>':'')+
        (x.review?'<div class="rd-note">📝 has a note</div>':'')+
      '</div></button>';
  }

  function render(){
    if(!page)return;
    styleEl();
    var reading = items.filter(function(x){return x.status==="reading"}).length;
    var done = items.filter(function(x){return x.status==="completed"}).length;
    var chaps = items.reduce(function(a,x){return a+(x.type!=="ln"?(x.chapters||0):0)},0);
    var list = visible();

    var trackable = items.filter(function(x){return x.alId}).length;
    var lastSync = +(lsGet("celarchive.readsyncAt")||0);
    var syncLine = trackable ? '<button type="button" class="rd-link" data-sync>↻ Check for updates</button>'+(lastSync?'<span class="rd-synced">last checked '+fmtAgoG(lastSync)+'</span>':'') : '';
    var head =
      '<div class="rd-phead"><div><h2>Reading</h2><div class="sub">manga · manhwa · manhua — your own shelf, separate from Watching</div></div>'+
      '<span class="sp"></span><button type="button" class="rd-add" data-add>+ Add title</button></div>'+
      notesPanel()+
      (syncLine?'<div class="rd-syncbar">'+syncLine+'</div>':'')+
      '<div class="rd-stats">'+
        '<div class="rd-stat"><span class="k">Titles</span><span class="v">'+items.length+'</span></div>'+
        '<div class="rd-stat"><span class="k">Reading</span><span class="v">'+reading+'</span></div>'+
        '<div class="rd-stat"><span class="k">Completed</span><span class="v">'+done+'</span></div>'+
        '<div class="rd-stat"><span class="k">Chapters read</span><span class="v">'+chaps.toLocaleString()+'</span></div>'+
      '</div>';

    /* one horizontal library bar with labelled sections (like the Watching tab) */
    var favN = items.filter(function(x){return !!x.fav}).length;
    var STATUS_DOT={reading:"#2f9e44",caught_up:"#0c8599",completed:"#1c7ed6",on_hold:"#f08c00",dropped:"#e03131",plan:"#6741d9"};
    function railItem(axis,val,label,n,pressed,dot){return '<button type="button" class="rd-railItem" data-rail="'+axis+":"+val+'" aria-pressed="'+pressed+'">'+(dot?'<span class="rd-rdot" style="background:'+dot+'"></span>':"")+'<span class="rd-rlabel">'+esc(label)+'</span>'+(n!=null?'<span class="rd-rn">'+n+'</span>':"")+'</button>';}
    function railSec(label,body){return '<div class="rd-railSec">'+(label?'<div class="rd-railLbl">'+esc(label)+'</div>':"")+body+'</div>';}
    var rail='<div class="rd-rail">'+
      railSec("Library",
        railItem("coll","all","All",items.length,filterColl==="all")+
        railItem("coll","fav","♥ Favorites",favN,filterColl==="fav"))+
      railSec("By status",
        STATUS.map(function(s){return railItem("coll",s[0],s[1],items.filter(function(x){return x.status===s[0]}).length,filterColl===s[0],STATUS_DOT[s[0]])}).join(""))+
      railSec("By type",
        railItem("type","all","All",null,filterType==="all")+
        TYPES.map(function(t){return railItem("type",t[0],t[1],null,filterType===t[0])}).join(""))+
      '</div>';
    var sortSel='<select class="rd-sel" data-sort>'+SORTS.map(function(s){return '<option value="'+s[0]+'"'+(sort===s[0]?" selected":"")+'>'+esc(s[1])+'</option>'}).join("")+'</select>';
    var ctrls=rail+'<div class="rd-ctrls"><input class="rd-search" type="search" placeholder="Search title or author…" data-search value="'+esc(q)+'">'+sortSel+'</div>';

    var body;
    if(!items.length){
      body='<div class="rd-empty"><h3>Your reading shelf is empty</h3><p>Track the manga, manhwa and manhua you\'re reading — chapters, scores and all — kept completely separate from your anime library.</p><p style="margin-top:12px"><button type="button" class="rd-add" data-add>+ Add your first title</button></p></div>';
    } else if(!list.length){
      body='<div class="rd-empty"><h3>Nothing matches</h3><p>Try a different filter or search.</p></div>';
    } else {
      body='<div class="rd-grid">'+list.map(card).join("")+'</div>';
    }

    var footer='<div style="margin-top:22px;display:flex;gap:14px;flex-wrap:wrap;align-items:center"><button type="button" class="rd-link" data-export>Export backup (.json)</button><button type="button" class="rd-link" data-import>Import backup</button></div>';

    page.innerHTML = head + ctrls + body + footer;
  }

  /* ---- add / edit sheet ---- */
  function openSheet(existing){
    styleEl();
    var d = existing || {id:newId(),type:"manga",status:"reading",score:null,chapters:null,total:null,genres:"",author:"",review:"",cover:""};
    var isNew = !existing;
    var scrim=document.createElement("div");scrim.className="rd-scrim";
    function opt(list,val){return list.map(function(e){return '<option value="'+e[0]+'"'+(val===e[0]?" selected":"")+'>'+esc(e[1])+'</option>'}).join("")}
    scrim.innerHTML='<div class="rd-modal" role="dialog" aria-modal="true">'+
      '<div class="rd-mh"><h2>'+(isNew?"Add title":"Edit title")+'</h2><button type="button" class="rd-x" aria-label="Close">×</button></div>'+
      '<div class="rd-field rd-alsearch"><label>Title</label><input id="rd-title" autocomplete="off" value="'+esc(d.title||"")+'" placeholder="Start typing a title…"><div id="rd-alres" class="rd-alres" hidden></div></div>'+
      '<div class="rd-field"><label>Other title</label><input id="rd-otitle" value="'+esc(d.otherTitle||"")+'" placeholder="original / alternate title"></div>'+
      '<div id="rd-albanner" class="rd-albanner" hidden></div>'+
      '<div class="rd-field"><label>Poster</label><div class="rd-pedit"><div class="rd-pbox" id="rd-pbox"></div><div class="rd-pctl"><div class="rd-pbtns"><button type="button" class="rd-pfind" id="rd-pfind">Find poster</button><button type="button" class="rd-premove" id="rd-premove" hidden>Remove</button></div><span class="rd-phelp" id="rd-pmsg"></span></div></div><div class="rd-pres" id="rd-pres" hidden></div></div>'+
      '<div class="rd-row">'+
        '<div class="rd-field"><label>Type</label><select id="rd-type">'+opt(TYPES.map(function(t){return [t[0],t[2]?t[1]+" ("+t[2]+")":t[1]]}),d.type)+'</select></div>'+
        '<div class="rd-field"><label>Status</label><select id="rd-status">'+opt(STATUS,d.status)+'</select></div>'+
      '</div>'+
      '<div class="rd-row">'+
        '<div class="rd-field"><label id="rd-lch">'+(d.type==="ln"?"Volumes read":"Chapters read")+'</label><div class="rd-step"><button type="button" class="rd-stepb" data-step="rd-ch:-1" aria-label="minus">−</button><input id="rd-ch" type="number" min="0" inputmode="numeric" value="'+(d.chapters!=null?d.chapters:"")+'" placeholder="0"><button type="button" class="rd-stepb" data-step="rd-ch:1" aria-label="plus">+</button></div></div>'+
        '<div class="rd-field"><label id="rd-ltot">'+(d.type==="ln"?"Total volumes":"Total chapters")+'</label><div class="rd-step"><button type="button" class="rd-stepb" data-step="rd-total:-1" aria-label="minus">−</button><input id="rd-total" type="number" min="0" inputmode="numeric" value="'+(d.total!=null?d.total:"")+'" placeholder="optional"><button type="button" class="rd-stepb" data-step="rd-total:1" aria-label="plus">+</button></div></div>'+
      '</div>'+
      '<div class="rd-field"><label>Your score</label>'+
        '<div class="rd-scorepick" id="rd-scorepick">'+[1,2,3,4,5,6,7,8,9,10].map(function(n){return '<button type="button" data-s="'+n+'" aria-pressed="'+(Number(d.score)===n)+'">'+n+'</button>'}).join("")+'</div>'+
        '<div class="rd-scorehint" id="rd-scorehint"></div>'+
        '<div class="rd-ecomm" id="rd-ecomm" hidden></div>'+
      '</div>'+
      '<div class="rd-field"><label>Author (optional)</label><input id="rd-author" value="'+esc(d.author||"")+'" placeholder="writer / artist"></div>'+
      '<div class="rd-field"><label>Genres (optional)</label><div class="rd-gpick" id="rd-gpick"></div>'+
        '<div class="rd-gadd"><input id="rd-gcustom" placeholder="Add another genre"><button type="button" class="rd-gaddbtn" id="rd-gaddbtn">Add</button></div></div>'+
      '<div class="rd-field" id="rd-synwrap"'+(d.synopsis?"":" hidden")+'><label>Synopsis</label><div class="rd-syn" id="rd-syn">'+esc(d.synopsis||"")+'</div></div>'+
      '<div class="rd-field rd-sticky"><label>Review / hot take (optional)</label><textarea id="rd-review" placeholder="What did you think?">'+esc(d.review||"")+'</textarea></div>'+
      '<div class="rd-mact"><button type="button" class="rd-favtog'+(d.fav?" on":"")+'" id="rd-favbtn" aria-pressed="'+(!!d.fav)+'">'+(d.fav?"♥ Favorited":"♡ Favorite")+'</button>'+(isNew?'':'<button type="button" class="rd-del">Delete</button>')+'<span class="sp"></span><button type="button" class="rd-save">'+(isNew?"Add":"Save")+'</button></div>'+
    '</div>';
    document.body.appendChild(scrim);
    var titleInput=scrim.querySelector("#rd-title"); if(titleInput) titleInput.focus();
    var typeSel=scrim.querySelector("#rd-type");
    function syncUnit(){var ln=typeSel.value==="ln";scrim.querySelector("#rd-lch").textContent=ln?"Volumes read":"Chapters read";scrim.querySelector("#rd-ltot").textContent=ln?"Total volumes":"Total chapters";}
    typeSel.addEventListener("change",syncUnit);

    /* ---- genre chip picker (same style as the Watching editor) ---- */
    var gsel = genreArr(d.genres);
    var gpick=scrim.querySelector("#rd-gpick");
    function drawG(){
      var all=[]; var seen={};
      GENRES.concat(gsel).forEach(function(g){var k=g.toLowerCase();if(!seen[k]){seen[k]=1;all.push(g)}});
      gpick.innerHTML=all.map(function(g){return '<button type="button" data-g="'+esc(g)+'" aria-pressed="'+(gsel.indexOf(g)>=0)+'">'+esc(g)+'</button>'}).join("");
    }
    drawG();
    gpick.addEventListener("click",function(e){var bt=e.target.closest("[data-g]");if(!bt)return;var g=bt.getAttribute("data-g");var i=gsel.indexOf(g);if(i>=0)gsel.splice(i,1);else gsel.push(g);bt.setAttribute("aria-pressed",gsel.indexOf(g)>=0)});
    function addCustomGenre(){var inp=scrim.querySelector("#rd-gcustom"),v=inp.value.trim();if(!v)return;if(gsel.map(function(x){return x.toLowerCase()}).indexOf(v.toLowerCase())<0)gsel.push(v);inp.value="";drawG()}
    scrim.querySelector("#rd-gaddbtn").addEventListener("click",addCustomGenre);
    scrim.querySelector("#rd-gcustom").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();addCustomGenre()}});

    /* ---- score picker (1–10 buttons, like the Watching editor) + fan-score compare ---- */
    var score=(d.score!=null?Number(d.score):null);
    var scorePick=scrim.querySelector("#rd-scorepick"), scoreHint=scrim.querySelector("#rd-scorehint"), ecomm=scrim.querySelector("#rd-ecomm");
    function drawComm(){
      if(d.alScore==null){ecomm.hidden=true;ecomm.innerHTML="";return;}
      ecomm.hidden=false;
      if(score==null){ecomm.className="rd-ecomm even";ecomm.innerHTML='<span class="cn">'+d.alScore.toFixed(1)+'<small>FANS</small></span><span class="ct">AniList community score. Give it your score to compare.</span>';return;}
      var dd=score-d.alScore, even=Math.abs(dd)<0.25, cls=even?"even":(dd>0?"up":"down");
      var pill=even?"≈ even":(dd>0?"🔼 +"+dd.toFixed(1):"🔽 "+dd.toFixed(1));
      var txt=even?"Right where the crowd landed.":(dd>0?"You rated it <b>above</b> the fans.":"You rated it <b>below</b> the fans.");
      ecomm.className="rd-ecomm "+cls;
      ecomm.innerHTML='<span class="cn">'+d.alScore.toFixed(1)+'<small>FANS</small></span><span class="ct">'+txt+'</span><span class="cp">'+pill+'</span>';
    }
    function drawScore(){
      scorePick.querySelectorAll("button").forEach(function(btn){btn.setAttribute("aria-pressed",String(Number(btn.getAttribute("data-s"))===score))});
      scoreHint.textContent=score?(score+" · "+SCORE_LABEL[score]+" — tap again to clear"):"Not scored yet";
      drawComm();
    }
    drawScore();
    scorePick.addEventListener("click",function(e){var bt=e.target.closest("[data-s]");if(!bt)return;var s=Number(bt.getAttribute("data-s"));score=(score===s?null:s);drawScore();});

    /* ---- synopsis panel (fills from AniList when a title is picked) ---- */
    var synWrap=scrim.querySelector("#rd-synwrap"), synBox=scrim.querySelector("#rd-syn");
    function drawSyn(){if(d.synopsis){synBox.textContent=d.synopsis;synWrap.hidden=false;}else{synBox.textContent="";synWrap.hidden=true;}}

    /* ---- AniList status banner (Ongoing / Ended report) ---- */
    var banner=scrim.querySelector("#rd-albanner");
    function fmtAgo(ts){if(!ts)return "";var s=Math.round((Date.now()-ts)/1000);if(s<60)return "just now";var m=Math.round(s/60);if(m<60)return m+"m ago";var h=Math.round(m/60);if(h<24)return h+"h ago";return Math.round(h/24)+"d ago";}
    function renderBanner(){
      if(!d.alId||!d.alStatus){banner.hidden=true;return;}
      var ps=PUB_STATUS[d.alStatus]||{l:d.alStatus,c:"#868e96"};
      /* prefer the live "currently out" count from MangaDex; fall back to AniList's final count */
      var out=null;
      if(d.curVolumes!=null||d.curChapters!=null){
        out=[d.curVolumes!=null?d.curVolumes+" vol":null, d.curChapters!=null?"ch "+d.curChapters:null].filter(Boolean).join(" · ")+" out so far";
      } else if(d.alChapters!=null){
        out=d.alChapters+(d.type==="ln"?" volumes":" chapters");
      } else { out="count unknown"; }
      banner.hidden=false;
      banner.innerHTML='<span class="rd-pstat" style="background:'+ps.c+'">'+esc(ps.l)+'</span>'+
        '<span class="rd-binfo">'+esc(out)+(d.alSyncAt?' · checked '+fmtAgo(d.alSyncAt):'')+'</span>'+
        '<span class="sp"></span>'+
        (d.siteUrl?'<a class="rd-link" href="'+esc(d.siteUrl)+'" target="_blank" rel="noopener">AniList ↗</a>':'')+
        '<button type="button" class="rd-link" id="rd-refresh">↻ Refresh</button>';
    }
    renderBanner();

    /* ---- poster ---- */
    var poster=d.cover||"";
    var pbox=scrim.querySelector("#rd-pbox"), premove=scrim.querySelector("#rd-premove"), pmsg=scrim.querySelector("#rd-pmsg"), pres=scrim.querySelector("#rd-pres");
    function drawPoster(){
      pbox.innerHTML=poster?'<img src="'+esc(poster)+'" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.innerHTML=\'<span class=\\\'rd-pph\\\'>No poster</span>\'">':'<span class="rd-pph">No poster</span>';
      premove.hidden=!poster;
    }
    drawPoster();
    premove.addEventListener("click",function(){poster="";drawPoster();pmsg.textContent="Poster removed. Save to keep the change.";});

    /* ---- AniList search, folded into the Title field + the Find poster button ---- */
    var alInput=titleInput, alRes=scrim.querySelector("#rd-alres"), alTimer=null, alSeq=0;
    function applyAL(m){
      var ty=typeFromAL(m);
      titleInput.value=alTitleOf(m);
      var other=(m.title&&(m.title.native||m.title.romaji))||""; if(other&&other!==alTitleOf(m))scrim.querySelector("#rd-otitle").value=other;
      typeSel.value=ty; syncUnit();
      var tot=alTotalOf(m); if(tot) scrim.querySelector("#rd-total").value=tot;
      var au=alAuthorOf(m); if(au) scrim.querySelector("#rd-author").value=au;
      if(m.genres&&m.genres.length){gsel=m.genres.slice(0,6);drawG();}
      if(m.coverImage&&m.coverImage.large){poster=m.coverImage.large;drawPoster();}
      d.alId=m.id; d.alStatus=m.status||null; d.alChapters=tot; d.siteUrl=m.siteUrl||""; d.alSyncAt=Date.now();
      d.alScore=(m.averageScore!=null?m.averageScore/10:null); drawScore();
      d.synopsis=stripHtml(m.description||""); drawSyn();
      d.curVolumes=null; d.curChapters=null; d.mdId=null;
      alRes.hidden=true; alRes.innerHTML=""; pres.hidden=true; pres.innerHTML="";
      renderBanner();
      if(ty!=="ln"){
        /* manga / manhwa / manhua → ask MangaDex how many are actually out right now */
        pmsg.textContent="Filled in from AniList. Checking MangaDex for how many are out now…";
        mdCurrent(alTitleOf(m), m.id).then(function(cur){
          if(!cur){pmsg.textContent="Filled in from AniList. MangaDex has no current-release data for this one — set the count yourself.";return;}
          d.mdId=cur.id; d.curVolumes=cur.volumes; d.curChapters=cur.chapters;
          if(cur.chapters!=null){scrim.querySelector("#rd-total").value=cur.chapters;}
          renderBanner();
          var outTxt=[cur.volumes!=null?cur.volumes+" volumes":null, cur.chapters!=null?"chapter "+cur.chapters:null].filter(Boolean).join(" · ");
          pmsg.textContent=outTxt?("Currently out (MangaDex): "+outTxt+". Total set to the latest chapter."):"Filled in from AniList. MangaDex had no release list yet — set the count yourself.";
        }).catch(function(){pmsg.textContent="Filled in from AniList. Couldn't reach MangaDex for the current count — set it yourself.";});
      } else {
        pmsg.textContent="Filled in from AniList. Light novels have no live volume source, so set how many are out with the +/− buttons.";
      }
    }
    function rowHTML(m,i){
      var ps=PUB_STATUS[m.status]||{l:m.status||"",c:"#868e96"};
      var sub=[TYPE_LABEL[typeFromAL(m)],alTotalOf(m)?alTotalOf(m)+(typeFromAL(m)==="ln"?" vol":" ch"):null,ps.l].filter(Boolean).join(" · ");
      return '<button type="button" class="rd-alrow" data-ali="'+i+'">'+
        (m.coverImage&&m.coverImage.large?'<img src="'+esc(m.coverImage.large)+'" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'">':'<span class="rd-alph"></span>')+
        '<span class="rd-alinfo"><span class="rd-aln">'+esc(alTitleOf(m))+'</span><span class="rd-alsub">'+esc(sub)+'</span></span></button>';
    }
    function posterHTML(m,i){
      var sub=[TYPE_LABEL[typeFromAL(m)],(PUB_STATUS[m.status]||{}).l].filter(Boolean).join(" · ");
      return '<button type="button" data-ali="'+i+'">'+
        (m.coverImage&&m.coverImage.large?'<img src="'+esc(m.coverImage.large)+'" alt="" referrerpolicy="no-referrer">':'')+
        '<span class="rd-aln">'+esc(alTitleOf(m))+'</span><small>'+esc(sub)+'</small></button>';
    }
    function showResults(target,list,asPoster){
      if(!list.length){target.hidden=false;target.innerHTML='<div class="rd-alempty">No matches on AniList.</div>';return;}
      target.hidden=false;
      target.innerHTML=list.map(function(m,i){return asPoster?posterHTML(m,i):rowHTML(m,i)}).join("");
      target._list=list;
    }
    function resClick(e){var row=e.target.closest("[data-ali]");if(!row)return;var cont=e.currentTarget;var m=cont._list&&cont._list[+row.getAttribute("data-ali")];if(m)applyAL(m);}
    alRes.addEventListener("click",resClick);
    pres.addEventListener("click",resClick);
    alInput.addEventListener("input",function(){
      var qv=alInput.value.trim();
      clearTimeout(alTimer); pres.hidden=true;
      if(qv.length<2){alRes.hidden=true;alRes.innerHTML="";return;}
      alRes.hidden=false;alRes.innerHTML='<div class="rd-alempty">Searching…</div>';
      var mySeq=++alSeq;
      alTimer=setTimeout(function(){
        alSearch(qv).then(function(list){if(mySeq!==alSeq)return;showResults(alRes,list,false);})
          .catch(function(){if(mySeq!==alSeq)return;alRes.hidden=false;alRes.innerHTML='<div class="rd-alempty">Couldn\'t reach AniList. Check your connection and try again.</div>';});
      },350);
    });
    scrim.querySelector("#rd-pfind").addEventListener("click",function(){
      var qv=(titleInput.value||"").trim();
      if(qv.length<2){pmsg.textContent="Type a title first, then tap Find poster.";return;}
      alRes.hidden=true; pres.hidden=false; pres.innerHTML='<div class="rd-alempty">Searching AniList…</div>';
      var mySeq=++alSeq;
      alSearch(qv).then(function(list){if(mySeq!==alSeq)return;showResults(pres,list,true);pmsg.textContent="Tap a cover to use it — it autofills the rest too.";})
        .catch(function(){if(mySeq!==alSeq)return;pres.hidden=false;pres.innerHTML='<div class="rd-alempty">Couldn\'t reach AniList. Check your connection and try again.</div>';});
    });
    function close(){scrim.remove();document.removeEventListener("keydown",onKey)}
    function onKey(e){if(e.key==="Escape")close()}
    document.addEventListener("keydown",onKey);
    function numOrNull(v){v=String(v).trim();if(v==="")return null;var n=parseInt(v,10);return isNaN(n)?null:Math.max(0,n)}
    function doSave(){
      var t=scrim.querySelector("#rd-title").value.trim();
      if(!t){scrim.querySelector("#rd-title").focus();return}
      d.title=t;
      d.otherTitle=scrim.querySelector("#rd-otitle").value.trim();
      d.type=scrim.querySelector("#rd-type").value;
      d.status=scrim.querySelector("#rd-status").value;
      d.chapters=numOrNull(scrim.querySelector("#rd-ch").value);
      d.total=numOrNull(scrim.querySelector("#rd-total").value);
      d.score=score;
      d.author=scrim.querySelector("#rd-author").value.trim();
      d.genres=gsel.slice();
      d.cover=poster;
      d.review=scrim.querySelector("#rd-review").value.trim();
      d.fav=scrim.querySelector("#rd-favbtn").getAttribute("aria-pressed")==="true";
      d.updatedAt=Date.now();
      if(isNew){d.createdAt=Date.now();items.push(d)}
      save();close();render();
    }
    scrim.addEventListener("click",function(e){
      if(e.target===scrim||e.target.closest(".rd-x")){close();return}
      var sb=e.target.closest("[data-step]");
      if(sb){var pr=sb.getAttribute("data-step").split(":"),inp=scrim.querySelector("#"+pr[0]),cur=parseInt(inp.value,10);if(isNaN(cur))cur=0;inp.value=Math.max(0,cur+parseInt(pr[1],10));return;}
      var fb=e.target.closest(".rd-favtog");
      if(fb){var on=fb.getAttribute("aria-pressed")!=="true";fb.setAttribute("aria-pressed",on);fb.classList.toggle("on",on);fb.textContent=on?"♥ Favorited":"♡ Favorite";return}
      if(e.target.closest("#rd-refresh")){
        var rb=e.target.closest("#rd-refresh"); if(!d.alId)return;
        rb.textContent="↻ …";
        var jobs=[alByIds([d.alId]).then(function(res){var m=res&&res[0];if(m){d.alStatus=m.status||d.alStatus;var tot=alTotalOf(m);if(tot!=null)d.alChapters=tot;}}).catch(function(){})];
        if(d.type!=="ln"){jobs.push(mdCurrent(scrim.querySelector("#rd-title").value.trim(),d.alId).then(function(cur){if(cur){d.mdId=cur.id;d.curVolumes=cur.volumes;d.curChapters=cur.chapters;if(cur.chapters!=null)scrim.querySelector("#rd-total").value=cur.chapters;}}).catch(function(){}));}
        Promise.all(jobs).then(function(){d.alSyncAt=Date.now();renderBanner();rb.textContent="↻ Refresh";});
        return;
      }
      if(e.target.closest("a.rd-link"))return; /* let AniList link open */
      if(e.target.closest(".rd-save")){doSave();return}
      if(e.target.closest(".rd-del")){
        if(confirm("Delete \""+(d.title||"this title")+"\" from your reading shelf?")){
          items=items.filter(function(x){return x.id!==d.id});save();close();render();
        }
      }
    });
  }

  /* ---- export / import ---- */
  function doExport(){
    try{
      var blob=new Blob([JSON.stringify(items,null,2)],{type:"application/json"});
      var a=document.createElement("a");a.href=URL.createObjectURL(blob);
      a.download="cel-archive-reading-"+new Date().toISOString().slice(0,10)+".json";
      document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},100);
    }catch(e){alert("Couldn't export.")}
  }
  function doImport(){
    var inp=document.createElement("input");inp.type="file";inp.accept="application/json,.json";
    inp.onchange=function(){
      var f=inp.files&&inp.files[0];if(!f)return;
      var r=new FileReader();
      r.onload=function(){
        try{
          var arr=JSON.parse(r.result);
          if(!Array.isArray(arr))throw 0;
          var byId={};items.forEach(function(x){byId[x.id]=x});
          arr.forEach(function(x){if(x&&x.id&&x.title)byId[x.id]=x});
          items=Object.keys(byId).map(function(k){return byId[k]});
          save();render();
        }catch(e){alert("That file isn't a Reading backup (.json).")}
      };
      r.readAsText(f);
    };
    inp.click();
  }

  /* ---- events (delegated, bound once to the page) ---- */
  function bind(){
    page.addEventListener("click",function(e){
      if(e.target.closest("[data-add]")){openSheet(null);return}
      if(e.target.closest("[data-export]")){doExport();return}
      if(e.target.closest("[data-import]")){doImport();return}
      if(e.target.closest("[data-sync]")){var sb=e.target.closest("[data-sync]");sb.textContent="↻ Checking…";syncAL(true).then(function(c){if(c===false||c===undefined){sb.textContent="↻ Check for updates";}});return}
      if(e.target.closest("[data-notes-read]")){var ns=loadNotes();ns.forEach(function(n){n.read=true});saveNotes(ns);render();return}
      if(e.target.closest("[data-notes-clear]")){saveNotes([]);render();return}
      var nr=e.target.closest("[data-noteopen]");
      if(nr){var nit=find(nr.getAttribute("data-noteopen"));if(nit)openSheet(nit);return}
      var favEl=e.target.closest("[data-fav]");
      if(favEl){var fit=find(favEl.getAttribute("data-fav"));if(fit){fit.fav=!fit.fav;fit.updatedAt=Date.now();save();render();}return}
      var railBtn=e.target.closest("[data-rail]");
      if(railBtn){var pr=railBtn.getAttribute("data-rail").split(":");if(pr[0]==="coll")filterColl=pr[1];else filterType=pr[1];render();return}
      var cardEl=e.target.closest(".rd-card");
      if(cardEl){var it=find(cardEl.getAttribute("data-id"));if(it)openSheet(it);return}
    });
    page.addEventListener("keydown",function(e){
      if((e.key==="Enter"||e.key===" ")&&e.target.closest("[data-fav]")){e.preventDefault();var fit=find(e.target.closest("[data-fav]").getAttribute("data-fav"));if(fit){fit.fav=!fit.fav;fit.updatedAt=Date.now();save();render();}}
    });
    page.addEventListener("input",function(e){
      if(e.target.closest("[data-search]")){q=e.target.value;renderGridOnly();}
    });
    page.addEventListener("change",function(e){
      if(e.target.closest("[data-sort]")){sort=e.target.value;lsSet("celarchive.readsort",sort);render();return}
    });
  }
  /* re-render only the grid so the search box keeps focus while typing */
  function renderGridOnly(){
    var grid=page.querySelector(".rd-grid, .rd-empty");
    if(!grid)return render();
    var list=visible();
    var html = !items.length
      ? '<div class="rd-empty"><h3>Your reading shelf is empty</h3><p>Add the manga, manhwa and manhua you\'re reading.</p></div>'
      : (!list.length ? '<div class="rd-empty"><h3>Nothing matches</h3><p>Try a different filter or search.</p></div>'
      : '<div class="rd-grid">'+list.map(card).join("")+'</div>');
    grid.outerHTML = html;
  }

  function build(){ styleEl(); bind(); render(); try{syncAL(false)}catch(e){} }

  function mount(tries){
    tries=tries||0;
    var nav=window.CelArchiveNav;
    if(nav&&nav.pages&&nav.pages.reading){page=nav.pages.reading;build();return}
    if(tries<40)return void setTimeout(function(){mount(tries+1)},100);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){mount(0)});else mount(0);
})();
