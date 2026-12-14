
/* ---------- «indietro»: la pagina torna com'era (punto, scheda, mappa). Solo in memoria: chiudendo l'app si riparte ---------- */
const NAV={snap:new Map(),cur:null,seq:Date.now(),busy:false,rep:false};
const NAVK=['tab','mwTab','x','hlr','mv','zoom','csel'];
try{history.scrollRestoration='manual';}catch(e){}
function navMark(){NAV.cur={n:++NAV.seq,d:0};history.replaceState(NAV.cur,'');}
if(history.state?.n)NAV.cur=history.state;else navMark();
function navSave(){
  if(NAV.busy||history.state?.n!==NAV.cur.n)return;
  const D={};for(const k of NAVK)D[k]=S.D[k];const w=$main.querySelector('.mwin');
  const s={hash:location.hash,y:window.scrollY,D,fs:!!S.D.mwFs,w:w?w.scrollTop:0};NAV.snap.set(NAV.cur.n,s);
  if(route()==='uscita')NAV.ride=s;
}
document.addEventListener('scroll',navSave,{capture:true,passive:true});
document.addEventListener('click',()=>{navSave();setTimeout(navSave,0);},true);
/* rimette lo scorrimento appena la pagina è abbastanza lunga; si ferma se tocchi o scorri tu */
function navScroll(y,w){
  let n=0;NAV.busy=true;
  const stop=()=>{n=99;},ev=['wheel','touchstart','mousedown','keydown'];ev.forEach(e=>addEventListener(e,stop,{passive:true}));
  const step=()=>{if(n<99){const b=$main.querySelector('.mwin');if(b)b.scrollTop=w;window.scrollTo(0,y);
      if(++n<30&&(Math.abs(window.scrollY-y)>2||(b&&Math.abs(b.scrollTop-w)>2))){setTimeout(step,100);return;}}
    ev.forEach(e=>removeEventListener(e,stop));NAV.busy=false;navSave();};
  step();
}
window.addEventListener('hashchange',()=>{
  const st=history.state,prev=NAV.cur;
  if(!st?.n){/* pagina nuova */
    /* tab: uscita riaperta dal tasto Attività (Indietro deve tornare all'elenco/calendario, non alla pagina vista prima) */
    const ps=NAV.snap.get(prev.n);if(!NAV.rep&&location.hash.startsWith('#uscita/')&&ps&&/^#attivita/.test(ps.hash))NAV.list=ps;
    NAV.cur={n:++NAV.seq,d:NAV.rep?prev.d:prev.d+1,from:NAV.rep?prev.from:ps?.hash,tab:NAV.rep?!!prev.tab:!!NAV.tabGo};NAV.rep=false;NAV.tabGo=false;history.replaceState(NAV.cur,'');return;}
  NAV.cur=st;const s=NAV.snap.get(st.n);if(!s)return;
  for(const k of NAVK){if(location.hash.startsWith('#analisi')&&(k==='hlr'||k==='mv'||k==='zoom'||k==='csel'))continue;S.D[k]=s.D[k];}
  if(s.fs&&!mwWide())mwFs(true);S.D.html='';NAV.busy=true;render();navScroll(s.y,s.w);
});
function navBack(def){if(NAV.cur.d>0)history.back();else location.hash=def;}
/* i collegamenti «←» verso la pagina da cui sei venuto fanno come «indietro» */
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a&&a.textContent.trim().startsWith('←')&&NAV.cur.from===a.getAttribute('href')){e.preventDefault();history.back();}});
/* l'uscita aperta resta nella pagina Attività: cambi pagina e il tasto Attività ti ci riporta. La chiudi tornando all'elenco o chiudendo l'app (solo in memoria) */
NAV.last=location.hash;
window.addEventListener('hashchange',()=>{
  const was=NAV.last.startsWith('#uscita/');NAV.last=location.hash;
  if(was&&route()==='statistiche')NAV.ride=null;
  const s=NAV.go;NAV.go=null;if(!s||location.hash!==s.hash)return;
  for(const k of NAVK)S.D[k]=s.D[k];if(s.fs&&!mwWide())mwFs(true);S.D.html='';NAV.busy=true;render();navScroll(s.y,s.w);
});
document.addEventListener('click',e=>{if(!e.target.closest?.('#tabs a[href="#attivita"]')||!NAV.ride||route()==='uscita')return;e.preventDefault();NAV.go=NAV.ride;NAV.tabGo=true;location.hash=NAV.ride.hash;},true);
