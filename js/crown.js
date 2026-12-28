/* ============================================================================
   Cel Archive — Crown badges on library cards
   A gold crown appears on your champions: any title you crowned in the Hall of
   Fame, plus your highest-rated title(s). Pure display — reads localStorage,
   decorates the grid, and keeps up as the grid re-renders. No data is changed.
   ========================================================================== */
(function(){
  "use strict";
  var LS_LIB="celarchive.items.v1", LS_HOF="celarchive.hof.v1", T=null;
  var CROWN='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.5 7.2l4.2 3.1L11 3.6a1.2 1.2 0 0 1 2 0l4.3 6.7 4.2-3.1c.8-.6 1.9.2 1.6 1.1l-2.3 9.1a1 1 0 0 1-1 .8H5.2a1 1 0 0 1-1-.8L2 8.3c-.3-.9.8-1.7 1.6-1.1z"/></svg>';
  function g(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function lib(){try{var a=JSON.parse(g(LS_LIB)||"[]");return Array.isArray(a)?a.filter(function(x){return x&&!x.hidden}):[]}catch(e){return[]}}
  function norm(s){return String(s==null?"":s).trim().toLowerCase()}
  function crowned(){
    /* Preferred: mirror the Hall of Fame exactly (signature picks + hot takes,
       manual crown winning over auto). Falls back to HoF storage + top score
       only if the Hall of Fame module hasn't initialised yet. */
    try{if(window.CelArchiveHoF&&window.CelArchiveHoF.crownedTitles)return window.CelArchiveHoF.crownedTitles();}catch(e){}
    var set={}, items=lib();
    try{var c=JSON.parse(g(LS_HOF)||"{}");if(c&&typeof c==="object")Object.keys(c).forEach(function(k){if(c[k])set[norm(c[k])]=1})}catch(e){}
    var max=0;items.forEach(function(x){var s=+x.score||0;if(s>max)max=s});
    if(max>=9)items.forEach(function(x){var s=+x.score||0;if(s===max||s===10)set[norm(x.title)]=1});
    return set;
  }
  function decorate(){
    var grid=document.getElementById("grid");if(!grid)return;
    var set=crowned(), cards=grid.querySelectorAll(".card"), i;
    for(i=0;i<cards.length;i++){
      var card=cards[i], ex=card.classList.contains("example");
      var t=card.querySelector(".ptitle"), has=card.querySelector(".ccrown");
      var want=!ex && t && set[norm(t.textContent)];
      if(want && !has){var box=card.querySelector(".posterbox");if(box){var sp=document.createElement("span");sp.className="ccrown";sp.title="Champion";sp.innerHTML=CROWN;box.appendChild(sp);}}
      else if(!want && has){has.remove();}
    }
  }
  function boot(){
    var grid=document.getElementById("grid");
    if(!grid)return void setTimeout(boot,150);
    decorate();
    try{new MutationObserver(function(){clearTimeout(T);T=setTimeout(decorate,30);}).observe(grid,{childList:true});}catch(e){}
    try{window.addEventListener("storage",function(e){if(e.key===LS_HOF||e.key===LS_LIB)decorate();});}catch(e){}
    try{window.addEventListener("celarchive:hof",function(){decorate();});}catch(e){}
    document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest('[data-view="library"]'))setTimeout(decorate,60);});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
