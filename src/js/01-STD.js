const STD = [
  {type:'catena',label:'Catena'},
  {type:'pacco',label:'Pacco pignoni'},
  {type:'corona',label:'Corona'},
  {type:'pastiglie',label:'Pastiglie'},
  {type:'dischi',label:'Dischi'},
];
const TYPES=[...STD,{type:'cerchio',label:'Cerchio'},{type:'pneumatico',label:'Pneumatico'},{type:'altro',label:'Altro'}];
const TYPE_LABEL = Object.fromEntries(TYPES.map(s=>[s.type,s.label]));
const defaultBase=()=>STD.map(s=>({type:s.type,name:s.label}));
const baseList=()=>(S.base&&S.base.length?S.base:defaultBase());
const baseRow=r=>`<div class="brow"><select name="bt" aria-label="Tipo">${TYPES.map(s=>`<option value="${s.type}" ${r.type===s.type?'selected':''}>${s.label}</option>`).join('')}</select><input name="bn" value="${esc(r.name)}" placeholder="Nome, es. Pastiglie anteriori" aria-label="Nome"><button type="button" class="xbtn" data-mact="rmrow" aria-label="Togli dalla lista">×</button></div>`;
const REC_FROM='2025-01-01';
const KEY_IDX=[0,2,7,10,14,17];
const DUR=[1,3,5,10,15,20,30,60,120,180,300,480,600,900,1200,1800,2700,3600,5400,7200];
const durLbl=d=>d===1?'Picco (1 s)':d<60?d+' s':d<3600?(d/60)+' min':d%3600?Math.floor(d/3600)+' h '+((d%3600)/60):(d/3600)+' h';
const durShort=d=>d<60?d+'s':d<3600?(d/60)+'m':d%3600?(d/3600).toString().replace('.',',')+'h':(d/3600)+'h';
const CYC=new Set(['Ride','VirtualRide','MountainBikeRide','GravelRide','EBikeRide','EMountainBikeRide','Velomobile','Handcycle']);
const SPORT_IT={Ride:'Bici da strada',VirtualRide:'Virtuale',MountainBikeRide:'MTB',GravelRide:'Gravel',EBikeRide:'E-bike',EMountainBikeRide:'E-MTB',Velomobile:'Velomobile',Handcycle:'Handbike',Run:'Corsa',TrailRun:'Trail',Walk:'Camminata',Hike:'Escursione',Swim:'Nuoto',WeightTraining:'Pesi',Workout:'Allenamento',Yoga:'Yoga'};
const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const MESI3=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const GG=['lun','mar','mer','gio','ven','sab','dom'];
const GGL=['lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'];

const S = {
  mcp:null, db:null, ready:false,
  bikes:[], bikesLoading:true, bikesErr:null,
  comps:[], compsLoaded:false, dbErr:null,
  rides:{}, rideDocs:{}, sync:{}, syncing:{}, syncErr:{}, cacheLoading:{},
  sel:null, showRetired:false, autoDone:new Set(), delAsk:null,
  modal:null, saving:false, mErr:null, dl:null, base:null, first:{}, bikeCfg:{}, GO:null, PU:null, cq:'', cstate:'tutti', copen:null, listMax:100, RS:null, statTab:'uscite',
  G:{map:null,meta:null,job:null,err:null,started:false},
  P:{map:null,docs:{},perf:null,pdocs:{},loading:null,job:null,err:null,weight:undefined,unit:'W',virt:true,
     A:{preset:'90',from:'',to:''},B:{preset:'prev',from:'',to:''},started:false},
  A:{map:null,docs:{},meta:null,loading:null,sync:null,err:null,started:false,fkey:null,f:[]},
  cal:{view:'mese',anchor:null,metric:'km',filter:'bici',bike:null,mode:'cal'},
};
try{ S.sel = localStorage.getItem('ck_sel'); S.showRetired = localStorage.getItem('ck_ret')==='1';
}catch(e){}
S.cal.sel=S.cal.sel||[];S.cal.filter=S.cal.sel.length&&S.cal.sel.every(x=>x==='bici'||x.startsWith('b:'))?'bici':'tutte';
S.cal.view='settimana';S.cal.anchor=null; /* la prima pagina apre sempre la settimana in corso */
const saveCal=()=>{try{localStorage.setItem('ck_cal',JSON.stringify({view:S.cal.view,metric:S.cal.metric,filter:S.cal.filter,mode:S.cal.mode,sel:S.cal.sel||[]}))}catch(e){}};

const $main=document.getElementById('main'), $modal=document.getElementById('modal'), $tabs=document.getElementById('tabs');
/* tema giorno/notte: segue il sistema finché non si sceglie col tasto in alto */
const thmDark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches);};
const thmPaint=()=>{const b=document.getElementById('thm');if(b){const dk=thmDark();b.textContent=dk?'☀︎':'☾';b.title=dk?'Passa al tema giorno':'Passa al tema notte';}const m=document.querySelector('meta[name=theme-color]');if(m)m.content=thmDark()?'#131614':'#ffffff';};
document.getElementById('thm')?.addEventListener('click',()=>{const t=thmDark()?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('ck_theme',t);}catch(e){}thmPaint();if(typeof render==='function')render();});
thmPaint();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const fmtDateObj=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>fmtDateObj(new Date());
const addDays=(ds,n)=>{const d=new Date(ds+'T12:00:00');d.setDate(d.getDate()+n);return fmtDateObj(d);};
const itDate=ds=>ds?ds.slice(8,10)+'/'+ds.slice(5,7)+'/'+ds.slice(0,4):'—';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const nf1=new Intl.NumberFormat('it-IT',{maximumFractionDigits:1});
const nf0=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0});
const fmtKm=km=>(km<100?nf1:nf0).format(km);
const fmtH=sec=>{const tm=Math.round(sec/60),h=Math.floor(tm/60),m=tm%60;return h?`${nf0.format(h)} h ${m} min`:`${m} min`;};
const num=v=>{if(v===''||v==null)return null;const n=Number(String(v).replace(',','.'));return isFinite(n)&&n>=0?n:null;};
const BSUB={'#bici':'bici','#componenti':'comp','#costi':'costi','#archivio':'archivio'};
const route=()=>location.hash.startsWith('#pma')?'pma':location.hash.startsWith('#uscita/')?'uscita':BSUB[location.hash]?'bici':location.hash==='#potenza'?'potenza':location.hash.startsWith('#salute')&&window.__ck?'salute':location.hash.startsWith('#analisi')&&window.__ck?'analisi':location.hash==='#profilo'?'profilo':location.hash==='#dati'?'dati':'statistiche';
const bsub=()=>BSUB[location.hash]||'bici';
try{const u=localStorage.getItem('ck_upafter');if(u){localStorage.removeItem('ck_upafter');location.hash='#uscita/'+u;}}catch(e){}
S.cal.anchor=today();

/* ---------- Strava ---------- */
/* Strava limita le richieste (finestre di 15 minuti e giornaliere): quando succede l'app si ferma, salva e riprende da sola */
const PAUSE_MS=15*60*1000;
const isRate=e=>e?.code==='rate'||e?.code==='rate_limited'||/rate.?limit|too many requests|\b429\b/i.test(String(e?.message||''));
function pauseStrava(){
  S.pauseUntil=Date.now()+PAUSE_MS;
  clearTimeout(S.resumeT);S.resumeT=setTimeout(resumeAfterPause,PAUSE_MS+5000);
}
function resumeAfterPause(){
  S.pauseUntil=0;
  for(const id of Object.keys(S.syncErr)) if(isRate(S.syncErr[id])) syncBike(id);
  if(isRate(S.A.err)) syncActs();
  if(isRate(S.P.err)){S.P.err=null;ensureCurves();}
  if(isRate(S.G.err)){S.G.err=null;syncGear();}
  if(isRate(S.bikesErr)) loadBikes();
}
async function strava(tool,input){
  if(!S.mcp) throw {code:'no_mcp'};
  if(S.pauseUntil&&Date.now()<S.pauseUntil) throw {code:'rate'};
  for(let attempt=0;;attempt++){
    try{
      const r=await S.mcp.callTool('Strava',tool,input,{cache:false});
      let p=r.payload;
      if(typeof p==='string'){try{p=JSON.parse(p)}catch(e){}}
      if(p&&typeof p==='object'&&!Array.isArray(p)&&isRate({message:p.error||p.message})&&!p.activities&&!p.gear&&!p.altitude) throw {code:'rate'};
      if(typeof p==='string'&&isRate({message:p})) throw {code:'rate'};
      return p;
    }catch(e){
      if(isRate(e)){pauseStrava();throw {code:'rate'};}
      if(e&&e.retryable&&attempt===0){await sleep((e.retryAfterMs||700)+Math.random()*800);continue;}
      throw e;
    }
  }
}
const needsOk=e=>['approval_required','not_in_manifest','consent_required'].includes(e?.code);
function errMsg(e){
  switch(e?.code){
    case 'no_mcp': return 'Il collegamento a Strava funziona solo aprendo questa pagina su claude.ai o nell’app Claude, con il tuo account.';
    case 'server_not_connected': return 'Strava non risulta collegato. Aggiungilo in claude.ai → Impostazioni → Connettori, poi ricarica la pagina.';
    case 'needs_reauth': return 'Il collegamento a Strava è scaduto. Ricollegalo in claude.ai → Impostazioni → Connettori.';
    case 'selection_required': return 'Hai più di un connettore Strava: scegli quale usare quando claude.ai te lo chiede, poi ricarica.';
    case 'approval_required': case 'not_in_manifest': case 'consent_required': return 'Questa pagina ha bisogno del tuo permesso per leggere i dati di Strava.';
    case 'blocked_by_policy': return 'La tua organizzazione blocca questo strumento di Strava.';
    case 'server_unavailable': case 'upstream_error': return 'Strava non risponde in questo momento. Riprova tra poco.';
    case 'rate': return `Strava ha raggiunto il limite di richieste (ne accetta un numero massimo ogni 15 minuti e ogni giorno). Quello già scaricato è salvato. ${S.pauseUntil?'Riprendo da solo alle '+new Date(S.pauseUntil).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})+', se lasci la pagina aperta, oppure alla prossima apertura.':'Riprova più tardi.'}`;
    case 'tool_error': return 'Strava ha risposto con un errore: '+(e.message||'sconosciuto');
    default: return 'Errore imprevisto ('+esc(e?.code||e?.message||'?')+').';
  }
}

async function loadBikes(){
  S.bikesErr=null;S.bikesLoading=true;render();
  try{
    const p=await strava('get_gear',{gear_types:['Bike']});
    S.bikes=(p?.gear||[]).filter(g=>(g.gear_id?.gear_type||'Bike')==='Bike').map(g=>({
      id:String(g.gear_id?.id??g.id), name:String(g.name||'Bici').trim(), retired:!!g.retired,
      total:(g.total_distance||0)/1000, frame:g.frame_type||''}));
    if(!S.sel||!S.bikes.find(b=>b.id===S.sel)) S.sel=(S.bikes.find(b=>!b.retired)||S.bikes[0])?.id||null;
  }catch(e){S.bikesErr=e;}
  S.bikesLoading=false;render();autoSync();maybeGear();
}

async function fetchRange(bikeId,min,max,map){
  let offset=0;
  while(true){
    const input={bike_id:bikeId,start_date_min:min,first:100,offset,sort_field:'START_DATE',sort_descending:false};
    if(max) input.start_date_max=max;
    const r=await strava('search_activities',input);
    const acts=r?.activities||[];
    for(const a of acts){
      const id=String(a.id),gain=Number(a.summary?.elevation_gain)||0,old=map.get(id);
      const down=old&&old[4]===gain?old[5]??null:null;
      map.set(id,[id,a.start_local||'',Number(a.summary?.distance)||0,Number(a.summary?.moving_time)||0,gain,down]);
    }
    if(S.syncing[bikeId]){S.syncing[bikeId].n+=acts.length;render();}
    if(!r?.has_next_page||!acts.length) break;
    offset=(r.next_offset??offset+acts.length);
    if(offset>32000) break;
  }
}

/* ---------- cache in db ---------- */
async function loadCache(bikeId){
  if(S.rides[bikeId]||!S.db) return;
  if(S.cacheLoading[bikeId]) return S.cacheLoading[bikeId];
  S.cacheLoading[bikeId]=(async()=>{
    const [snap,meta]=await Promise.all([
      S.db.collection('rides').where('bikeId','==',bikeId).get(),
      S.db.doc('sync/'+bikeId).get()]);
    const map=new Map();S.rideDocs[bikeId]={};
    snap.docs.forEach(d=>{const items=d.data().items||[];S.rideDocs[bikeId][d.id]=JSON.stringify(items);items.forEach(it=>map.set(String(it[0]),[...it]));});
    const md=meta.exists?{...meta.data()}:null;
    if(md&&md.v===2) for(const it of map.values()) if(it[5]!=null&&it[4]>0&&it[5]===it[4]) it[5]=null;
    S.rides[bikeId]=map;S.sync[bikeId]=md;
  })();
  try{await S.cacheLoading[bikeId];}finally{delete S.cacheLoading[bikeId];}
}
async function saveCache(bikeId,map){
  const byYear={};
  for(const it of map.values()){const y=(it[1]||'0000').slice(0,4);(byYear[y]=byYear[y]||[]).push(it);}
  const old=S.rideDocs[bikeId]||{},next={};
  for(const y of Object.keys(byYear)){
    const items=byYear[y].sort((a,b)=>a[1]<b[1]?-1:1);const key=bikeId+'_'+y;const js=JSON.stringify(items);next[key]=js;
    if(old[key]!==js) await S.db.doc('rides/'+key).set({bikeId,year:y,items});
  }
  for(const key of Object.keys(old)) if(!(key in next)) await S.db.doc('rides/'+key).delete();
  S.rideDocs[bikeId]=next;
}
async function syncBike(bikeId,full=false){
  if(S.syncing[bikeId]||!S.db||!S.mcp) return;
  const comps=S.comps.filter(c=>c.bikeId===bikeId&&c.installedAt);
  if(!comps.length) return;
  S.syncing[bikeId]={n:0};S.syncErr[bikeId]=null;render();
  try{
    await loadCache(bikeId);
    const minDate=comps.map(c=>c.installedAt).sort()[0];
    const old=S.sync[bikeId];
    const fresh=full||!old||!(old.v>=2);
    const meta=fresh?null:old;
    const map=fresh?new Map():new Map(S.rides[bikeId]);
    if(fresh&&!full&&S.rides[bikeId]) for(const [k,it] of S.rides[bikeId]) if(it.length>5) map.set(k,it);
    const ranges=[];
    if(!meta) ranges.push([minDate+'T00:00:00',null]);
    else{
      if(minDate<meta.from) ranges.push([minDate+'T00:00:00',addDays(meta.from,-1)+'T23:59:59']);
      ranges.push([addDays(meta.to,-7)+'T00:00:00',null]);
    }
    for(const [a,b] of ranges) await fetchRange(bikeId,a,b,map);
    await saveCache(bikeId,map);
    const nm={v:3,from:meta&&meta.from<minDate?meta.from:minDate,to:today(),syncedAt:new Date().toISOString()};
    await S.db.doc('sync/'+bikeId).set(nm);
    S.sync[bikeId]=nm;S.rides[bikeId]=map;
    await computeDescents(bikeId,map);
  }catch(e){S.syncErr[bikeId]=e;}
  delete S.syncing[bikeId];render();
}
/* dislivello negativo: dal profilo altimetrico di ogni uscita, tarato sul D+ ufficiale di Strava */
function descentFrom(alt,gain){
  if(!Array.isArray(alt)||alt.length<2) return gain;
  let up=0,dn=0;
  for(let i=1;i<alt.length;i++){const d=alt[i]-alt[i-1];if(d>0)up+=d;else dn-=d;}
  if(up<=0) return Math.round(dn);
  return Math.round(gain*dn/up);
}
async function computeDescents(bikeId,map){
  const todo=[...map.values()].filter(it=>it[5]==null);
  if(!todo.length) return;
  const sy=S.syncing[bikeId];sy.phase='disl';sy.total=todo.length;sy.done=0;render();
  let stop=null,i=0,sinceSave=0,chain=Promise.resolve();
  async function worker(){
    while(!stop&&i<todo.length){
      const it=todo[i++];
      let down;
      try{
        const r=await strava('get_activity_streams',{activity_id:it[0],streams:['altitude'],resolution:200});
        down=descentFrom(r?.altitude,it[4]);
      }catch(e){
        if(e?.code==='tool_error'&&!isRate(e)) down=it[4]; else {stop=e;break;}
      }
      map.set(it[0],[...it.slice(0,5),down]);
      sy.done++;sinceSave++;render();
      if(sinceSave>=30){sinceSave=0;chain=chain.then(()=>saveCache(bikeId,map)).catch(()=>{});}
    }
  }
  await Promise.all([worker(),worker()]);
  await chain;
  await saveCache(bikeId,map);
  if(stop) throw {...stop,phase:'disl'};
}
async function autoSync(){
  if(!S.compsLoaded||S.bikesLoading||S.bikesErr) return;
  const ids=[...new Set(S.comps.map(c=>c.bikeId))].filter(id=>!S.autoDone.has(id));
  const sel=ids.indexOf(S.sel); if(sel>0){ids.splice(sel,1);ids.unshift(S.sel);}
  for(const id of ids){S.autoDone.add(id);await syncBike(id);}
}
/* blocca lo zoom con due dita su iPhone (Safari ignora user-scalable=no): le mappe e i grafici hanno il loro zoom */
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{if(e.touches.length>1&&!e.target.closest?.('#dmapsvg,.dplot,.ddec,.anpwb'))e.preventDefault();},{passive:false});
/* linee morbide nei grafici: curva monotona (non "sfora" sopra/sotto i dati); se i punti sono tantissimi li riduce prima */
function smoothPts(p,max=1400){if(p.length<=max)return p;const b=Math.ceil(p.length/max),o=[];for(let i=0;i<p.length;i+=b){let sx=0,sy=0,c=0;for(let j=i;j<Math.min(p.length,i+b);j++){sx+=p[j][0];sy+=p[j][1];c++;}o.push([sx/c,sy/c]);}o[0]=p[0];o.push(p[p.length-1]);return o;}
function smoothPath(p){
  const n=p.length,f=v=>(+v).toFixed(1);if(!n)return '';if(n<3)return 'M'+p.map(q=>f(q[0])+','+f(q[1])).join('L');
  const dx=[],m=[],t=new Array(n);for(let i=0;i<n-1;i++){dx[i]=p[i+1][0]-p[i][0];m[i]=dx[i]?(p[i+1][1]-p[i][1])/dx[i]:0;}
  t[0]=m[0];t[n-1]=m[n-2];for(let i=1;i<n-1;i++)t[i]=m[i-1]*m[i]<=0?0:(m[i-1]+m[i])/2;
  for(let i=0;i<n-1;i++){if(!m[i]){t[i]=0;t[i+1]=0;continue;}const a=t[i]/m[i],b=t[i+1]/m[i],s=a*a+b*b;if(s>9){const k=3/Math.sqrt(s);t[i]=k*a*m[i];t[i+1]=k*b*m[i];}}
  let d='M'+f(p[0][0])+','+f(p[0][1]);
  for(let i=0;i<n-1;i++){const h=dx[i]/3;d+='C'+f(p[i][0]+h)+','+f(p[i][1]+t[i]*h)+' '+f(p[i+1][0]-h)+','+f(p[i+1][1]-t[i+1]*h)+' '+f(p[i+1][0])+','+f(p[i+1][1]);}
  return d;
}
/* area sotto la linea, chiusa sulla base y0 */
function smoothArea(p,y0){if(!p.length)return '';return smoothPath(p)+'L'+(+p[p.length-1][0]).toFixed(1)+','+y0+'L'+(+p[0][0]).toFixed(1)+','+y0+'Z';}
