/* ============================================================================
   Cel Archive — Characters   (celarchive-characters.js)
   Best girls / best boys ranking, portraits auto-pulled from AniList, archetype
   tagging, and your computed "anime taste type". Mounts into the Characters tab
   created by celarchive-nav.js.
   Add with:  <script src="celarchive-characters.js" defer><\/script>  (after nav)
   Character data lives in its own localStorage key and has Export / Import so it
   can be backed up like your library.
   ========================================================================== */
(function () {
  "use strict";
  var LS = "celarchive.characters.v1";
  var cats = [["girl","Best Girls"],["boy","Best Boys"],["other","Other"]];
  var filter = "all";
  var charQ = "";
  function matchQ(c){if(!charQ)return true;var q=charQ.toLowerCase();return (c.name||"").toLowerCase().indexOf(q)>=0 || (c.from||"").toLowerCase().indexOf(q)>=0;}
  var page = null, pending = null;

  function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function newId(){return "c"+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}

  var chars = load();
  function load(){try{var a=JSON.parse(lsGet(LS)||"[]");return Array.isArray(a)?a:[]}catch(e){return []}}
  function save(){lsSet(LS, JSON.stringify(chars))}

  /* ---- archetypes ---- */
  var DERE = {
    kuudere:{t:"Kuudere Enjoyer",d:"Cold, stone-faced, dead inside — until that one person shows up. You fall for the ones who'd sooner combust than admit they care, then care harder than anybody.",traits:["Deadpan","Secret softie","One-person loyal"]},
    tsundere:{t:"Tsundere Devotee",d:"\"It's not like I like you or anything!\" (They absolutely do.) You're here for the push-pull and the eventual blush.",traits:["Prickly outside","Soft inside","Easily flustered"]},
    yandere:{t:"Yandere Magnet",d:"Love turned all the way up, consequences optional. You like devotion so intense it's a little terrifying.",traits:["Obsessive","Devoted","Unhinged (lovingly)"]},
    dandere:{t:"Dandere Softie",d:"Quiet, shy, barely says a word — until they trust you, then they bloom. You fall for the slow reveal.",traits:["Shy","Gentle","Blooms with trust"]},
    deredere:{t:"Deredere Sweetheart",d:"Pure sunshine, openly affectionate, loves out loud. You go for the warm ones who wear their heart on their sleeve.",traits:["Warm","Openly loving","Sunshine"]},
    himedere:{t:"Himedere Loyalist",d:"Treat them like royalty and they're yours. You like a little pride and a lot of presence.",traits:["Regal","Proud","Commanding"]},
    sadodere:{t:"Sadodere Thrill-seeker",d:"Teasing, sharp-tongued, keeps you on your toes. You like a little danger with your affection.",traits:["Teasing","Sharp","Playfully mean"]}
  };
  var DERE_LIST = [["","— archetype (optional)"],["kuudere","Kuudere — cold, hidden soft"],["tsundere","Tsundere — prickly then sweet"],["yandere","Yandere — obsessive love"],["dandere","Dandere — shy, quiet"],["deredere","Deredere — openly loving"],["himedere","Himedere — wants to be adored"],["sadodere","Sadodere — teasing, mean"]];
  var DERE_LABEL = {}; DERE_LIST.forEach(function(e){if(e[0])DERE_LABEL[e[0]]=e[1].split(" — ")[0]});

  /* ---- tiers (S–F) ---- */
  var TIERS = [["S","#FF7B7B"],["A+","#FF9470"],["A","#FFB366"],["B","#FFE066"],["C","#8CE99A"],["D","#74C0FC"],["F","#B197FC"]];
  var TIER_ORDER = TIERS.map(function(t){return t[0]});
  var TIER_COLOR = {}; TIERS.forEach(function(t){TIER_COLOR[t[0]]=t[1]});
  var TIER_SET = {}; TIERS.forEach(function(t){TIER_SET[t[0]]=1});
  var viewMode = (function(){try{return localStorage.getItem("celarchive.charview")==="tier"?"tier":"ranked"}catch(e){return "ranked"}})();
  function setView(v){viewMode=(v==="tier"?"tier":"ranked");try{localStorage.setItem("celarchive.charview",viewMode)}catch(e){}}
  function setTier(id,t){for(var i=0;i<chars.length;i++)if(chars[i].id===id){chars[i].tier=TIER_SET[t]?t:"";break}save();render()}
  function tierSel(c){
    return '<select class="cach-tsel" data-tier-for="'+c.id+'" aria-label="Tier for '+esc(c.name)+'">'+
      '<option value=""'+(c.tier?"":" selected")+'>Tier —</option>'+
      TIER_ORDER.map(function(k){return '<option value="'+k+'"'+(c.tier===k?" selected":"")+'>'+k+'</option>'}).join("")+
      '</select>';
  }

  function tasteType(roster){
    roster = roster || chars;
    var w={}, total=0, n=roster.length;
    roster.forEach(function(c,i){ if(!c.arche)return; var weight=Math.max(1,n-i); w[c.arche]=(w[c.arche]||0)+weight; total+=weight; });
    if(!total) return null;
    var arr=Object.keys(w).map(function(k){return [k,w[k]]}).sort(function(a,b){return b[1]-a[1]});
    return {top:arr[0][0], info:DERE[arr[0][0]], breakdown:arr.map(function(e){return [e[0],Math.round(e[1]/total*100)]})};
  }
  function tasteBlock(cat,label){
    var roster=chars.filter(function(c){return c.cat===cat});
    var tt=tasteType(roster);
    if(!tt) return "";
    return '<div class="cach-taste"><div class="cach-el">'+esc(label)+' — taste type</div>'+
      '<div class="cach-tt">'+esc(tt.info.t)+'</div><p>'+esc(tt.info.d)+'</p>'+
      '<div class="cach-bars">'+tt.breakdown.map(function(e){
        return '<button type="button" class="cach-bar" data-dere="'+e[0]+'" data-dcat="'+cat+'" title="See who\'s '+esc(DERE_LABEL[e[0]]||e[0])+'">'+
          '<span class="n">'+esc(DERE_LABEL[e[0]]||e[0])+'</span><span class="t"><b style="width:'+e[1]+'%"></b></span><span class="p">'+e[1]+'%</span></button>';
      }).join("")+'</div>'+
      '<div class="cach-tags">'+tt.info.traits.map(function(x){return '<span class="cach-tag">'+esc(x)+'</span>'}).join("")+'</div></div>';
  }
  var DERE_DESC={}; DERE_LIST.forEach(function(e){if(e[0])DERE_DESC[e[0]]=(e[1].split(" — ")[1]||"")});
  function openDerePopup(cat,dere){
    var label=({girl:"Best Girls",boy:"Best Boys",other:"Other"})[cat]||"Characters";
    var who=chars.filter(function(c){return c.cat===cat && c.arche===dere});
    var scrim=document.createElement("div");scrim.className="cach-scrim";scrim.id="cach-dere-pop";
    function ini(n){return esc((n||"?").split(" ").map(function(w){return w[0]}).join("").slice(0,2))}
    var rows=who.length ? who.map(function(c){
      return '<div class="cach-drow" data-cid="'+esc(c.id)+'">'+
        '<div class="cach-dpic">'+(c.img?'<img src="'+esc(c.img)+'" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span>'+ini(c.name)+'</span>\'">':'<span>'+ini(c.name)+'</span>')+'</div>'+
        '<div class="cach-dinfo"><div class="cach-dn">'+esc(c.name)+'</div><div class="cach-df">from '+esc(c.from||"—")+(c.tier?' · tier '+esc(c.tier):'')+'</div></div></div>';
    }).join("") : '<div class="cach-empty">No '+esc(label)+' tagged '+esc(DERE_LABEL[dere]||dere)+' yet.</div>';
    scrim.innerHTML='<div class="cach-modal" role="dialog" aria-modal="true">'+
      '<div class="cach-mh"><h2>'+esc(DERE_LABEL[dere]||dere)+' · '+esc(label)+'</h2><button type="button" class="cach-x" aria-label="Close">×</button></div>'+
      '<div class="cach-msg">'+esc(DERE_DESC[dere]||"")+' — '+who.length+' character'+(who.length===1?"":"s")+'</div>'+
      '<div class="cach-dlist">'+rows+'</div></div>';
    document.body.appendChild(scrim);
    function close(){scrim.remove()}
    scrim.addEventListener("click",function(e){
      if(e.target===scrim||e.target.closest(".cach-x")){close();return}
      var row=e.target.closest(".cach-drow");
      if(row){var cid=row.getAttribute("data-cid"),cc=null;for(var i=0;i<chars.length;i++)if(chars[i].id===cid){cc=chars[i];break}if(cc){close();openModal(cc);}}
    });
    document.addEventListener("keydown",function esc2(e){if(e.key==="Escape"){close();document.removeEventListener("keydown",esc2)}});
  }

  function grad(seed){var s=String(seed||""),h=0,i;for(i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;var a=200+(h%150),b=a+34;return "linear-gradient(150deg,hsl("+a+" 40% 34%),hsl("+b+" 50% 46%))"}

  /* ---- AniList character search ---- */
  function alChar(q){
    var query="query($q:String){Page(perPage:12){characters(search:$q){id gender name{full native} image{large} media(perPage:1,sort:POPULARITY_DESC){nodes{title{english romaji}}}}}}";
    return fetch("https://graphql.anilist.co",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:query,variables:{q:q}})})
      .then(function(r){if(!r.ok)throw new Error("anilist "+r.status);return r.json()})
      .then(function(j){return (j.data&&j.data.Page&&j.data.Page.characters)||[]});
  }
  function alAnimeChars(q){
    var query="query($q:String){Media(search:$q,type:ANIME){title{english romaji}characters(sort:[ROLE,RELEVANCE],perPage:25){nodes{id gender name{full native} image{large}}}}}";
    return fetch("https://graphql.anilist.co",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:query,variables:{q:q}})})
      .then(function(r){if(!r.ok)throw new Error("anilist "+r.status);return r.json()})
      .then(function(j){
        var M=j.data&&j.data.Media; if(!M)return [];
        var t=(M.title&&(M.title.english||M.title.romaji))||"";
        return ((M.characters&&M.characters.nodes)||[]).map(function(n){n.media={nodes:[{title:{english:t,romaji:t}}]};return n;});
      });
  }
  function fromTitle(m){var n=m&&m.media&&m.media.nodes&&m.media.nodes[0];return n?(n.title.english||n.title.romaji||""):""}
  function catFromGender(g){return g==="Female"?"girl":g==="Male"?"boy":"other"}

  /* ---- styles ---- */
  function styleEl(){
    if(document.getElementById("cach-style"))return;
    var s=document.createElement("style");s.id="cach-style";
    s.textContent=
      ".cach-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}"+
      ".cach-top .sp{flex:1}"+
      ".cach-sub{display:flex;gap:7px;flex-wrap:wrap;margin:6px 0 16px}"+
      ".cach-stab{background:var(--surface);border:1px solid var(--line);color:var(--muted);font-family:inherit;font-weight:700;font-size:12.5px;border-radius:999px;padding:6px 14px;cursor:pointer}"+
      ".cach-stab[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}"+
      ".cach-taste{background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 16%,var(--surface)),color-mix(in srgb,var(--accent2) 16%,var(--surface)));border:1px solid var(--line);border-radius:18px;padding:20px 22px;margin-bottom:22px}"+
      ".cach-el{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}"+
      ".cach-tt{font-family:var(--display,inherit);font-size:clamp(22px,4vw,30px);margin:6px 0 10px;line-height:1.05;color:var(--ink)}"+
      ".cach-taste p{margin:0 0 12px;max-width:62ch;font-size:14px;color:var(--ink)}"+
      ".cach-bars{display:flex;flex-direction:column;gap:7px;margin:2px 0 14px;max-width:440px}"+
      ".cach-bar{display:grid;grid-template-columns:96px 1fr 40px;align-items:center;gap:10px;font-size:12.5px;width:100%;background:transparent;border:1px solid transparent;border-radius:9px;padding:4px 6px;margin:0 -6px;font-family:inherit;text-align:left;cursor:pointer;color:inherit}"+
      ".cach-bar:hover{background:color-mix(in srgb,var(--accent) 10%,transparent)}"+
      ".cach-bar.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent)}"+
      ".cach-bar .n{font-weight:700;color:var(--ink)}"+
      ".cach-bar .t{height:8px;border-radius:999px;background:var(--surface-2);overflow:hidden}"+
      ".cach-bar .t b{display:block;height:100%;background:var(--accent)}"+
      ".cach-dlist{display:flex;flex-direction:column;gap:7px;max-height:60vh;overflow:auto;margin-top:6px}"+
      ".cach-drow{display:flex;align-items:center;gap:12px;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:8px 11px;cursor:pointer}"+
      ".cach-drow:hover{border-color:var(--accent)}"+
      ".cach-dpic{flex:0 0 auto;width:42px;height:54px;border-radius:8px;overflow:hidden;background:var(--bg);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--muted)}"+
      ".cach-dpic img{width:100%;height:100%;object-fit:cover}"+
      ".cach-dn{font-weight:800;font-size:14px;color:var(--ink)}"+
      ".cach-df{font-size:11.5px;color:var(--muted);margin-top:2px}"+
      ".cach-bar .p{font-family:var(--mono,monospace);color:var(--muted);text-align:right}"+
      ".cach-tags{display:flex;gap:7px;flex-wrap:wrap}"+
      ".cach-tag{background:var(--surface);border:1px solid var(--line);color:var(--ink);font-size:11.5px;font-weight:700;border-radius:999px;padding:4px 11px}"+
      ".cach-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px}"+
      "@media (max-width:560px){.cach-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}}"+
      ".cach-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}"+
      ".cach-port{position:relative;aspect-ratio:3/4;background:var(--surface-2);overflow:hidden;display:flex;align-items:center;justify-content:center}"+
      ".cach-port img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}"+
      ".cach-port .ini{font-family:var(--display,inherit);font-size:30px;color:rgba(255,255,255,.85)}"+
      ".cach-rank{position:absolute;top:8px;left:8px;width:26px;height:26px;border-radius:50%;background:var(--accent);color:var(--accent-ink);font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}"+
      ".cach-rank.gold{background:#FFC53D;color:#3a2a00}"+
      ".cach-ar{position:absolute;top:8px;right:8px;background:rgba(10,6,20,.6);color:#fff;font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;padding:2px 7px;border-radius:999px}"+
      ".cach-info{padding:10px 12px 11px;display:flex;flex-direction:column;gap:3px}"+
      ".cach-nm{font-weight:700;font-size:14px;color:var(--ink)}"+
      ".cach-fr{font-size:11.5px;color:var(--muted)}.cach-fr b{color:var(--accent);font-weight:700}"+
      ".cach-ctrl{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center}"+
      ".cach-ctrl button{flex:0 0 auto;background:var(--surface-2);border:1px solid var(--line);color:var(--ink);border-radius:8px;font-size:12px;font-weight:700;padding:3px 8px;cursor:pointer;white-space:nowrap}"+
      ".cach-ctrl .del{color:var(--st-dropped);margin-left:auto}"+
      ".cach-hint{font-size:11px;color:var(--muted);font-weight:700}"+
      ".cach-rankrow{display:flex;align-items:center;gap:10px}"+
      ".cach-rankrow .cach-inp{max-width:110px;text-align:center;font-size:17px;font-weight:800}"+
      ".cach-rankhint{font-size:12px;color:var(--muted);font-weight:700}"+
      ".cach-card{cursor:pointer}"+
      ".cach-pick{display:flex;align-items:center;gap:10px;background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:4px 0 2px}"+
      ".cach-pick img{width:40px;height:52px;object-fit:cover;border-radius:7px;background:var(--surface);flex:0 0 auto}"+
      ".cach-pick .pn{font-weight:800;font-size:13px;color:var(--ink)}.cach-pick .pf{font-size:11px;color:var(--muted)}"+
      ".cach-empty{border:1px dashed var(--line);border-radius:16px;padding:44px 20px;text-align:center;color:var(--muted)}"+
      /* modal */
      ".cach-scrim{position:fixed;inset:0;z-index:4000;background:rgba(5,3,12,.55);display:flex;align-items:flex-start;justify-content:center;padding:24px 16px;overflow:auto}"+
      ".cach-modal{background:var(--surface);border:1px solid var(--line);border-radius:16px;max-width:560px;width:100%;margin:auto;padding:18px;box-shadow:0 30px 70px rgba(0,0,0,.5)}"+
      ".cach-mh{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}"+
      ".cach-mh h2{margin:0;font-size:17px;font-weight:800;color:var(--ink)}"+
      ".cach-x{background:var(--surface-2);border:1px solid var(--line);color:var(--ink);border-radius:9px;width:32px;height:32px;font-size:16px;cursor:pointer}"+
      ".cach-field{margin-bottom:12px}"+
      ".cach-field label{display:block;font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}"+
      ".cach-inp,.cach-sel{width:100%;box-sizing:border-box;background:var(--bg);border:2px solid var(--line);color:var(--ink);border-radius:11px;padding:10px 12px;font-family:inherit;font-size:14px}"+
      ".cach-srow{display:flex;gap:8px}"+
      ".cach-btn{background:var(--accent);color:var(--accent-ink);border:none;border-radius:11px;padding:10px 16px;font-weight:800;font-size:13.5px;font-family:inherit;cursor:pointer}"+
      ".cach-ghost{background:transparent;color:var(--ink);border:2px solid var(--line);border-radius:11px;padding:9px 14px;font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}"+
      ".cach-res{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;max-height:260px;overflow:auto;margin-top:4px}"+
      ".cach-res button{background:var(--surface-2);border:2px solid var(--line);border-radius:10px;overflow:hidden;padding:0;cursor:pointer;text-align:left}"+
      ".cach-res button[aria-pressed=true]{border-color:var(--accent)}"+
      ".cach-res .ri{width:100%;aspect-ratio:3/4;object-fit:cover;display:block;background:var(--surface)}"+
      ".cach-res .rn{display:block;font-size:10.5px;font-weight:700;color:var(--ink);padding:5px 6px 2px;line-height:1.1}"+
      ".cach-res .rf{display:block;font-size:9.5px;color:var(--muted);padding:0 6px 6px}"+
      ".cach-catpick{display:flex;gap:7px;flex-wrap:wrap}"+
      ".cach-catpick button{background:var(--surface-2);border:2px solid var(--line);color:var(--muted);border-radius:999px;padding:6px 14px;font-weight:700;font-size:12.5px;font-family:inherit;cursor:pointer}"+
      ".cach-catpick button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}"+
      ".cach-legend{list-style:none;margin:10px 0 0;padding:10px 12px;background:var(--surface-2);border:1px solid var(--line);border-radius:10px;display:grid;gap:4px}"+
      ".cach-legend li{font-size:11.5px;color:var(--muted);line-height:1.3}"+
      ".cach-legend b{color:var(--ink);font-weight:800}"+
      ".cach-msg{font-size:12.5px;color:var(--muted);min-height:16px;margin-top:4px}"+
      ".cach-foot{display:flex;justify-content:flex-end;gap:10px;margin-top:6px}"+
      /* view toggle */
      ".cach-search{width:100%;box-sizing:border-box;background:var(--bg);border:2px solid var(--line);color:var(--ink);border-radius:11px;padding:10px 14px;font-family:inherit;font-size:14px;margin:4px 0 2px}"+
      ".cach-search:focus{outline:none;border-color:var(--accent)}"+
      ".cach-vtog{display:inline-flex;gap:4px;background:var(--surface-2);border:1px solid var(--line);border-radius:999px;padding:3px;margin:2px 0 14px}"+
      ".cach-vtog button{background:transparent;border:none;color:var(--muted);font-family:inherit;font-weight:700;font-size:12.5px;padding:6px 15px;border-radius:999px;cursor:pointer}"+
      ".cach-vtog button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}"+
      /* tier select on cards */
      ".cach-tsel{background:var(--surface-2);border:1px solid var(--line);color:var(--ink);border-radius:8px;font-family:inherit;font-size:12px;font-weight:700;padding:3px 6px;cursor:pointer}"+
      /* tier board */
      ".cach-tier{display:flex;align-items:stretch;gap:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-bottom:8px;background:var(--surface)}"+
      ".cach-tlabel{flex:0 0 58px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22px;color:#1a1020}"+
      ".cach-trow{flex:1 1 auto;display:flex;flex-wrap:wrap;gap:8px;padding:10px;min-height:76px;align-content:flex-start}"+
      ".cach-tempty{color:var(--muted);font-size:12px;align-self:center;font-weight:600}"+
      ".cach-chip{width:60px;text-align:center}"+
      ".cach-chip .cp{width:60px;height:60px;border-radius:12px;object-fit:cover;background:var(--surface-2);display:block;border:1px solid var(--line)}"+
      ".cach-chip .cpph{width:60px;height:60px;border-radius:12px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--muted);border:1px solid var(--line)}"+
      ".cach-chip .cn{display:block;font-size:10px;color:var(--ink);font-weight:700;margin-top:3px;line-height:1.1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
      ".cach-chip .cach-tsel{margin-top:3px;width:100%;padding:2px 4px;font-size:10.5px}"+
      "@media (max-width:560px){.cach-tlabel{flex-basis:42px;font-size:18px}.cach-chip,.cach-chip .cp,.cach-chip .cpph{width:52px}.cach-chip .cp,.cach-chip .cpph{height:52px}}";
    document.head.appendChild(s);
  }

  /* ---- render ---- */
  function render(){
    if(!page)return;
    var body=page.querySelector("#cach-body");
    if(!body)return;
    var html="";
    /* taste chart only on a specific group (Best Girls / Best Boys / Other) — hidden on All */
    if(filter!=="all"){
      var tlabel=({girl:"Best Girls",boy:"Best Boys",other:"Other"})[filter];
      var block=tasteBlock(filter,tlabel);
      if(block) html+=block;
      else if(chars.filter(function(c){return c.cat===filter}).length){
        html+='<div class="cach-taste"><div class="cach-el">'+esc(tlabel)+' — taste type</div><p style="margin:8px 0 0">Tag your '+esc(tlabel)+' with an archetype (kuudere, tsundere, yandere…) to unlock this taste type.</p></div>';
      }
    }
    /* view toggle (ranking vs tier list) */
    if(chars.length){
      html+='<div class="cach-vtog" id="cach-vtog">'+
        '<button type="button" data-view2="ranked" aria-pressed="'+(viewMode==="ranked")+'">Ranking</button>'+
        '<button type="button" data-view2="tier" aria-pressed="'+(viewMode==="tier")+'">Tier list</button></div>';
    }

    if(viewMode==="tier" && chars.length){
      var tcats = filter==="all" ? ["girl","boy","other"] : [filter];
      var anyT=false;
      tcats.forEach(function(cat){
        var sub=chars.filter(function(c){return c.cat===cat && matchQ(c)});
        if(!sub.length)return; anyT=true;
        html+='<div class="cach-el" style="margin:18px 0 10px">'+({girl:"Best Girls",boy:"Best Boys",other:"Other"})[cat]+'</div>';
        html+=tierBoardHTML(sub);
      });
      if(!anyT)html+='<div class="cach-empty">'+(charQ?'No characters match “'+esc(charQ)+'”.':'No characters in this group yet.')+'</div>';
      body.innerHTML=html;
      return;
    }

    var list = filter==="all" ? ["girl","boy","other"] : [filter];
    var any=false;
    list.forEach(function(cat){
      var full=chars.filter(function(c){return c.cat===cat});
      var sub=full.map(function(c,idx){return {c:c,idx:idx}}).filter(function(o){return matchQ(o.c)});
      if(!sub.length)return; any=true;
      var label=({girl:"Best Girls",boy:"Best Boys",other:"Other"})[cat];
      if(filter==="all")html+='<div class="cach-el" style="margin:18px 0 10px">'+label+'</div>';
      html+='<div class="cach-grid">'+sub.map(function(o){
        var c=o.c,i=o.idx;
        return '<article class="cach-card" data-cid="'+esc(c.id)+'" title="Click to edit">'+
          '<div class="cach-port">'+(c.img?'<img src="'+esc(c.img)+'" alt="" referrerpolicy="no-referrer" onerror="this.remove()">':'')+'<span class="ini">'+esc((c.name||"?").split(" ").map(function(w){return w[0]}).join("").slice(0,2))+'</span>'+
          '<span class="cach-rank'+(i===0?" gold":"")+'">'+(i+1)+'</span>'+
          (c.tier?'<span class="cach-ar" style="top:auto;bottom:8px;left:8px;right:auto;background:'+TIER_COLOR[c.tier]+';color:#1a1020">'+c.tier+'</span>':'')+
          (c.arche?'<span class="cach-ar">'+esc(DERE_LABEL[c.arche]||"")+'</span>':'')+'</div>'+
          '<div class="cach-info"><div class="cach-nm">'+esc(c.name)+'</div><div class="cach-fr">from <b>'+esc(c.from||"—")+'</b></div>'+
          '<div class="cach-ctrl"><span class="cach-hint">Tap to set rank</span><button class="del" data-act="del" data-id="'+c.id+'" aria-label="Remove">Remove</button></div>'+
          '</div></article>';
      }).join("")+'</div>';
    });
    if(!any)html+='<div class="cach-empty">'+(charQ?'No characters match “'+esc(charQ)+'”.':'No characters yet. Tap <b>+ Add character</b> to search AniList and start your ranking.')+'</div>';
    body.innerHTML=html;
  }

  /* classic S–F tier board; an "Unranked" tray collects characters with no tier */
  function tierBoardHTML(roster){
    roster = roster || chars;
    function chip(c){
      return '<div class="cach-chip" data-cid="'+esc(c.id)+'" title="Click to edit">'+
        (c.img?'<img class="cp" src="'+esc(c.img)+'" alt="" referrerpolicy="no-referrer" onerror="this.outerHTML=\'<span class=&quot;cpph&quot;>'+esc((c.name||"?").slice(0,2))+'</span>\'">':'<span class="cpph">'+esc((c.name||"?").split(" ").map(function(w){return w[0]}).join("").slice(0,2))+'</span>')+
        '<span class="cn" title="'+esc(c.name)+'">'+esc(c.name)+'</span>'+tierSel(c)+'</div>';
    }
    var h="";
    TIER_ORDER.forEach(function(k){
      var sub=roster.filter(function(c){return c.tier===k});
      h+='<div class="cach-tier"><div class="cach-tlabel" style="background:'+TIER_COLOR[k]+'">'+k+'</div>'+
         '<div class="cach-trow">'+(sub.length?sub.map(chip).join(""):'<span class="cach-tempty">Set a character to '+k+' with its tier menu</span>')+'</div></div>';
    });
    var un=roster.filter(function(c){return !c.tier});
    if(un.length) h+='<div class="cach-tier"><div class="cach-tlabel" style="background:var(--surface-2);color:var(--muted)">?</div><div class="cach-trow">'+un.map(chip).join("")+'</div></div>';
    return h;
  }

  function reorderToRank(id,cat,pos){
    var sub=chars.filter(function(c){return c.cat===cat});
    var from=-1,i;for(i=0;i<sub.length;i++)if(sub[i].id===id){from=i;break}
    if(from<0||isNaN(pos))return;
    pos=Math.max(1,Math.min(sub.length,pos))-1;
    if(pos===from)return;
    var moved=sub.splice(from,1)[0];sub.splice(pos,0,moved);
    var si=0;chars=chars.map(function(x){return x.cat===cat?sub[si++]:x});
  }
  function move(id,dir){
    var c=null,i;for(i=0;i<chars.length;i++)if(chars[i].id===id){c=chars[i];break}
    if(!c)return;
    var sub=chars.filter(function(x){return x.cat===c.cat});
    var pos=sub.indexOf(c), np=pos+dir; if(np<0||np>=sub.length)return;
    var tmp=sub[pos];sub[pos]=sub[np];sub[np]=tmp;
    var si=0;chars=chars.map(function(x){return x.cat===c.cat?sub[si++]:x});
    save();render();
  }
  function del(id){chars=chars.filter(function(c){return c.id!==id});save();render()}

  /* ---- add modal ---- */
  function openAdd(){openModal(null)}
  function openModal(existing){
    var editing=!!existing;
    pending = editing ? {name:existing.name,from:existing.from,img:existing.img||null,cat:existing.cat||"girl"} : null;
    var curCat = editing ? (existing.cat||"girl") : "girl";
    var curSub = chars.filter(function(c){return c.cat===curCat});
    var curRank = editing ? (curSub.map(function(c){return c.id}).indexOf(existing.id)+1) : 0;
    var curCount = curSub.length;
    var mode="char";
    var scrim=document.createElement("div");scrim.className="cach-scrim";scrim.id="cach-scrim";
    scrim.innerHTML='<div class="cach-modal" role="dialog" aria-modal="true">'+
      '<div class="cach-mh"><h2>'+(editing?"Edit character":"Add a character")+'</h2><button type="button" class="cach-x" aria-label="Close">×</button></div>'+
      '<div class="cach-field"><label>Search AniList by</label><div class="cach-catpick" id="cach-mode">'+
        '<button type="button" data-mode="char">Character name</button><button type="button" data-mode="anime">Anime title</button></div></div>'+
      '<div class="cach-field"><div class="cach-srow"><input class="cach-inp" id="cach-q" type="text" placeholder="e.g. Makima, Levi, Frieren…"><button type="button" class="cach-btn" id="cach-go">Search</button></div></div>'+
      '<div class="cach-msg" id="cach-msg">'+(editing?"Optional: search to change the portrait or who they are.":"Search a character to pull their portrait and anime automatically.")+'</div>'+
      '<div class="cach-res" id="cach-res"></div>'+
      '<div id="cach-pickwrap"></div>'+
      '<div class="cach-field" style="margin-top:14px"><label>Category</label><div class="cach-catpick" id="cach-cat">'+
        cats.map(function(c){return '<button type="button" data-cat="'+c[0]+'">'+c[1].replace("Best ","")+'</button>'}).join("")+'</div></div>'+
      (editing?'<div class="cach-field"><label>Rank placement <span style="color:var(--muted);font-weight:400;text-transform:none;letter-spacing:0">— type a number, 1 = top of its group (of '+curCount+')</span></label><div class="cach-rankrow"><input class="cach-inp" id="cach-rank" type="number" inputmode="numeric" min="1" max="'+curCount+'" value="'+curRank+'"><span class="cach-rankhint">#'+curRank+' now</span></div></div>':'')+
      '<div class="cach-field"><label>Archetype (powers your taste type)</label><div class="cach-catpick" id="cach-arche">'+
        DERE_LIST.map(function(e){var desc=e[1].split(" — ")[1]||"";return '<button type="button" data-ar="'+e[0]+'"'+(desc?' title="'+esc(desc)+'"':'')+'>'+esc(e[0]?DERE_LABEL[e[0]]:"None")+'</button>'}).join("")+'</div>'+
        '<ul class="cach-legend">'+DERE_LIST.filter(function(e){return e[0]}).map(function(e){var p=e[1].split(" — ");return '<li><b>'+esc(p[0])+'</b> — '+esc(p[1]||"")+'</li>'}).join("")+'</ul></div>'+
      '<div class="cach-field"><label>Tier (optional)</label><div class="cach-catpick" id="cach-tierpick">'+
        '<button type="button" data-tier="">None</button>'+TIER_ORDER.map(function(k){return '<button type="button" data-tier="'+k+'">'+k+'</button>'}).join("")+'</div></div>'+
      '<div class="cach-foot">'+(editing?'<button type="button" class="cach-ghost del" data-act="del" data-id="'+esc(existing.id)+'" style="color:var(--st-dropped);margin-right:auto">Remove</button>':'')+'<button type="button" class="cach-ghost" id="cach-cancel">Cancel</button><button type="button" class="cach-btn" id="cach-save">'+(editing?"Save changes":"Add character")+'</button></div>'+
      '</div>';
    document.body.appendChild(scrim);
    function close(){scrim.remove()}
    function setPressed(sel,attr,v){var bs=scrim.querySelectorAll(sel);for(var i=0;i<bs.length;i++)bs[i].setAttribute("aria-pressed",String(bs[i].getAttribute(attr)===v))}
    function setCat(v){setPressed("#cach-cat button","data-cat",v)}
    function renderPick(){
      var w=scrim.querySelector("#cach-pickwrap");
      w.innerHTML = pending ? '<div class="cach-pick">'+(pending.img?'<img src="'+esc(pending.img)+'" alt="" referrerpolicy="no-referrer" onerror="this.remove()">':'')+'<div><div class="pn">'+esc(pending.name)+'</div><div class="pf">from '+esc(pending.from||"—")+'</div></div></div>' : '';
    }
    var q=scrim.querySelector("#cach-q"), msg=scrim.querySelector("#cach-msg"), res=scrim.querySelector("#cach-res");
    function setMode(m){mode=(m==="anime"?"anime":"char");setPressed("#cach-mode button","data-mode",mode);
      q.placeholder = mode==="anime" ? "e.g. Chainsaw Man, Frieren, Attack on Titan…" : "e.g. Makima, Levi, Frieren…";
      msg.textContent = mode==="anime" ? "Type an anime title to list its characters." : "Search a character to pull their portrait and anime automatically.";
      res.innerHTML="";
    }
    /* initial selection state */
    setMode("char");
    setCat(editing?(existing.cat||"girl"):"girl");
    setPressed("#cach-arche button","data-ar",editing?(existing.arche||""):"");
    setPressed("#cach-tierpick button","data-tier",editing?(existing.tier||""):"");
    renderPick();
    scrim.addEventListener("click",function(e){
      if(e.target===scrim||e.target.closest(".cach-x")||e.target.id==="cach-cancel"){close();return}
      if(editing && e.target.closest('[data-act="del"]')){del(existing.id);close();return}
      var mb=e.target.closest("#cach-mode button"); if(mb){setMode(mb.getAttribute("data-mode"));return}
      var cb=e.target.closest("#cach-cat button"); if(cb){setCat(cb.getAttribute("data-cat"));return}
      var ab=e.target.closest("#cach-arche button"); if(ab){setPressed("#cach-arche button","data-ar",ab.getAttribute("data-ar"));return}
      var tb=e.target.closest("#cach-tierpick button"); if(tb){setPressed("#cach-tierpick button","data-tier",tb.getAttribute("data-tier"));return}
      var rb=e.target.closest("#cach-res button");
      if(rb){var bs=scrim.querySelectorAll("#cach-res button");for(var i=0;i<bs.length;i++)bs[i].setAttribute("aria-pressed","false");rb.setAttribute("aria-pressed","true");
        pending=JSON.parse(rb.getAttribute("data-c"));setCat(pending.cat);renderPick();return}
    });
    function doSearch(){
      var term=q.value.trim(); if(!term){msg.textContent="Type something to search first.";return}
      msg.textContent="Searching AniList…"; res.innerHTML="";
      var p = mode==="anime" ? alAnimeChars(term) : alChar(term);
      p.then(function(list){
        if(!list.length){msg.textContent = mode==="anime" ? "No anime found by that title. Try another spelling." : "No characters found. Try a different spelling.";return}
        msg.textContent = mode==="anime" ? "Characters in “"+term+"” — tap one:" : "Tap a character to pick them:";
        res.innerHTML=list.map(function(m){
          var obj={name:m.name.full,from:fromTitle(m),img:m.image&&m.image.large,cat:catFromGender(m.gender)};
          return '<button type="button" data-c="'+esc(JSON.stringify(obj))+'" aria-pressed="false">'+
            (obj.img?'<img class="ri" src="'+esc(obj.img)+'" alt="" referrerpolicy="no-referrer">':'<span class="ri"></span>')+
            '<span class="rn">'+esc(obj.name)+'</span><span class="rf">'+esc(obj.from||"")+'</span></button>';
        }).join("");
      }).catch(function(){msg.textContent="Couldn't reach AniList. Check your connection and try again."});
    }
    scrim.querySelector("#cach-go").addEventListener("click",doSearch);
    q.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();doSearch()}});
    scrim.querySelector("#cach-save").addEventListener("click",function(){
      if(!pending){msg.textContent="Search and pick a character first.";return}
      var catBtn=scrim.querySelector("#cach-cat button[aria-pressed=true]");
      var cat=catBtn?catBtn.getAttribute("data-cat"):"girl";
      var arBtn=scrim.querySelector("#cach-arche button[aria-pressed=true]");
      var tierBtn=scrim.querySelector("#cach-tierpick button[aria-pressed=true]");
      var arche=(arBtn&&arBtn.getAttribute("data-ar"))||null, tier=(tierBtn&&tierBtn.getAttribute("data-tier"))||"";
      if(editing){
        for(var i=0;i<chars.length;i++)if(chars[i].id===existing.id){
          chars[i].name=pending.name;chars[i].from=pending.from;chars[i].img=pending.img||null;
          chars[i].cat=cat||"girl";chars[i].arche=arche;chars[i].tier=tier;break;
        }
        var rankEl=scrim.querySelector("#cach-rank");
        if(rankEl)reorderToRank(existing.id,cat||"girl",parseInt(rankEl.value,10));
      } else {
        var nm=function(s){return String(s||"").trim().toLowerCase();};
        var dupe=chars.filter(function(c){return nm(c.name)===nm(pending.name)&&nm(c.from)===nm(pending.from);})[0];
        if(dupe){msg.textContent="“"+pending.name+"”"+(pending.from?" from "+pending.from:"")+" is already in your characters.";return;}
        chars.push({id:newId(),name:pending.name,from:pending.from,img:pending.img||null,cat:cat||"girl",arche:arche,tier:tier});
      }
      save();close();render();
    });
    setTimeout(function(){q.focus()},30);
  }

  /* ---- export / import ---- */
  function exportChars(){
    var blob=new Blob([JSON.stringify({app:"cel-archive-characters",version:1,items:chars},null,2)],{type:"application/json"});
    var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="cel-archive-characters.json";
    document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1000);
  }
  function importChars(file){
    var r=new FileReader();r.onload=function(){try{var j=JSON.parse(r.result);var arr=Array.isArray(j)?j:(j&&j.items);if(!Array.isArray(arr))throw 0;
      var have={};chars.forEach(function(c){have[c.id]=1});
      arr.forEach(function(c){if(c&&c.name){if(!c.id||have[c.id])c.id=newId();chars.push(c)}});
      save();render();
    }catch(e){alert && void 0;}};r.readAsText(file);
  }

  /* ---- mount ---- */
  function build(){
    styleEl();
    page.innerHTML=
      '<div class="cach-top"><div><div style="font-size:24px;font-weight:900;color:var(--ink)">Characters</div>'+
        '<div style="font-size:13px;color:var(--muted)">best girls &amp; best boys · portraits from AniList</div></div>'+
        '<span class="sp"></span>'+
        '<button type="button" class="cach-ghost" data-act="export">Export</button>'+
        '<button type="button" class="cach-ghost" data-act="import">Import</button>'+
        '<button type="button" class="cach-btn" data-act="add">+ Add character</button></div>'+
      '<div class="cach-sub" id="cach-sub">'+
        '<button type="button" class="cach-stab" data-f="all" aria-pressed="'+(filter==="all")+'">All</button>'+
        '<button type="button" class="cach-stab" data-f="girl" aria-pressed="'+(filter==="girl")+'">Best Girls</button>'+
        '<button type="button" class="cach-stab" data-f="boy" aria-pressed="'+(filter==="boy")+'">Best Boys</button>'+
        '<button type="button" class="cach-stab" data-f="other" aria-pressed="'+(filter==="other")+'">Other</button></div>'+
      '<input type="search" id="cach-search" class="cach-search" placeholder="Find a character by name or series…" value="'+esc(charQ)+'">'+
      '<input type="file" id="cach-file" accept=".json,application/json" hidden>'+
      '<div id="cach-body"></div>';
    page.addEventListener("click",function(e){
      var vt=e.target.closest("[data-view2]");
      if(vt){setView(vt.getAttribute("data-view2"));render();return}
      var db=e.target.closest("[data-dere]");
      if(db){openDerePopup(db.getAttribute("data-dcat"),db.getAttribute("data-dere"));return}
      /* click a character (card or tier chip) to edit — but not its buttons/menus */
      if(!e.target.closest("button, select, a")){
        var ce=e.target.closest("[data-cid]");
        if(ce){var cid=ce.getAttribute("data-cid"),cc=null;for(var k=0;k<chars.length;k++)if(chars[k].id===cid){cc=chars[k];break}if(cc){openModal(cc);return}}
      }
      var a=e.target.closest("[data-act]"), st=e.target.closest("[data-f]");
      if(st){filter=st.getAttribute("data-f");var bs=page.querySelectorAll("#cach-sub [data-f]");for(var i=0;i<bs.length;i++)bs[i].setAttribute("aria-pressed",String(bs[i].getAttribute("data-f")===filter));render();return}
      if(!a)return;
      var act=a.getAttribute("data-act"), id=a.getAttribute("data-id");
      if(act==="add")openAdd();
      else if(act==="export")exportChars();
      else if(act==="import")page.querySelector("#cach-file").click();
      else if(act==="up")move(id,-1);
      else if(act==="down")move(id,1);
      else if(act==="del")del(id);
    });
    page.querySelector("#cach-file").addEventListener("change",function(e){if(e.target.files&&e.target.files[0])importChars(e.target.files[0]);e.target.value=""});
    page.querySelector("#cach-search").addEventListener("input",function(e){charQ=e.target.value;render();});
    page.addEventListener("change",function(e){
      var ts=e.target.closest(".cach-tsel");
      if(ts){setTier(ts.getAttribute("data-tier-for"), ts.value);}
    });
    render();
  }

  function mount(tries){
    tries=tries||0;
    var nav=window.CelArchiveNav;
    if(nav&&nav.pages&&nav.pages.characters){page=nav.pages.characters;build();return}
    if(tries<40)return void setTimeout(function(){mount(tries+1)},100);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){mount(0)});else mount(0);
})();
