function eftpBox(){
  if(!S.P.map){if(S.db&&!S.P.pcLoading){S.P.pcLoading=true;loadPC().then(render).catch(()=>{});}return '';}
  let e=eFTP(42);if(!e?.ok) e=eFTP(90);const prof=ftpAt(today());
  return `<div class="panel eftp"><div><span class="small">FTP stimato dalle uscite</span><b>${e?.ok?e.ftp+' W':'—'}</b><small>${e?.ok?`ultimi ${e.days} giorni · ${e.n} uscite con potenza${e.wp?` · W′ ${nf1.format(e.wp)} kJ`:''}`:'servono sforzi da 3 a 20 minuti con il misuratore di potenza'}</small></div>
    <button class="eftpb ${S.AN.hist==='ftp'?'on':''}" data-act="anhist" data-v="ftp"><span class="small">FTP attuale</span><b>${prof?prof+' W':'—'}</b><small>tocca per lo storico ›</small></button>
    <button class="eftpb ${S.AN.hist==='peso'?'on':''}" data-act="anhist" data-v="peso"><span class="small">Peso attuale</span><b>${weightAt()?nf1.format(weightAt())+' kg':'—'}</b><small>${prof&&weightAt()?nf2.format(prof/weightAt())+' W/kg · ':''}tocca per lo storico ›</small></button>
    ${e?.ok&&S.D.cache.get('analisi')?`<button class="btn ghost" data-act="aneftp" data-v="${e.ftp}">Usa ${e.ftp} W nella stima</button>`:''}</div>${S.AN.hist==='ftp'?prFtpCard():S.AN.hist==='peso'?prWeightCard():''}`;
}
/* ---------- segmenti Strava lungo il percorso ---------- */
S.SG={list:null,busy:null,err:null,det:{},for:null};
async function sgApi(path){const r=await fetch('/api/strava?path='+encodeURIComponent(path),{credentials:'same-origin'});if(r.status===429)throw new Error('Strava: troppe richieste, riprova tra 15 minuti');
  if(!r.ok){const j=await r.json().catch(()=>({}));const e=new Error((j.message||('Strava ha risposto '+r.status))+(j.scope?' (permessi attuali: '+j.scope+')':''));e.reauth=j.code==='needs_reauth';throw e;}const j=await r.json(),m=/^\/segments\/(\d+)$/.exec(path);if(m)komPut(m[1],j);return j;}
async function anSegFind(){
  const R=S.AN.parent||S.AN.route,P=R?.pts;if(!P||S.SG.busy)return;
  S.SG.busy='Cerco i segmenti…';S.SG.err=null;S.SG.list=null;render();
  try{
    const n=P.length,dist=[0];for(let i=1;i<n;i++)dist.push(dist[i-1]+hav(P[i-1][0],P[i-1][1],P[i][0],P[i][1]));
    const tot=dist[n-1],chunk=Math.max(4000,tot/24),boxes=[];let a=0;
    for(let i=1;i<n;i++)if(dist[i]-dist[a]>=chunk||i===n-1){let la0=90,la1=-90,lo0=180,lo1=-180;for(let k=a;k<=i;k++){la0=Math.min(la0,P[k][0]);la1=Math.max(la1,P[k][0]);lo0=Math.min(lo0,P[k][1]);lo1=Math.max(lo1,P[k][1]);}boxes.push([la0-.003,lo0-.004,la1+.003,lo1+.004]);a=i;}
    const found=new Map();let k=0;
    if(R.routeId||R.actId){/* percorso Strava o tua attività: i segmenti li dà Strava */
      let list=R.sgRoute;if(!list&&R.actId){const a=await sgApi(`/activities/${R.actId}?include_all_efforts=true`);list=(a?.segment_efforts||[]).map(ef=>{const x=ef.segment||{};return {id:x.id,name:x.name,distance:x.distance,avg_grade:x.average_grade,elev_difference:x.elevation_high!=null&&x.elevation_low!=null?x.elevation_high-x.elevation_low:null,climb_category:x.climb_category,start_latlng:x.start_latlng,end_latlng:x.end_latlng,myTime:ef.elapsed_time,pr:ef.pr_rank};});R.sgRoute=list;}
      if(!list){const jj=await sgApi('/routes/'+R.routeId);list=(jj?.segments||[]).map(x=>({id:x.id,name:x.name,distance:x.distance,avg_grade:x.average_grade??x.avg_grade,elev_difference:x.elevation_high!=null&&x.elevation_low!=null?x.elevation_high-x.elevation_low:x.elev_difference,climb_category:x.climb_category,start_latlng:x.start_latlng,end_latlng:x.end_latlng}));R.sgRoute=list;}
      for(const sg of list||[])found.set(sg.id,sg);
      if(!found.size) throw new Error(R.actId?'In quest’uscita Strava non ha segmenti.':'Strava non ha dato segmenti per questo percorso.');
    } else if(S.SA.map.size){/* niente ricerca per zona (bloccata da Strava): uso l'archivio dei segmenti */
      for(const x of S.SA.map.values()) if(x.start&&x.end) found.set(x.id,{id:x.id,name:x.name,distance:x.dist,avg_grade:x.grade,elev_difference:x.elev,climb_category:x.cat,start_latlng:x.start,end_latlng:x.end});
    } else {
      for(const b of boxes){k++;S.SG.busy=`Cerco i segmenti… ${k}/${boxes.length}`;render();
        let j;try{j=await sgApi(`/segments/explore?bounds=${b.map(x=>x.toFixed(5)).join(',')}&activity_type=riding`);}catch(e){if(e.reauth){const e2=new Error('Da settembre 2026 Strava non permette più alle app personali di cercare i segmenti per zona. Funziona con i link dei percorsi Strava (strava.com/routes/…), e per Komoot e file con i segmenti del tuo archivio (tab 🟧 Segmenti: importa i preferiti o analizza qualche percorso Strava).');throw e2;}throw e;}
        for(const sg of j?.segments||[])found.set(sg.id,sg);}
    }
    /* tengo solo quelli che il percorso fa davvero, nella direzione giusta */
    const near=(ll,from,maxd)=>{let best=-1,bd=maxd;for(let i=from;i<n;i++){const d=hav(ll[0],ll[1],P[i][0],P[i][1]);if(d<bd){bd=d;best=i;}}return best;};
    const out=[];
    for(const sg of found.values()){
      if(!sg.start_latlng||!sg.end_latlng)continue;
      let i0=-1;for(let i=0;i<n;i++){if(hav(sg.start_latlng[0],sg.start_latlng[1],P[i][0],P[i][1])<60){i0=i;break;}}if(i0<0)continue;
      {const dS=i=>hav(sg.start_latlng[0],sg.start_latlng[1],P[i][0],P[i][1]);while(i0<n-1&&dS(i0+1)<=dS(i0))i0++;}
      /* fine: il punto vicino all'arrivo con la distanza più simile alla lunghezza del segmento */
      let i1=-1,bd=Infinity;for(let i=i0+1;i<n;i++){const L=dist[i]-dist[i0];if(L>sg.distance*1.4)break;if(hav(sg.end_latlng[0],sg.end_latlng[1],P[i][0],P[i][1])<60){const e=Math.abs(L-sg.distance);if(e<bd){bd=e;i1=i;}}}
      if(i1<0||bd>sg.distance*.25+50)continue;
      out.push({myTime:sg.myTime,pr:sg.pr,id:sg.id,name:sg.name,dist:sg.distance,grade:sg.avg_grade,elev:sg.elev_difference,cat:sg.climb_category||0,i0,i1,km0:dist[i0]/1000});
    }
    out.sort((x,y)=>x.km0-y.km0);S.SG.list=out;S.SG.for=R;
    if(R.routeId||R.actId) saSave(out.map(x=>({id:String(x.id),name:x.name,dist:x.dist,grade:x.grade,elev:x.elev,cat:x.cat,start:[P[x.i0][0],P[x.i0][1]],end:[P[x.i1][0],P[x.i1][1]],pts:thinPts(P.slice(x.i0,x.i1+1),25)}))).catch(()=>{});
  }catch(e){S.SG.err=e.message||'Errore';S.SG.reauth=!!e.reauth;}
  S.SG.busy=null;render();
}
function anSegOpen(id){
  const sg=S.SG.list?.find(x=>x.id==id),R=S.AN.parent||S.AN.route;if(!sg||!R)return;
  const cut=segs=>segs?segs.filter(([f,t])=>t>=sg.i0&&f<=sg.i1).map(([f,t,c])=>[Math.max(0,f-sg.i0),Math.min(t,sg.i1)-sg.i0,c]):undefined;
  S.AN.parent=R;S.AN.route={name:sg.name,src:R.src,link:R.link,seg:sg,pts:R.pts.slice(sg.i0,sg.i1+1),ksurf:cut(R.ksurf),kway:cut(R.kway),osurf:R.osurf?R.osurf.slice(sg.i0,sg.i1+1):undefined,oguess:R.oguess?R.oguess.slice(sg.i0,sg.i1+1):undefined,ocond:R.ocond?R.ocond.slice(sg.i0,sg.i1+1):undefined,oway:R.oway?R.oway.slice(sg.i0,sg.i1+1):undefined};
  S.AN.wx=null;S.D.csel=null;anRefresh();if(S.AN.useWx)setTimeout(anWeather,50);window.scrollTo({top:0,behavior:'smooth'});
  if(!S.SG.det[id]) sgApi('/segments/'+id).then(j=>{S.SG.det[id]={pr:j?.athlete_segment_stats?.pr_elapsed_time||null,prDate:j?.athlete_segment_stats?.pr_date||null,n:j?.athlete_segment_stats?.effort_count||0,kom:j?.xoms?.kom||null,qom:j?.xoms?.qom||null,count:j?.effort_count||null};S.D.html='';render();}).catch(()=>{S.SG.det[id]={};});
}
function anSegBack(){if(!S.AN.parent)return;S.AN.route=S.AN.parent;S.AN.parent=null;S.AN.wx=null;anRefresh();if(S.AN.useWx)setTimeout(anWeather,50);}
function anSegPanel(D){
  const A=S.AN,G=S.SG;
  if(A.route?.seg){const sg=A.route.seg,d=G.det[sg.id]?.wait?null:G.det[sg.id];
    return `<div class="panel sgcur"><div class="bar" style="margin:0"><span>🟧 Stai analizzando solo il segmento <b>${esc(sgNm(sg.id,sg.name))}</b>${A.parent?` (dal km ${nf1.format(sg.km0)} di “${esc(A.parent.name)}”)`:''}</span><span style="flex:1"></span>${/^\d+$/.test(sg.id)?`<a class="btn ghost" href="https://www.strava.com/segments/${sg.id}" target="_blank" rel="noopener">Apri su Strava ↗</a>`:''}${A.parent?'<button class="btn" data-act="sgback">← Torna al percorso intero</button>':''}</div>
      ${!/^\d+$/.test(sg.id)?'':d?`<p class="small" style="margin:6px 0 0">${d.pr?`Il tuo record: <b>${fmtClock(d.pr)}</b>${d.prDate?' ('+itDate(d.prDate)+')':''} · fatto ${d.n} ${d.n===1?'volta':'volte'}`:'Non l’hai ancora fatto (o Strava non lo dice)'}${d.kom?` · KOM ${esc(d.kom)}`:''}${d.qom?` · QOM ${esc(d.qom)}`:''} · stima qui sotto: <b>${fmtClock(D.est?.T||D.elapsed)}</b></p>`:'<p class="small" style="margin:6px 0 0">Leggo il tuo record da Strava…</p>'}</div>`;}
  const R=A.route,has=G.list&&G.for===R;
  let h=`<div class="panel"><div class="bar" style="margin:0 0 6px"><h3 style="margin:0">🟧 Segmenti Strava</h3><span style="flex:1"></span>${G.busy?`<span class="small">${esc(G.busy)}</span>`:`<button class="btn" data-act="sgfind">${has?'Cerca di nuovo':'Cerca i segmenti del percorso'}</button>`}</div>`;
  if(G.err) h+=`<p class="ferr">${esc(G.err)}</p>${G.reauth?'<p><a class="btn primary" href="/auth/start?force=1">🔄 Ricollega Strava (conferma tutti i permessi)</a></p>':''}`;
  if(!has) return h+'<p class="small">Trova i segmenti di Strava che il percorso attraversa: ne scegli uno e la pagina analizza solo quel tratto (profilo, pendenze, tempo stimato, piano).</p></div>';
  if(!G.list.length) return h+`<p class="small">${R.routeId?'Nessun segmento trovato lungo il percorso.':'Nessun segmento del tuo archivio passa da qui. Per Komoot e file uso solo i segmenti già salvati (tab 🟧 Segmenti).'}</p></div>`;
  const h0=S.D.hlr&&S.D.hlr.key===S.AN.route?S.D.hlr:null;
  h+=G.list.map((sg,i)=>{const on=!!h0&&h0.i0===sg.i0&&h0.i1===sg.i1,arc=S.SA.map.get(String(sg.id));
    return `<div class="sgrow ${on?'on':''}"><button class="sgmain" data-act="sghl" data-v="${i}"><span class="sgt">${arc?.star?'⭐ ':''}<b>${esc(sgNm(sg.id,sg.name))}</b>${sgCat(sg.cat)}${sg.pr===1?'<span class="sgb gold">🏆 Record</span>':''}</span>
      <span class="small">km ${nf1.format(sg.km0)} · ${nf2.format(sg.dist/1000)} km · ${nf1.format(sg.grade)}%${sg.elev?' · '+nf0.format(sg.elev)+' m':''}</span>${sg.myTime?`<span class="sgtm">tu: <b class="mono">${fmtClock(sg.myTime)}</b>${sg.pr>1?' · '+sg.pr+'° tempo':''}</span>`:''}</button>
      ${on?`<div class="sgdet"><div class="anrow sgbtns"><button class="btn primary" data-act="sgopen" data-id="${sg.id}">Analizza solo questo ›</button>${arc?`<button class="btn ghost ${arc.star?'on':''}" data-act="sgfav" data-id="${esc(String(sg.id))}">${arc.star?'⭐ Preferito':'☆ Preferito'}</button>`:''}${arc?`<button class="btn ghost" data-act="pl-seg" data-id="${esc(String(sg.id))}" title="Cambia nome" aria-label="Cambia nome">✎</button>`:''}<a class="btn ghost" href="https://www.strava.com/segments/${sg.id}" target="_blank" rel="noopener">Strava ↗</a></div></div>`:''}</div>`;}).join('');
  h+=`<p class="small">Strava fa vedere solo i segmenti più popolari di ogni zona, quindi potrebbe mancarne qualcuno.</p></div>`;
  return h;
}
/* ---------- mappa grande + pannello a lato (salite, segmenti, fondo, strade, grafici) ---------- */
try{S.D.mwTab='';S.D.mwPin=localStorage.getItem('ck_mwpin')!=='0';S.D.mwch=JSON.parse(localStorage.getItem('ck_mwch')||'null');S.D.mwov=localStorage.getItem('ck_mwov')==='1';}catch(e){S.D.mwPin=true;}
const MW_SEG='#0ea5e9',MW_CLIMB='#e5484d';
const mwKey=D=>D.id==='analisi'?S.AN.route:D.id;
const mwLand=()=>innerWidth<1000&&innerWidth>innerHeight&&innerHeight<560;/* telefono girato: mappa e pannello affiancati */
const mwWide=()=>innerWidth>=1000||mwLand();
function mwRange(D){const h=S.D.hlr;if(h&&h.key===mwKey(D))return h;
  const c=!h&&S.D.csel!=null?D.climbs?.[S.D.csel]:null;return c?{i0:c.i0,i1:c.i1,c:MW_CLIMB,gr:c.gr}:null;}
function mwFocus(D,i0,i1){const P=D.route?.filter(p=>p[3]>=i0&&p[3]<=i1);if(!P||P.length<2){S.D.mv=null;return;}mapDims();const v=mapFit({...D,route:P});if(v.z>14){v.z--;v.cx/=2;v.cy/=2;}S.D.mv=v;}
function mwZoomShow(){const z=document.querySelector('.mwbody .dzbar')||document.querySelector('.dzbar');if(!z)return;const box=z.closest('.mwin');if(box&&mwWide()){box.scrollTop=0;return;}z.scrollIntoView({behavior:'smooth',block:'center'});}
function mwShowMap(){if(mwWide())return;const m=document.querySelector('.dmap');if(!m)return;const r=m.getBoundingClientRect();if(r.bottom<60||r.top>innerHeight-60)m.scrollIntoView({behavior:'smooth',block:'start'});}
function mapWork(D,mapHtml,tabs){
  if(!mapHtml||!tabs.length) return mapHtml||'';
  {const K=[DS,SL,MS].find(x=>x.sel&&x.sel.id===D.id);if(K) return dsSelWork(D,mapHtml,K);}
  let cur=S.D.mwTab;if(!tabs.some(t=>t[0]===cur))cur=tabs[0][0];
  const T=tabs.find(t=>t[0]===cur),tb=on=>tabs.map(([k,l])=>`<button class="${on&&k===cur?'on':''}" data-act="mwtab" data-v="${k}">${l}</button>`).join('');
  if(!mwWide()){/* telefono: sotto la mappa solo i pulsanti; toccandone uno si apre la schermata mappa + sezione */
    const fs=!!S.D.mwFs;document.body.classList.toggle('mwfson',fs);
    if(!fs) return `<div class="mwork mwm"><div class="mwmap">${mapHtml}</div><div class="dtabs mwtabs">${tb(false)}</div></div>`;
    return `<div class="mwork mwfs"><div class="mwmap">${mapHtml}</div><div class="mwside"><div class="mwin" data-tab="${cur}"><div class="dtabs mwtabs"><button class="mwfsx" data-act="mwfsx" aria-label="Chiudi">✕ Chiudi</button>${tb(true)}</div><div class="mwbody">${T[2]()}</div></div></div></div>`;}
  if(S.D.mwFs)mwFs(false);
  return `<div class="mwork ${S.D.mwPin?'':'nopin'}"><div class="mwmap">${mapHtml}</div><div class="mwside"><div class="mwin" data-tab="${cur}"><div class="dtabs mwtabs">${tb(true)}<button class="mwpin ${S.D.mwPin?'on':''}" data-act="mwpin" title="${S.D.mwPin?'La mappa resta ferma in alto: tocca per lasciarla scorrere':'Tieni la mappa ferma in alto'}">📌</button></div><div class="mwbody">${T[2]()}</div></div></div></div>`;
}
function mwFs(on){S.D.mwFs=on;document.body.classList.toggle('mwfson',on);}
window.addEventListener('hashchange',()=>{if(S.D.mwFs)mwFs(false);});
function mwScroll(){const b=$main.querySelector('.mwin');return b?{t:b.dataset.tab,y:b.scrollTop}:null;}
/* dopo ogni disegno: su telefono le schede restano sotto la mappa fissa */
function mwAfter(sv){if(sv){const b=$main.querySelector('.mwin');if(b&&b.dataset.tab===sv.t)b.scrollTop=sv.y;}pinCharts();const w=$main.querySelector('.mwork'),m=w?.querySelector('.mwmap');if(m)w.style.setProperty('--mwh',(w.classList.contains('nopin')||mwWide()?0:m.offsetHeight)+'px');}
/* punto fissato: tocchi un grafico e quel punto resta segnato sulla mappa (e sui grafici) */
function pinAt(D){const p=S.D.pin;return p&&p.id===D.id&&p.si<D.n?p.si:null;}
function pinLabel(D,si){const A=D._a||{},t=A.t||[],v=(a,m=1)=>a&&a[si]!=null&&!Number.isNaN(Number(a[si]))?Number(a[si])*m:null;
  const w=v(A.w),hr=v(A.hr),sp=v(A.vel,3.6),al=v(A.alt),gr=v(A.grd),km=A.dist?A.dist[si]/1000:null;
  return [D.id==='analisi'?null:fmtClock((t[si]||0)-(t[0]||0)),km!=null?nf1.format(km)+' km':null,al!=null?nf0.format(al)+' m':null,gr!=null?(gr>=0?'+':'')+nf1.format(gr)+'%':null,
    D.id!=='analisi'&&w!=null?nf0.format(w)+' W':null,D.id!=='analisi'&&hr>0?nf0.format(hr)+' bpm':null,D.id!=='analisi'&&sp!=null?nf1.format(sp)+' km/h':null].filter(Boolean).join(' · ');}
function mapPinSvg(D,z,ox,oy){
  const si=pinAt(D),P=D.route;if(si==null||!P)return '';
  let lo=0,hi=P.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(P[m][3]<=si)lo=m;else hi=m-1;}
  const x=mX(P[lo][1],z)-ox,y=mY(P[lo][0],z)-oy,lb=pinLabel(D,si),wd=Math.round(lb.length*5.75+16),flip=x>MW-wd-30;
  return `<g class="mpin" style="cursor:pointer" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><title>Tocca per togliere il punto</title><path d="M0,0 C-3,-8 -11,-12 -11,-21 A11,11 0 1 1 11,-21 C11,-12 3,-8 0,0Z" fill="#e11d48" stroke="#fff" stroke-width="2.5"/><circle cy="-21" r="4.2" fill="#fff"/>
    <g transform="translate(${flip?-(wd+16):16},-34)"><rect x="0" y="-13" rx="6" height="22" width="${wd}" fill="#e11d48"/><text x="8" y="2.5" fill="#fff" font-size="12" font-weight="700" font-family="system-ui">${esc(lb)}</text></g></g>`;
}
function pinCharts(){
  $main.querySelectorAll('.dplot .xpin,.wkplot .xpin,.gapplot .xpin,.ddec .xpin,.crplot .xpin').forEach(x=>x.remove());
  const D0=S.D.cache.get(actIdFromHash());if(!D0)return;const si=pinAt(D0);if(si==null)return;
  $main.querySelectorAll('.ddec,.crplot').forEach(p=>{const z=S.D.zoom;if(z&&z.id===D0.id&&dView(D0)!==D0&&(si<z.i0||si>z.i1))return;const f=binF(binPlot(p),si);if(f==null)return;const i=document.createElement('i');i.className='xpin';i.style.left=(f*100)+'%';p.appendChild(i);});
  {const g=S.D.gapc,d=D0._a?.dist;if(g&&g.id===D0.id&&d&&d[si]<=g.Max)$main.querySelectorAll('.gapplot').forEach(p=>{const i=document.createElement('i');i.className='xpin';i.style.left=(d[si]/g.Max*100)+'%';p.appendChild(i);});}
  $main.querySelectorAll('.wkplot').forEach(p=>{const t=D0._a?.t;if(!t)return;const i=document.createElement('i');i.className='xpin';i.style.left=Math.min(100,(t[si]-t[0])/(+p.dataset.t||1)*100)+'%';p.appendChild(i);});
  const D=dView(D0);if(!D.bi?.length||si<D.bi[0]||(D!==D0&&si>S.D.zoom.i1))return;
  let a=0;while(a+1<D.bi.length&&D.bi[a+1]<=si)a++;
  const xs=D.x==='d'?D.xd:D.xt,f=(xs[a]-xs[0])/((xs[xs.length-1]-xs[0])||1);
  $main.querySelectorAll('.dplot').forEach(p=>{const i=document.createElement('i');i.className='xpin';i.style.left=(f*100)+'%';p.appendChild(i);});
}
function pinRedraw(){const D=S.D.cache.get(actIdFromHash()),svg=document.getElementById('dmapsvg');if(D&&svg){svg.innerHTML=mapInner(D);if(S.D.cur!=null)mapCursor(D,S.D.cur);}pinCharts();
  const b=document.querySelector('[data-act=dpinx]');if(b)b.style.display=S.D.pin?'':'none';}
$main.addEventListener('click',e=>{const pl=e.target.closest('.dplot');if(!pl||Date.now()-(S.D.dragT||0)<400||S.D.selMode)return;
  const D0=S.D.cache.get(actIdFromHash());if(!D0?.route||!D0._a)return;const D=dView(D0);
  const r=pl.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),xs=D.x==='d'?D.xd:D.xt,tg=xs[0]+f*((xs[xs.length-1]-xs[0])||1);
  let a=0,b=xs.length-1;while(a<b){const m=(a+b)>>1;if(xs[m]<tg)a=m+1;else b=m;}
  const si=D.bi[a];
  /* il punto resta finché non fai doppio tocco o premi Reset; per spostarlo trascinalo */
  if(pinAt(D0)!=null)return;S.D.pin={id:D0.id,si};pinRedraw();});
function dplotSi(pl,cx){const D0=S.D.cache.get(actIdFromHash());if(!D0?._a)return null;const D=dView(D0);
  const r=pl.getBoundingClientRect(),f=Math.max(0,Math.min(1,(cx-r.left)/r.width)),xs=D.x==='d'?D.xd:D.xt,tg=xs[0]+f*((xs[xs.length-1]-xs[0])||1);
  let a=0,b=xs.length-1;while(a<b){const m=(a+b)>>1;if(xs[m]<tg)a=m+1;else b=m;}return D.bi[a];}
/* trascina il punto (mouse o dito) */
let PDRAG=null,PTAP=null;
$main.addEventListener('pointerdown',e=>{const pl=e.target.closest?.('.dplot,.wkplot,.gapplot,.ddec,.crplot');if(!pl||!S.D.pin||S.D.selMode||e.button>0)return;const pin=pl.querySelector('.xpin');if(!pin)return;
  if(Math.abs(pin.getBoundingClientRect().left-e.clientX)>(e.pointerType==='mouse'?10:24))return;
  e.stopPropagation();e.preventDefault();try{pl.setPointerCapture(e.pointerId);}catch(x){}pl.style.touchAction='none';PDRAG={pl,id:e.pointerId,raf:0};},{capture:true});
$main.addEventListener('pointermove',e=>{const g=PDRAG;if(!g||e.pointerId!==g.id)return;e.preventDefault();
  const si=g.pl.classList.contains('wkplot')?wkAt({target:g.pl,clientX:e.clientX})?.si:g.pl.classList.contains('gapplot')?gapSi(g.pl,e.clientX):binPlot(g.pl)?binSi(g.pl,e.clientX):dplotSi(g.pl,e.clientX);if(si==null)return;S.D.pin={id:S.D.pin.id,si};
  if(!g.raf)g.raf=requestAnimationFrame(()=>{g.raf=0;pinRedraw();});},{capture:true});
const pdEnd=e=>{if(!PDRAG||e.pointerId!==PDRAG.id)return;PDRAG.pl.style.touchAction='';PDRAG=null;S.D.dragT=Date.now();pinRedraw();};
window.addEventListener('pointerup',pdEnd,true);window.addEventListener('pointercancel',pdEnd,true);
/* doppio tocco / doppio clic sul grafico: togli il punto */
$main.addEventListener('pointerup',e=>{const pl=e.target.closest?.('.dplot,.wkplot,.gapplot,.ddec,.crplot');if(!pl)return;const now=Date.now(),p=PTAP;PTAP={t:now,x:e.clientX,y:e.clientY};
  if(p&&now-p.t<350&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<30&&S.D.pin){PTAP=null;S.D.pin=null;S.D.dragT=now;pinRedraw();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.D.pin&&!S.D.full){S.D.pin=null;pinRedraw();}});
/* grafici nel pannello: ne scegli quanti vuoi */
function mwChAv(D){const V=dView(D);return [V,DCH.filter(([k])=>V.ser?.[k]?.some(v=>v!=null&&(k==='alt'||k==='tmp'||k==='grd'||v>0)))];}
function mwChSel(av){let s=S.D.mwch;if(!Array.isArray(s)){s=['alt','w','hr'];if(!av.some(a=>a[0]==='w'))s.splice(1,1,'spd');}return s.filter(k=>av.some(a=>a[0]===k));}
function mwCharts(D){
  if(route()==='uscita')D.x=S.D.x==='d'&&D.xd?'d':'t';
  const [V,av]=mwChAv(D);if(!av.length)return '<p class="small">Nessun grafico per questo percorso.</p>';
  const sel=mwChSel(av),all=sel.length===av.length,act=route()==='uscita'&&D._a;
  const tools=act?`<div class="mwtools">${`<button class="btn ghost ${S.D.selMode?'on':''}" data-act="dselm" title="Seleziona un tratto trascinando sui grafici">🔍 ${S.D.selMode?'Trascina sul grafico…':'Seleziona tratto'}</button>`}<button class="btn ghost" data-act="dpinx" style="${S.D.pin?'':'display:none'}">Reset punto</button><span style="flex:1"></span><div class="seg"><button class="${S.D.x!=='d'||!D.xd?'on':''}" data-act="dx" data-v="t">Tempo</button>${D.xd?`<button class="${S.D.x==='d'?'on':''}" data-act="dx" data-v="d">Distanza</button>`:''}</div></div>${dZoomBar(D,V)}`:'';
  return attBar(D)+tools+`<div class="tchips mwchips">${av.map(([k,l,u,c])=>`<button class="tchip ${sel.includes(k)?'on':''}" data-act="mwch" data-v="${k}"><i class="mwdot" style="background:${c}"></i>${l}</button>`).join('')}<button class="tchip" data-act="mwch" data-v="${all?'none':'all'}">${all?'Nessuno':'Tutti'}</button>${sel.length>1?`<span style="flex:1"></span><div class="seg"><button class="${S.D.mwov?'':'on'}" data-act="mwov" data-v="0">Separati</button><button class="${S.D.mwov?'on':''}" data-act="mwov" data-v="1">Sovrapposti</button></div>`:''}</div>`+
    (sel.length?`<div class="mwch ${S.D.selMode?'dselm':''}">${S.D.mwov&&sel.length>1?dchartOv(V,av.filter(([k])=>sel.includes(k))):av.filter(([k])=>sel.includes(k)).map(([k,l,u,c])=>dchart(V,k,l,u,c)).join('')}${xAxis(V)}</div>${act&&V!==D?dZoomStats(D,V):'<p class="small" style="margin-top:22px">Passa col dito o col mouse sui grafici: il punto si muove sulla mappa. <b>Tocca</b> un punto per fissarlo sulla mappa 📍; per toglierlo tocca il segnaposto sulla mappa (o ritocca lo stesso punto del grafico).</p>'}`:'<p class="small">Scegli sopra quali grafici vedere: anche più di uno.</p>');
}
/* record del segmento (solo quando serve: una richiesta a Strava per segmento) */
function sgDet(id){if(S.SG.det[id]||!/^\d+$/.test(id))return;S.SG.det[id]={wait:1};
  sgApi('/segments/'+id).then(j=>{S.SG.det[id]={pr:j?.athlete_segment_stats?.pr_elapsed_time||null,prDate:j?.athlete_segment_stats?.pr_date||null,n:j?.athlete_segment_stats?.effort_count||0,kom:j?.xoms?.kom||null,qom:j?.xoms?.qom||null,count:j?.effort_count||null,prAct:j?.athlete_pr_effort?.activity_id||null};S.D.html='';render();})
    .catch(()=>{S.SG.det[id]={};S.D.html='';render();});}
const sgCat=c=>c?` <span class="ccat">${c===5?'HC':'Cat '+(5-c)}</span>`:'';
/* traccia del segmento presa dalla tua uscita (con quota e distanza) */
function actSegPts(D,g){const s=D._s||{},L=s.location,A=s.altitude,Ds=s.distance;if(!L)return null;const o=[];
  for(let i=g.i0;i<=g.i1;i++){const l=L[i];if(Array.isArray(l)&&(l[0]||l[1]))o.push([l[0],l[1],A?.[i]??null,Ds?.[i]??null]);}return o.length>1?o:null;}
async function saStar(id,on){if(MS.map.has(id)){await dsMod(c=>{if(c[id])c[id].star=on;},MS);S.D.html='';render();return true;}const cur=(await S.db.doc('segarch/all').get()).data()?.items||{};if(!cur[id])return false;cur[id].star=on;await S.db.doc('segarch/all').set({items:cur});return true;}
async function actSegSave(D,g,star){
  const id=String(g.id),pts=actSegPts(D,g),o=S.SA.map.get(id);
  await saSave([{id,name:g.name,dist:g.dist,grade:g.grade,elev:g.elev!=null?Math.round(g.elev):null,cat:g.cat||0,start:pts?[pts[0][0],pts[0][1]]:g.start_ll,end:pts?[pts[pts.length-1][0],pts[pts.length-1][1]]:g.end_ll,pts:o?.pts?.length?null:pts?thinPts(pts,10):null}]);
  if(star!=null) await saStar(id,star);
}
function actSegOpen(D,g){
  const pts=actSegPts(D,g);if(!pts){flash('Quest’uscita non ha la traccia GPS del segmento.');return;}
  const sg={id:String(g.id),name:g.name,dist:g.dist,grade:g.grade,elev:g.elev,cat:g.cat||0,i0:0,i1:pts.length-1,km0:0};
  S.AN.loaded=true;S.AN.tab='analizza';S.AN.parent=null;S.AN.route={name:g.name,src:'attivita',seg:sg,pts};S.AN.wx=null;S.D.csel=null;S.D.hlr=null;S.D.zoom=null;
  location.hash='#analisi';anRefresh();anOSM().catch(()=>{});sgDet(sg.id);window.scrollTo({top:0});
}
/* scheda Segmenti della pagina attività: tempo, confronto col tuo record */
function actSegList(D){
  const L=D.segs||[];if(!L.length)return '<p class="small">Strava non ha segmenti in quest’uscita.</p>';
  const h0=S.D.hlr&&S.D.hlr.key===D.id?S.D.hlr:null,wkg=S.P.weight;
  const nPR=L.filter(g=>g.pr===1).length,nTop=L.filter(g=>g.pr>1).length;
  let h=`<p class="small sgsum">${L.length} ${L.length===1?'segmento':'segmenti'}${nPR?` · 🏆 ${nPR} ${nPR===1?'record':'record'}`:''}${nTop?` · ${nTop} tra i tuoi 3 tempi migliori`:''}<br>Tocca un segmento: lo vedi sulla mappa e lo confronti col tuo record.</p>`;
  h+=L.map((g,i)=>{const on=!!h0&&h0.i0===g.i0&&h0.i1===g.i1,d=S.SG.det[g.id]||{},best=g.prT||d.pr||null,cnt=g.cnt||d.n||null,bd=g.prD||d.prDate||null;
    const rec=g.pr===1||(best&&g.el<=best),gap=!rec&&best?g.el-best:null,arc=S.SA.map.get(String(g.id));
    const badge=g.pr===1?'<span class="sgb gold">🏆 Record</span>':g.pr===2?'<span class="sgb">🥈 2° tempo</span>':g.pr===3?'<span class="sgb">🥉 3° tempo</span>':'';
    const cmp=rec?`<span class="up">il tuo record${cnt>1?` su ${cnt} volte`:''}</span>`:gap!=null?`<span class="down">+${fmtClock(gap)}</span> <span class="muted">dal record ${fmtClock(best)}</span>`:on&&d.wait?'<span class="muted">leggo il tuo record…</span>':'';
    let det='';
    const st=D._a?.t&&g.i1>g.i0?segTimes(D._a,g.i0,Math.min(g.i1,D.n-1)):null,tm=S.segPause||!st?.mv?g.el:st.mv,pw=(D.hasW&&st?(S.segPause?st.w:st.wm):null)??g.w;
    if(on){const sp=g.dist/g.el*3.6,spd=g.dist/tm*3.6,vam=g.elev>20?g.elev/tm*3600:null,mx=Math.max(g.el,best||0);
      det=`<div class="sgdet" data-card="${D.id}|${g.i0}|${g.i1}"><div class="cgrid">
        <div><b>${fmtClock(tm)}</b><span>tempo</span></div>
        <div><b>${nf1.format(spd)} km/h</b><span>velocità media</span></div>
        ${st?segStopCells(st):''}
        ${pw?`<div><b>${g.wEst?'~':''}${nf0.format(pw)} W${wkg?` · ${nf2.format(pw/wkg)} W/kg`:''}</b><span>potenza media${g.wEst?' (stimata da Strava)':''}</span></div>`:''}
        ${g.hr?`<div><b>${nf0.format(g.hr)} bpm</b><span>FC media</span></div>`:''}${g.cad?`<div><b>${nf0.format(g.cad)} rpm</b><span>cadenza</span></div>`:''}
        ${vam?`<div><b>${nf0.format(vam)} m/h</b><span>VAM</span></div>`:''}${g.maxg!=null?`<div><b>${nf1.format(g.maxg)}%</b><span>pendenza max</span></div>`:''}</div>
        ${best?`<div class="sgcmp"><div><span>${dayLbl(D.date)}</span><i class="${rec?'rec':'cur'}" style="width:${(g.el/mx*100).toFixed(1)}%"></i><b>${fmtClock(g.el)}</b></div><div><span>Record</span><i style="width:${(best/mx*100).toFixed(1)}%"></i><b>${fmtClock(best)}${bd&&!rec?' · '+itDate(String(bd).slice(0,10)):''}</b></div></div>
          <p class="small" style="margin:4px 0 0">${rec?(g.pr===1?'🏆 '+(D.date===today()?'Oggi':'Quel giorno')+' hai fatto il tuo miglior tempo su questo segmento.':'Hai eguagliato il tuo record.'):`Ti sono mancati <b>${fmtClock(gap)}</b> (${nf1.format(gap/best*100)}% più lento): al record andavi a ${nf1.format(g.dist/best*3.6)} km/h, ${D.date===today()?'oggi':'il '+itDate(D.date)} a ${nf1.format(sp)}.`}${cnt?` Fatto ${cnt} ${cnt===1?'volta':'volte'} in tutto.`:''}</p>`
          :d.wait?'<p class="small">Leggo il tuo record da Strava…</p>':S.SG.det[g.id]?'<p class="small">Strava non mi dà il tuo record per questo segmento.</p>':''}
        ${d.kom?`<p class="small" style="margin:2px 0 0">KOM ${esc(d.kom)}${d.qom?' · QOM '+esc(d.qom):''}</p>`:''}
        <div class="anrow sgbtns"><button class="btn ghost" data-act="dzoomr" data-v="${i}">🔍 Analizza nei grafici</button><button class="btn ghost" data-act="sgan" data-v="${i}">Apri in Analisi</button>${segPBtn()}<button class="btn ghost" data-act="sgsave" data-v="${i}" ${arc?'disabled':''}>${arc?'✓ Nell’archivio':'💾 Salva'}</button><button class="btn ghost ${arc?.star?'on':''}" data-act="sgstar" data-v="${i}">${arc?.star?'⭐ Preferito':'☆ Preferito'}</button><button class="btn ghost" data-act="pl-seg" data-id="${esc(String(g.id))}" data-i="${i}" title="Cambia nome" aria-label="Cambia nome">✎</button><a class="btn ghost" href="https://www.strava.com/segments/${esc(String(g.id))}" target="_blank" rel="noopener">Strava ↗</a></div>${sgCmpBox(D,g)}${sgEffBox(D,g,i)}</div>`;
      const av=attPanel(`${D.id}|${g.i0}|${g.i1}`,best?{el:best,date:bd}:null,g.elev,g.dist,det,g);if(av)det=`<div class="sgdet" data-card="${D.id}|${g.i0}|${g.i1}">${av}${sgCmpBox(D,g)}${sgEffBox(D,g,i)}</div>`;}
    return `<div class="sgrow ${on?'on':''}"><button class="sgmain" data-act="sghl" data-v="${i}"><span class="sgt">${arc?.star?'⭐ ':''}<b>${esc(sgNm(g.id,g.name))}</b>${sgCat(g.cat)}${badge}${g.gps?'<span class="sgb">Dal GPS</span>':''}</span>
      <span class="small">${g.km0!=null?'km '+nf1.format(g.km0)+' · ':''}${nf2.format((g.dist||0)/1000)} km · ${nf1.format(g.grade||0)}%${g.elev>0?' · '+nf0.format(g.elev)+' m':''}</span>
      ${(()=>{const hd=`<span class="sgtm"><b class="mono">${fmtClock(tm)}</b> ${cmp}</span>`;return on?attHead(`${D.id}|${g.i0}|${g.i1}`,best,hd):hd;})()}</button>${det}</div>`;}).join('');
  return h;
}
/* ---------- tutti i tuoi passaggi su un segmento (Strava a pagamento) e confronto tra due uscite ---------- */
S.SG.eff={};S.SG.effBike='';S.SG.effSort='date';S.SG.effAll=false;S.SG.cmp=null;S.SG.cmpM=['v','w','grd','cad'];
async function sgEffLoad(id){
  const E=S.SG.eff;if(E[id]?.list||E[id]?.wait)return;E[id]={wait:1};S.D.html='';render();
  try{const out=[];for(let pg=1;pg<=10;pg++){const j=await sgApi(`/segment_efforts?segment_id=${id}&per_page=200&page=${pg}`);if(!Array.isArray(j)||!j.length)break;out.push(...j);if(j.length<200)break;}
    E[id]={list:out.map(e=>({eid:String(e.id),act:String(e.activity?.id??''),el:e.elapsed_time,mv:e.moving_time,date:String(e.start_date_local||e.start_date||''),start:e.start_date,w:e.average_watts,wEst:e.device_watts===false,hr:e.average_heartrate}))};}
  catch(e){E[id]={err:/402|payment|subscri/i.test(e.message)?'Strava dà l’elenco dei passaggi solo con l’abbonamento a pagamento.':e.message||'Errore',reauth:!!e.reauth};}
  S.D.html='';render();
}
/* bici di ogni uscita: se la pagina è stata aperta direttamente, leggo la mappa uscita→bici salvata */
function effGearLoad(){if(S.G.map||S.G.mapLoading||!S.db)return;S.G.mapLoading=1;
  S.db.doc('gearmap/all').get().then(d=>{if(!S.G.map){const v=d.exists?d.data():null;S.G.map=new Map(Object.entries(v?.items||{}));S.G.meta=v?{complete:v.complete,syncedAt:v.syncedAt,all:v.all}:null;}}).catch(()=>{}).finally(()=>{S.G.mapLoading=0;S.D.html='';render();});}
function effBike(e){const it=actItem(e.act);if(!it)return null;const b=typeof rideBikeAny==='function'?rideBikeAny(it):null;return b||'-';}
/* tutto quello che serve per scrivere la bici di un'uscita, anche aprendo la pagina direttamente: elenco attività, mappa uscita→bici, uscite di ogni bici */
function bikeNeed(){
  if(!S.db)return;const again=()=>{S.D.html='';render();};
  if(!S.A.map&&!S.A.loading)loadActs().then(again).catch(()=>{});
  effGearLoad();
  S.bikes.forEach(b=>{if(!S.rides[b.id]&&!S.cacheLoading[b.id])loadCache(b.id).then(again).catch(()=>{});});
}
const effBikeName=b=>b==null?'Uscita non in elenco':b==='-'?'Senza bici':bikeName(b);
/* l'uscita di oggi: stesso id attività e stessa partenza */
const effIsToday=(D,g,e)=>e.act===String(D.id)&&(!g.start||!e.start||Math.abs(Date.parse(e.start)-Date.parse(g.start))<15000);
/* campioni del segmento per distanza: tempo ai bordi (N+1), valori medi per tratto (N) */
function sgSample(s,i0,i1,N=100){
  const t=s.time,d=s.distance,L=s.location,n=t?.length||0;if(!n||i1<=i0)return null;i1=Math.min(i1,n-1);
  const d0=d?+d[i0]:0,len=d?(+d[i1]-d0):(i1-i0);if(!(len>0))return null;
  const ti=[0],sum={w:[],hr:[],cad:[],alt:[]},cnt=[],ll=[];for(let b=0;b<N;b++){cnt.push(0);for(const k in sum)sum[k].push(0);ll.push(null);}
  const src={w:s.watts,hr:s.heart_rate,cad:s.cadence,alt:s.altitude},cntK={w:[...cnt],hr:[...cnt],cad:[...cnt],alt:[...cnt]};
  let j=i0;
  for(let b=1;b<=N;b++){const tg=d0+len*b/N;while(j<i1&&(d?+d[j+1]:j+1)<tg)j++;const a=j,c=Math.min(j+1,i1),da=d?+d[a]:a,dc=d?+d[c]:c,fr=dc>da?Math.max(0,Math.min(1,(tg-da)/(dc-da))):0;ti.push(t[a]-t[i0]+fr*(t[c]-t[a]));}
  for(let i=i0;i<=i1;i++){const b=Math.max(0,Math.min(N-1,Math.floor(((d?+d[i]:i)-d0)/len*N)));if(!ll[b]&&Array.isArray(L?.[i]))ll[b]=L[i];
    for(const k in src){const v=src[k]?.[i];if(v==null||Number.isNaN(+v)||((k==='hr'||k==='cad')&&!(v>0)))continue;sum[k][b]+=+v;cntK[k][b]++;}}
  const o={N,len,t:ti,T:ti[N],ll,v:[]};for(const k in src)o[k]=src[k]?sum[k].map((x,b)=>cntK[k][b]?x/cntK[k][b]:null):null;
  for(let b=0;b<N;b++){const dt=ti[b+1]-ti[b];o.v.push(dt>0?len/N/dt*3.6:null);}
  for(let b=1;b<N;b++)if(!o.ll[b])o.ll[b]=o.ll[b-1];
  if(o.alt){const al=o.alt.map((v,b)=>v??o.alt.slice(0,b).reverse().find(x=>x!=null)??null),seg=len/N;
    o.grd=al.map((v,b)=>{const p=al[Math.max(0,b-2)],q=al[Math.min(N-1,b+2)],n2=Math.min(N-1,b+2)-Math.max(0,b-2);return p!=null&&q!=null&&n2?Math.max(-30,Math.min(30,(q-p)/(n2*seg)*100)):null;});}
  return o;
}
async function sgCmpLoad(D,g,e){
  const key=g.id+'|'+e.eid;S.SG.cmp={key,seg:g.id,e,wait:1};S.D.html='';render();
  try{
    const ST=['time','distance','location','altitude','velocity_smooth','heart_rate','cadence','watts'];
    let s;try{s=await strava('get_activity_streams',{activity_id:e.act,streams:ST});}catch(x){if(isRate(x))throw x;s=await strava('get_activity_streams',{activity_id:e.act,streams:ST,resolution:4000});}
    const perf=await strava('get_activity_performance',{activity_id:e.act});
    const t=s?.time;if(!t?.length)throw new Error('Strava non ha i dati secondo per secondo di quell’uscita.');
    /* il passaggio giusto in quell'uscita (se lo stesso segmento è stato fatto più volte: stessa partenza o tempo più simile) */
    const cand=(perf?.segs||[]).filter(x=>String(x.id)===String(g.id));
    const ef=cand.sort((p,q)=>(e.start?Math.abs(Date.parse(p.start)-Date.parse(e.start)):Math.abs(p.el-e.el))-(e.start?Math.abs(Date.parse(q.start)-Date.parse(e.start)):Math.abs(q.el-e.el)))[0]||e;
    const T0=Date.parse(perf?.start),st=ef.start||e.start,el=ef.el||e.el;
    const ti=x=>{let lo=0,hi=t.length-1;while(lo<hi){const m=(lo+hi)>>1;if(t[m]<x)lo=m+1;else hi=m;}return lo;};
    let i0,i1;if(isFinite(T0)&&st){const o=(Date.parse(st)-T0)/1000;i0=ti(t[0]+o);i1=ti(t[0]+o+el);}else{i0=ef.si;i1=ef.ei;}
    const a=sgSample(D._s,g.i0,g.i1),b=sgSample(s,i0,i1);if(!a||!b)throw new Error('Non riesco a ritagliare il segmento da quell’uscita.');
    S.SG.cmp={key,seg:g.id,e:{...e,el:el||e.el},a,b};
    /* sospensioni dal FIT del Karoo (se c'è), senza far aspettare il confronto */
    Promise.all([cmpSusp(D.id,D._s?.time,g.i0,a),cmpSusp(e.act,t,i0,b)]).then(r=>{if(r.some(Boolean)&&S.SG.cmp?.key===key){S.D.html='';render();}});
  }catch(x){S.SG.cmp={key,seg:g.id,e,err:isRate(x)?'Strava ha chiesto una pausa: riprova tra qualche minuto.':x.message||'Errore'};}
  S.D.html='';render();
}
/* elenco dei passaggi con filtro bici, grafico dei tempi e ⚔️ */
function sgEffBox(D,g,i){
  const E=S.SG.eff[g.id],d=S.SG.det[g.id]||{},best=g.prT||d.pr,prAct=g.prAct||d.prAct;
  const quick=g.pr!==1&&prAct&&String(prAct)!==String(D.id)?`<button class="btn ghost" data-act="sgcmp" data-v="${i}" data-e="pr">⚔️ Confronta col record</button>`:'';
  if(!E)return `<div class="anrow sgbtns">${quick}<button class="btn ghost" data-act="sgeff" data-v="${i}">📜 Tutti i tuoi passaggi${g.cnt||d.n?' ('+(g.cnt||d.n)+')':''}</button></div>`;
  if(E.wait)return `<div class="anrow sgbtns">${quick}</div><p class="small">Leggo da Strava tutti i tuoi passaggi…</p>`;
  if(E.err)return `<div class="anrow sgbtns">${quick}</div><p class="ferr">${esc(E.err)}</p>${E.reauth?'<p><a class="btn primary" href="/auth/start?force=1">🔄 Ricollega Strava (conferma tutti i permessi)</a></p>':''}`;
  bikeNeed();
  const cs=attCs(),L=E.list.map(e=>({...e,el0:e.el,el:S.segPause||!e.mv?e.el:e.mv,bk:effBike(e)})),abs=Math.min(...L.map(e=>e.el)),bikes=new Map();L.forEach(e=>bikes.set(e.bk,(bikes.get(e.bk)||0)+1));
  const fb=S.SG.effBike&&bikes.has(S.SG.effBike)?S.SG.effBike:'';
  let F=L.filter(e=>!fb||e.bk===fb);F.sort(S.SG.effSort==='time'?(p,q)=>p.el-q.el:(p,q)=>q.date.localeCompare(p.date));
  const cur=S.SG.cmp?.seg===g.id?S.SG.cmp.e?.eid:null,fbest=F.length?Math.min(...F.map(e=>e.el)):null;
  /* grafico: un punto per passaggio, in alto i più veloci */
  let ch='';if(F.length>1){const W=400,H=130,px=30,py=12,ds=F.map(e=>Date.parse(e.date)),x0=Math.min(...ds),x1=Math.max(...ds),y0=Math.min(...F.map(e=>e.el)),y1=Math.max(...F.map(e=>e.el));
    const X=t=>px+(x1>x0?(t-x0)/(x1-x0):.5)*(W-px-8),Y=v=>py+(y1>y0?(v-y0)/(y1-y0):.5)*(H-2*py);
    const yrs=[];for(let y=new Date(x0).getFullYear()+1;y<=new Date(x1).getFullYear();y++)yrs.push(y);
    ch=`<div class="effch"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="I tuoi tempi nel tempo">${yrs.map(y=>{const x=X(Date.parse(y+'-01-01'));return `<line x1="${x}" x2="${x}" y1="${py-6}" y2="${H-py+4}" class="dgl"/><text x="${x+3}" y="${H-2}" class="effax">${y}</text>`;}).join('')}
      <text x="0" y="${py+4}" class="effax">${fmtClock(y0)}</text><text x="0" y="${H-py}" class="effax">${fmtClock(y1)}</text>
      ${F.map(e=>{const tod=effIsToday(D,g,e),bs=e.el===abs,on=e.eid===cur;return `<circle cx="${X(Date.parse(e.date)).toFixed(1)}" cy="${Y(e.el).toFixed(1)}" r="${tod||on||bs?6:4}" class="effpt ${tod?'tod':''} ${bs?'best':''} ${on?'on':''}" ${tod?'':`data-act="sgcmp" data-v="${i}" data-e="${esc(e.eid)}"`}><title>${itDate(e.date.slice(0,10))} · ${fmtClock(e.el)}${tod?' (questa uscita)':''}</title></circle>`;}).join('')}</svg>
      <div class="small effleg"><span><i class="effpt tod"></i>${dayLbl(D.date).toLowerCase()}</span><span><i class="effpt best"></i>record</span><span><i class="effpt on"></i>a confronto</span><span>più in alto = più veloce · tocca un punto per confrontare</span></div></div>`;}
  const rows=(S.SG.effAll?F:F.slice(0,15)).map(e=>{const tod=effIsToday(D,g,e),gap=e.el-abs,on=e.eid===cur;
    return `<div class="effrow ${tod?'tod':''} ${on||S.av?.j.eid===e.eid?'on':''}"><div class="attb" data-att="s" data-id="${esc(e.act)}" data-seg="${esc(String(g.id))}" data-el="${e.el0}" data-start="${esc(e.start||'')}" data-eid="${esc(e.eid)}" data-date="${esc(e.date.slice(0,10))}" data-name="${esc(sgNm(g.id,g.name))}"><span class="mono"><b>${fmtClock(e.el)}</b></span> ${gap>0?`<span class="down">+${fmtClock(gap)}</span>`:'<span class="sgb gold">🏆 Record</span>'} <b>${nf1.format(g.dist/e.el*3.6)} km/h</b> ›${tod?` <span class="sgb">${dayLbl(D.date).toLowerCase()}</span>`:''}
      <div class="small">${itDate(e.date.slice(0,10))}${e.w?` · ${e.wEst?'~':''}${nf0.format(e.w)} W`:''}${e.hr?` · ${nf0.format(e.hr)} bpm`:''}${kgTxt(e.date.slice(0,10))?' · '+kgTxt(e.date.slice(0,10)):''} · ${esc(effBikeName(e.bk))}</div>${e.mv?`<div class="small">${segNoPed({el:e.el0,mv:Math.min(e.mv,e.el0),cs:cs[e.eid]??null})}</div>`:''}</div>
      ${tod?'':`<button class="btn ghost ${on?'on':''}" data-act="sgcmp" data-v="${i}" data-e="${esc(e.eid)}" title="Confronta ${dayLbl(D.date).toLowerCase()} con questo passaggio">⚔️ Confronta</button>`}</div>`;}).join('');
  return `<div class="effbox"><div class="anrow" style="margin-bottom:6px"><span class="small">tocca un passaggio per vederlo</span></div><div class="efftop"><b>📜 I tuoi passaggi</b><span class="small">${F.length}${fb?' di '+L.length:''}${fbest&&fb?` · meglio con questa bici: ${fmtClock(fbest)}`:''}</span></div>
    <div class="anrow" style="margin:6px 0"><select class="sel" data-chg="sgbike" aria-label="Filtra per bici"><option value="">🚲 Tutte le bici</option>${[...bikes].map(([b,n])=>`<option value="${esc(b)}" ${b===fb?'selected':''}>${esc(effBikeName(b))} (${n})</option>`).join('')}</select>
    <div class="seg mini"><button class="${S.SG.effSort!=='time'?'on':''}" data-act="sgsort" data-v="date">Più recenti</button><button class="${S.SG.effSort==='time'?'on':''}" data-act="sgsort" data-v="time">Più veloci</button></div></div>
    ${ch}${rows}${F.length>15?`<button class="linkbtn" data-act="sgall">${S.SG.effAll?'Mostra meno':`Mostra tutti (${F.length})`}</button>`:''}</div>`;
}
/* sospensioni nel confronto: stato di forcella e ammortizzatore lungo il segmento (solo se il file del Karoo le ha) */
async function cmpSusp(id,t,i0,o){
  try{const kid=axsKid(id);if(!kid||!t?.length)return false;
    let X=S.AXS[kid]?.x;if(!X){if(S.AXS[kid]?.err)return false;X=parseAxs(await ivFile(kid));S.AXS[kid]={x:X};}
    const st=X.start;if(st==null)return false;let got=false;
    for(const [k,f] of [['front_suspension','fs'],['rear_suspension','rs']]){
      const P=(X.dev[k]||[]).filter(x=>x[0]!=null&&x[1]!=null).sort((p,q)=>p[0]-q[0]);if(!P.length)continue;
      const base=st+(t[i0]-t[0]),arr=[];
      for(let b=0;b<o.N;b++){const ts=base+(o.t[b]+o.t[b+1])/2;let lo=0,hi=P.length-1;if(ts<P[0][0]){arr.push(null);continue;}while(lo<hi){const m=(lo+hi+1)>>1;if(P[m][0]<=ts)lo=m;else hi=m-1;}arr.push(P[lo][1]);}
      if(arr.some(v=>v!=null)){o[f]=arr;got=true;}
    }
    return got;
  }catch(e){return false;}
}
const SUSPL={};/* codici del Karoo → nome (da completare con le prime uscite vere) */
const suspLbl=v=>SUSPL[v]||'stato '+v,SUSPC=['#16a34a','#eab308','#e5484d','#0ea5e9','#a855f7','#64748b'];
function cmpSuspBox(a,b,lbB,now){
  const rows=[['fs','Forcella'],['rs','Ammortizzatore']].filter(([f])=>a[f]||b[f]);if(!rows.length)return '';
  const codes=[...new Set(rows.flatMap(([f])=>[...(a[f]||[]),...(b[f]||[])]).filter(v=>v!=null))].sort((x,y)=>x-y),col=v=>SUSPC[codes.indexOf(v)%SUSPC.length];
  const strip=(arr,N)=>`<div class="susps">${arr.map(v=>`<i style="width:${(100/N).toFixed(3)}%;background:${v==null?'transparent':col(v)}"></i>`).join('')}</div>`;
  const pct=arr=>{const c={},n=arr.filter(v=>v!=null).length;arr.forEach(v=>{if(v!=null)c[v]=(c[v]||0)+1;});return Object.keys(c).sort((x,y)=>x-y).map(v=>`<span><i style="background:${col(+v)}"></i>${esc(suspLbl(v))} ${Math.round(c[v]/n*100)}%</span>`).join('');};
  return `<h4 class="ansub" style="margin-top:14px">🔒 Sospensioni</h4>`+rows.map(([f,l])=>`<div class="suspr"><b>${l}</b>${[[a,now,'cmpa'],[b,lbB,'cmpb']].map(([o,n,c])=>o[f]?`<div class="suspl"><span class="${c}">${esc(n)}</span>${strip(o[f],o.N)}<div class="glegend small">${pct(o[f])}</div></div>`:'').join('')}</div>`).join('');
}
/* confronto: distacco metro per metro, grafici sovrapposti, parziali */
const CMPM=[['v','Velocità','km/h'],['w','Potenza','W'],['grd','Pendenza','%'],['hr','FC','bpm'],['cad','Cadenza','rpm'],['alt','Quota','m']];
function sgCmpBox(D,g){
  const C=S.SG.cmp;if(!C||C.seg!==g.id)return '';
  bikeNeed();
  const now=dayLbl(D.date),low=now.toLowerCase();
  const lbl=e=>e.eid==='pr'?'il tuo record':`${itDate(String(e.date||'').slice(0,10))}`,bk=C.e.eid==='pr'?'':(()=>{const b=effBike(C.e);return b?' · '+effBikeName(b):'';})();
  const head=`<div class="cmphd"><b>⚔️ ${now} contro ${esc(lbl(C.e))}${esc(bk)}</b><button class="btn ghost" data-act="sgcmpx" aria-label="Chiudi il confronto">✕</button></div>`;
  if(C.wait)return `<div class="cmpbox">${head}<p class="small">Scarico l’altra uscita da Strava…</p></div>`;
  if(C.err)return `<div class="cmpbox">${head}<p class="ferr">${esc(C.err)}</p></div>`;
  const a=C.a,b=C.b,N=a.N,diff=a.T-b.T,gap=a.t.map((x,k)=>b.t[k]-x);/* >0: oggi sei avanti */
  const W=400,H=110,mx=Math.max(5,...gap.map(Math.abs)),Y=v=>H/2-v/mx*(H/2-8),X=k=>k/N*W;
  const pts=gap.map((v,k)=>`${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const gsvg=`<div class="cmpplot" data-k="gap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="cpu"><rect x="0" y="0" width="${W}" height="${H/2}"/></clipPath><clipPath id="cpd"><rect x="0" y="${H/2}" width="${W}" height="${H/2}"/></clipPath></defs>
    <polygon points="0,${H/2} ${pts} ${W},${H/2}" fill="#16a34a" fill-opacity=".25" clip-path="url(#cpu)"/><polygon points="0,${H/2} ${pts} ${W},${H/2}" fill="#e5484d" fill-opacity=".25" clip-path="url(#cpd)"/>
    <line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" class="davg"/><polyline points="${pts}" fill="none" stroke="var(--ink)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
    <span class="yl" style="top:6%">+${fmtClock(mx)}</span><span class="yl" style="top:94%">−${fmtClock(mx)}</span><i class="xh"></i><b class="xv"></b></div>`;
  const met=CMPM.filter(([k])=>a[k]?.some(v=>v!=null)||b[k]?.some(v=>v!=null)),sel=S.SG.cmpM.filter(k=>met.some(m=>m[0]===k));
  const mplot=([k,l,u])=>{const va=a[k]||[],vb=b[k]||[],all=[...va,...vb].filter(v=>v!=null);let lo=Math.min(...all),hi=Math.max(...all);if(hi-lo<1)hi=lo+1;const pad=(hi-lo)*.08;lo-=pad;hi+=pad;
    const Yv=v=>H-(v-lo)/(hi-lo)*H,line=arr=>arr.map((v,k2)=>v==null?null:`${((k2+.5)/N*W).toFixed(1)},${Yv(v).toFixed(1)}`).filter(Boolean).join(' ');
    const av=arr=>{const x=arr.filter(v=>v!=null);return x.length?x.reduce((p,q)=>p+q,0)/x.length:null;},fa=av(va),fb2=av(vb);
    return `<div class="dch"><div class="dch-h"><b>${l}</b><span class="dch-avg"><span class="cmpa">${low} ${fa!=null?dFmt(k==='v'?'spd':k,fa):'—'}</span> · <span class="cmpb">altra ${fb2!=null?dFmt(k==='v'?'spd':k,fb2):b[k]?'—':'non misurata'}</span> ${u}</span></div>
      <div class="cmpplot" data-k="${k}" data-u="${u}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line(vb)}" fill="none" stroke="#a855f7" stroke-width="2" stroke-dasharray="5 3" vector-effect="non-scaling-stroke"/><polyline points="${line(va)}" fill="none" stroke="#0ea5e9" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>
      <span class="yl" style="top:8%">${dFmt(k==='v'?'spd':k,hi-pad)}</span><span class="yl" style="top:92%">${dFmt(k==='v'?'spd':k,lo+pad)}</span><i class="xh"></i><b class="xv"></b></div></div>`;};
  /* parziali: 10 pezzi uguali */
  const P=10,sp=[];for(let q=0;q<P;q++){const k0=Math.round(q*N/P),k1=Math.round((q+1)*N/P),ta=a.t[k1]-a.t[k0],tb=b.t[k1]-b.t[k0],avg=(arr)=>{if(!arr)return null;const x=arr.slice(k0,k1).filter(v=>v!=null);return x.length?x.reduce((p,r)=>p+r,0)/x.length:null;};const al=a.alt||b.alt,g0=al?.[k0]??null,g1=al?.[Math.min(N-1,k1)]??null;sp.push({m0:a.len*q/P,m1:a.len*(q+1)/P,ta,tb,cum:b.t[k1]-a.t[k1],wa:avg(a.w),wb:avg(b.w),g:g0!=null&&g1!=null?(g1-g0)/(a.len/P)*100:null});}
  const fm=m=>m>=1000?nf1.format(m/1000)+' km':nf0.format(m)+' m',sg=v=>(v>0?'−':v<0?'+':'±')+fmtClock(Math.abs(v));
  return `<div class="cmpbox">${head}
    <div class="cmpsum"><div><span class="cmpa">● ${now}</span><b class="mono">${fmtClock(a.T)}</b></div><div><span class="cmpb">● ${esc(lbl(C.e))}</span><b class="mono">${fmtClock(b.T)}</b></div><div><span>Differenza</span><b class="mono ${diff>0?'down':diff<0?'up':''}">${diff>0?'+':diff<0?'−':'±'}${fmtClock(Math.abs(diff))}</b></div></div>
    <p class="small" style="margin:4px 0">${diff>0?`${now==='Oggi'?now:'Il '+now} sei arrivato ${fmtClock(diff)} dopo.`:diff<0?`${now==='Oggi'?now:'Il '+now} sei arrivato ${fmtClock(-diff)} prima.`:'Stesso tempo.'} Sul grafico qui sotto: <b style="color:#16a34a">sopra la linea sei avanti</b>, <b style="color:var(--bad)">sotto sei indietro</b>. Passa col dito: vedi sulla mappa dove eravate tutti e due nello stesso istante.</p>
    <h4 class="ansub">Distacco metro per metro</h4><div class="cmpinfo small">Passa o tocca sui grafici per vedere i valori.</div>${gsvg}<div class="dxax cmpax"><span style="left:0">0</span><span style="left:50%">${fm(a.len/2)}</span><span style="left:100%;transform:translateX(-100%)">${fm(a.len)}</span></div>
    <div class="tchips mwchips" style="margin-top:26px">${met.map(([k,l])=>`<button class="tchip ${sel.includes(k)?'on':''}" data-act="sgcm" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="cmpleg small"><span><i style="background:#0ea5e9"></i>${low}</span><span><i class="dash"></i>${esc(lbl(C.e))}</span></div>
    ${met.filter(([k])=>sel.includes(k)).map(mplot).join('')}${cmpSuspBox(a,b,lbl(C.e),now)}
    <h4 class="ansub" style="margin-top:14px">Parziali</h4><div class="tscroll"><table class="t cmptab"><tr><th>Tratto</th><th>${now}</th><th>Altra</th><th>Δ</th><th>Distacco</th><th>Pend.</th>${a.w||b.w?'<th>W oggi / altra</th>':''}</tr>
    ${sp.map(r=>{const dd=r.ta-r.tb;return `<tr><td class="mono">${fm(r.m0)}–${fm(r.m1)}</td><td class="mono">${fmtClock(r.ta)}</td><td class="mono">${fmtClock(r.tb)}</td><td class="mono ${dd>0.5?'down':dd<-0.5?'up':''}">${dd>0?'+':dd<0?'−':'±'}${fmtClock(Math.abs(dd))}</td><td class="mono ${r.cum>0?'up':r.cum<0?'down':''}">${sg(r.cum)}</td><td class="mono">${r.g!=null?nf1.format(r.g)+'%':'—'}</td>${a.w||b.w?`<td class="mono">${r.wa!=null?nf0.format(r.wa):'—'} / ${r.wb!=null?nf0.format(r.wb):'—'}</td>`:''}</tr>`;}).join('')}</table></div>
    <p class="small">Δ = quanto ci hai messo in più (+) o in meno (−) in quel pezzo. Distacco = come stavi a fine pezzo: − avanti, + indietro.</p></div>`;
}
/* cursore sui grafici del confronto + i due puntini sulla mappa (oggi e “fantasma”) */
function cmpHover(e){
  const pl=e.target.closest('.cmpplot');if(!pl)return false;const C=S.SG.cmp,D=S.D.cache.get(actIdFromHash());if(!C?.a||!D)return true;
  const a=C.a,b=C.b,N=a.N,r=pl.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),k=Math.min(N-1,Math.floor(f*N)),kk=Math.round(f*N);
  const ta=a.t[kk];let kb=0;while(kb<N&&b.t[kb+1]<=ta)kb++;const gm=(kb+(b.t[kb+1]>b.t[kb]?(ta-b.t[kb])/(b.t[kb+1]-b.t[kb]):0))/N*a.len-f*a.len;/* metri di vantaggio dell'altra */
  const gs=b.t[kk]-a.t[kk];
  $main.querySelectorAll('.cmpplot').forEach(p=>{const xh=p.querySelector('.xh');xh.style.left=(f*100)+'%';xh.style.display='block';});
  const box=$main.querySelector('.cmpinfo');if(box){const parts=CMPM.filter(([K])=>(a[K]||b[K])&&S.SG.cmpM.includes(K)).map(([K,l,u])=>`${l} <span class="cmpa">${dFmt(K==='v'?'spd':K,a[K]?.[k])}</span> / <span class="cmpb">${dFmt(K==='v'?'spd':K,b[K]?.[k])}</span> ${u}`);
    box.innerHTML=`<b>${nf0.format(f*a.len)} m</b> · ${gs>=0?'<span class="up">avanti</span>':'<span class="down">indietro</span>'} di <b>${fmtClock(Math.abs(gs))}</b>${Math.abs(gm)>=1?` (${nf0.format(Math.abs(gm))} m)`:''}${parts.length?'<br>'+parts.join(' · '):''}`;}
  const svg=document.getElementById('dmapsvg');if(svg&&D.route){const v=mapView(D),pt=ll=>ll?[mX(ll[1],v.z)-(v.cx-MW/2),mY(ll[0],v.z)-(v.cy-MH/2)]:null;
    let g=svg.querySelector('#cmpdots');if(!g){g=document.createElementNS('http://www.w3.org/2000/svg','g');g.id='cmpdots';svg.appendChild(g);}
    const pa=pt(a.ll[Math.min(N-1,kk)]),pb=pt(b.ll[Math.min(N-1,kb)]);
    g.innerHTML=(pb?`<circle cx="${pb[0].toFixed(1)}" cy="${pb[1].toFixed(1)}" r="8" fill="#a855f7" stroke="#fff" stroke-width="3"/>`:'')+(pa?`<circle cx="${pa[0].toFixed(1)}" cy="${pa[1].toFixed(1)}" r="8" fill="#0ea5e9" stroke="#fff" stroke-width="3"/>`:'');
    cmpLabel(svg,g,a,b,N,kk,k,f,gs,gm,pt,pa,pb);}
  return true;
}
/* etichetta sulla mappa vicino ai puntini: messa dove copre meno il percorso, i puntini e i pulsanti */
function cmpLabel(svg,g,a,b,N,kk,k,f,gs,gm,pt,pa,pb){
  const P=pa||pb;if(!P)return;
  const ln=[`<tspan font-weight="700">${nf0.format(f*a.len)} m</tspan> · <tspan font-weight="700" fill="${gs>=0?'#16a34a':'#e5484d'}">${gs>=0?'avanti':'indietro'} ${fmtClock(Math.abs(gs))}</tspan>${Math.abs(gm)>=1?` (${nf0.format(Math.abs(gm))} m)`:''}`,
    ...CMPM.filter(([K])=>(a[K]||b[K])&&S.SG.cmpM.includes(K)).map(([K,l,u])=>`${l} <tspan fill="#0ea5e9" font-weight="700">${dFmt(K==='v'?'spd':K,a[K]?.[k])}</tspan> / <tspan fill="#a855f7" font-weight="700">${dFmt(K==='v'?'spd':K,b[K]?.[k])}</tspan> ${u}`)];
  const lg=document.createElementNS('http://www.w3.org/2000/svg','g');
  lg.innerHTML=`<rect rx="8" style="fill:var(--card);stroke:var(--line)" fill-opacity=".95"/><text font-size="12" style="fill:var(--ink)">${ln.map((t,i)=>`<tspan x="8" dy="${i?15:14}">${t}</tspan>`).join('')}</text>`;
  g.appendChild(lg);
  const tb=lg.querySelector('text').getBBox(),w=Math.ceil(tb.width)+16,h=15*(ln.length-1)+21;
  const r=lg.querySelector('rect');r.setAttribute('width',w);r.setAttribute('height',h);
  const sc=(svg.getBoundingClientRect().width||MW)/MW,zx=MW-56/sc,zh=170/sc,rh=50/sc,rw=150/sc;
  const st=Math.max(1,Math.floor(N/80)),route=[];for(let i=0;i<N;i+=st){const p1=pt(a.ll[i]);if(p1)route.push(p1);const p2=pt(b.ll[i]);if(p2)route.push(p2);}
  const q=pt(a.ll[Math.min(N-1,kk+Math.max(2,st))])||pt(a.ll[Math.max(0,kk-Math.max(2,st))]);
  let nx=0,ny=-1;if(q){const dx=q[0]-P[0],dy=q[1]-P[1],d=Math.hypot(dx,dy);if(d>0){nx=-dy/d;ny=dx/d;}}
  const cands=[[nx,ny],[-nx,-ny],[1,0],[-1,0],[0,-1],[0,1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]];
  const hit=(x,y,X,Y,W2,H2)=>x>=X&&x<=X+W2&&y>=Y&&y<=Y+H2;
  let best=null;
  for(const [cx,cy] of cands){
    const dd=20+(Math.abs(cx)*w+Math.abs(cy)*h)/2;let x=P[0]+cx*dd-w/2,y=P[1]+cy*dd-h/2;
    const x0=Math.max(6,Math.min(MW-w-6,x)),y0=Math.max(6,Math.min(MH-h-6,y));
    let sco=Math.hypot(x0-x,y0-y)*.5;
    for(const d of [pa,pb])if(d&&d[0]>x0-14&&d[0]<x0+w+14&&d[1]>y0-14&&d[1]<y0+h+14)sco+=1000;
    if(x0+w>zx&&y0<zh)sco+=500;if(x0<rw&&y0<rh)sco+=300;
    for(const p of route)if(hit(p[0],p[1],x0,y0,w,h))sco+=4;
    if(!best||sco<best.s)best={s:sco,x:x0,y:y0};
  }
  lg.setAttribute('transform',`translate(${best.x.toFixed(1)},${best.y.toFixed(1)})`);
}
function cmpLeave(){$main.querySelectorAll('.cmpplot .xh').forEach(x=>x.style.display='none');document.getElementById('cmpdots')?.remove();}
$main.addEventListener('pointermove',e=>{if(e.target.closest?.('.cmpplot'))cmpHover(e);else if(document.getElementById('cmpdots')&&!e.target.closest?.('#dmapsvg'))cmpLeave();});
$main.addEventListener('pointerdown',e=>{if(e.target.closest?.('.cmpplot'))cmpHover(e);});
/* ---------- AXS: cambiate, rapporti, batterie, sospensioni e pressioni dal FIT originale del Karoo (intervals.icu) ---------- */
S.AXS={};S.D.axsM='t';S.D.axsPw=true;
const axsKid=id=>window.__ck&&S.K?.doc?(String(id).startsWith('k_')?String(id).slice(2):karooIdx().byStrava.get(String(id))):null;
async function ivFile(kid){
  const r=await fetch('/api/intervals?path='+encodeURIComponent(`/activity/${kid}/file`),{credentials:'same-origin'});
  if(r.status===404)throw new Error('intervals.icu non ha il file originale di quest’uscita.');if(!r.ok)throw new Error('intervals.icu ha risposto '+r.status);
  let buf=await r.arrayBuffer();const u=new Uint8Array(buf);
  if(u[0]===0x1f&&u[1]===0x8b)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return buf;
}
/* dati secondo per secondo e lap presi tutti dal file FIT del Karoo (stesso orologio: timestamp del file) */
function fitStreams(x){
  const R=x.rec,t0=R[0][0],rows=[],at=new Map();for(const r of R){const k=r[0]-t0;if(at.has(k))rows[at.get(k)]=r;else{at.set(k,rows.length);rows.push(r);}}
  const col=(i,f)=>{const a=rows.map(r=>r[i]==null?null:f?f(r[i]):r[i]);return a.some(v=>v!=null)?a:undefined;};
  const SC=180/2147483648,t=rows.map(r=>r[0]-t0),n=t.length,ti=q=>{let lo=0,hi=n-1;while(lo<hi){const m=(lo+hi)>>1;if(t[m]<q)lo=m+1;else hi=m;}return lo;};
  const s={time:t,location:rows.some(r=>r[1]!=null&&r[2]!=null)?rows.map(r=>r[1]!=null&&r[2]!=null?[r[1]*SC,r[2]*SC]:null):undefined,
    altitude:col(3,v=>v/5-500),heart_rate:col(4),cadence:col(5),distance:col(6,v=>v/100),velocity_smooth:col(7,v=>v/1000),watts:col(8),temp:col(9),left_right_balance:col(10,v=>v&0x80?100-(v&0x7f):null),lte:col(11,v=>v/2),rte:col(12,v=>v/2),lps:col(13,v=>v/2),rps:col(14,v=>v/2)};
  for(const k of Object.keys(s))if(s[k]===undefined)delete s[k];
  const laps=x.laps.map(l=>{const a=(l.st??t0)-t0,b=l.te!=null?l.te-t0:a+(l.el||0),i0=ti(a);return {elapsed_time:l.el||b-a,moving_time:l.el||b-a,distance:l.dist,avg_speed:l.dist&&l.el?l.dist/l.el:null,avg_watts:l.w,avg_hr:l.hr,max_hr:l.mhr,avg_cadence:l.cad,start_index:i0,end_index:Math.max(i0,ti(b))};});
  return {s,laps,start:new Date((t0+631065600)*1000).toISOString()};
}
/* segmento di Strava su un'uscita del Karoo: valido solo se distanza (±2%, min 10 m), dislivello (±10%, min 3 m) e watt (±3%, min 5 W) del Karoo nello stesso tratto combaciano (almeno 2 controlli, nessuno sbagliato) */
function segSync(D,g){
  const A=D._a,i0=g.i0,i1=g.i1;if(!A||!(i1>i0))return false;let ok=0,bad=0;
  if(A.dist&&g.dist){const d=(A.dist[i1]??0)-(A.dist[i0]??0);if(Math.abs(d-g.dist)<=Math.max(10,g.dist*.02))ok++;else bad++;}
  if(A.alt&&g.elev!=null){let lo=1e9,hi=-1e9;for(let i=i0;i<=i1;i++){const v=A.alt[i];if(v!=null){if(v<lo)lo=v;if(v>hi)hi=v;}}if(hi>=lo){if(Math.abs(hi-lo-g.elev)<=Math.max(3,g.elev*.1))ok++;else bad++;}}
  if(A.w&&g.w&&!g.wEst){let sm=0,c=0;for(let i=i0;i<=i1;i++){const v=A.w[i];if(v!=null){sm+=+v;c++;}}if(c){if(Math.abs(sm/c-g.w)<=Math.max(5,g.w*.03))ok++;else bad++;}}
  return ok>=2&&!bad;
}
/* lettore FIT con i campi “developer” (dove il Karoo mette pressioni e sospensioni) */
function parseAxs(buf){
  const u8=new Uint8Array(buf),dv=new DataView(buf),hs=u8[0];if(String.fromCharCode(u8[8],u8[9],u8[10],u8[11])!=='.FIT')throw new Error('Il file non è un FIT.');
  const end=Math.min(buf.byteLength,hs+dv.getUint32(4,true)),defs={},devF={},out={gears:[],devs:new Map(),dev:{},front:null,rear:null,start:null,charge:[],laps:[],pw:[],rec:[]};let p=hs,lastTs=0;
  const BS={0:1,1:1,2:1,3:2,4:2,5:4,6:4,7:1,8:4,9:8,10:1,11:2,12:4,13:1,14:8,15:8,16:8};
  const one=(o,b,le)=>{switch(b){case 0:case 2:case 10:case 13:return u8[o];case 1:return dv.getInt8(o);case 3:return dv.getInt16(o,le);case 4:case 11:return dv.getUint16(o,le);case 5:return dv.getInt32(o,le);case 6:case 12:return dv.getUint32(o,le);case 8:return dv.getFloat32(o,le);case 9:return dv.getFloat64(o,le);default:return null;}};
  const INV={0:0xff,1:0x7f,2:0xff,3:0x7fff,4:0xffff,5:0x7fffffff,6:0xffffffff,10:0,11:0,12:0,13:0xff};
  const rd=(o,size,bt,le)=>{const b=bt&0x1f;if(b===7){let s='';for(let i=0;i<size&&u8[o+i];i++)s+=String.fromCharCode(u8[o+i]);return s;}
    const bs=BS[b]||1;if(size>bs){const a=[];for(let i=0;i<size;i+=bs){const v=one(o+i,b,le);if(v!==INV[b])a.push(v);}return a;}const v=one(o,b,le);return v===INV[b]?null:v;};
  while(p<end){const h=u8[p++];let d,ts=null;
    if(h&0x80){d=defs[(h>>5)&3];const off=h&0x1f;ts=(lastTs&~0x1f)+off;if(off<(lastTs&0x1f))ts+=0x20;lastTs=ts;}
    else if(h&0x40){const le=u8[p+1]===0,g=dv.getUint16(p+2,le),n=u8[p+4];p+=5;const f=[];for(let i=0;i<n;i++){f.push([u8[p],u8[p+1],u8[p+2]]);p+=3;}const df=[];if(h&0x20){const nd=u8[p++];for(let i=0;i<nd;i++){df.push([u8[p],u8[p+1],u8[p+2]]);p+=3;}}defs[h&0x0f]={g,le,f,df};continue;}
    else d=defs[h&0x0f];
    if(!d)throw new Error('FIT non leggibile');
    const v={};for(const [num,size,bt] of d.f){v[num]=rd(p,size,bt,d.le);p+=size;}
    for(const [num,size,idx] of d.df){const fd=devF[idx+':'+num];v['d:'+(fd?.name||num)]=rd(p,size,fd?.bt??13,d.le);p+=size;}
    if(ts!=null)v[253]=ts;else if(v[253]!=null)lastTs=v[253];
    const g=d.g;
    if(g===206&&v[3])devF[v[0]+':'+v[1]]={name:v[3],bt:v[2]};
    else if(g===21&&(v[0]===42||v[0]===43)&&v[3]!=null){const x=v[3]>>>0;out.gears.push({ts:v[253],fr:v[0]===42,rn:x&0xff,rt:(x>>>8)&0xff,fn:(x>>>16)&0xff,ft:(x>>>24)&0xff});}
    else if(g===23){const k=v[0]??'x';const o=out.devs.get(k)||{};out.devs.set(k,{...o,idx:k,type:v[1]??o.type,manu:v[2]??o.manu,prod:v[4]??o.prod,name:v[27]||o.name,batt:v[11]??o.batt,volt:v[10]!=null?v[10]/256:o.volt,charge:v['d:charge']??o.charge});}
    else if(g===18){if(v[2]!=null)out.start=v[2];if(v[8]!=null)out.mov=v[8]/1000;/* tempo in movimento (timer) */if(Array.isArray(v['d:front_gear']))out.front=v['d:front_gear'];else if(v['d:front_gear']!=null)out.front=[v['d:front_gear']];if(Array.isArray(v['d:rear_gear']))out.rear=v['d:rear_gear'];}
    else if(g===19)out.laps.push({el:(v[7]||0)/1000,w:v[19],st:v[2],te:v[253],hr:v[15],mhr:v[16],cad:v[17],dist:v[9]!=null?v[9]/100:null});
    else if(g===20){if(out.rec0==null&&v[253]!=null)out.rec0=v[253];if(v[253]!=null)out.rec.push([v[253],v[0],v[1],v[78]??v[2],v[3],v[4],v[5],v[73]??v[6],v[7],v[13],v[30],v[41],v[42],v[43],v[44]]);if(v[7]!=null)out.pw.push(v[7]);if(out.start==null&&v[253]!=null)out.start=v[253];for(const k in v)if(k.startsWith('d:')&&v[k]!=null&&!Array.isArray(v[k]))(out.dev[k.slice(2)]||(out.dev[k.slice(2)]=[])).push([v[253],v[k]]);}
  }
  return out;
}
async function axsLoad(id){
  const kid=axsKid(id);if(!kid||S.AXS[kid])return;S.AXS[kid]={wait:1};
  try{S.AXS[kid]={x:parseAxs(await ivFile(kid))};}catch(e){S.AXS[kid]={err:e.message||'Errore'};}
  const D=S.D.cache.get(String(id));if(D)D.axsOn=null;S.D.html='';render();
}
/* rapporto per ogni campione dell'uscita, combinazioni e colori */
function axsApply(D){
  const A=S.AXS[axsKid(D.id)]?.x;if(!A||D.axsOn===A||!D._a?.t)return;D.axsOn=A;
  const t=D._a.t,n=t.length,G=A.gears.filter(g=>g.ts!=null&&g.ft&&g.rt).sort((a,b)=>a.ts-b.ts);if(!G.length)return;
  const st=A.start??G[0].ts,combos=new Map();for(const g of G)combos.set(g.ft+'x'+g.rt,[g.ft,g.rt]);
  const cats=[...combos.values()].sort((a,b)=>a[0]/a[1]-b[0]/b[1]),lo=cats[0][0]/cats[0][1],hi=cats[cats.length-1][0]/cats[cats.length-1][1];
  D.gearCats=cats.map(([f,r])=>{const q=hi>lo?(f/r-lo)/(hi-lo):0;return [`${f}×${r}`,`hsl(${Math.round(205-205*q)},80%,${q>.5?47:42}%)`,f,r];});
  const ix=new Map(D.gearCats.map((c,j)=>[c[2]+'x'+c[3],j])),cat=new Int8Array(n).fill(-1),ratio=new Array(n).fill(null),ft=new Uint8Array(n),rt=new Uint8Array(n);
  let q=-1;for(let i=0;i<n;i++){const tt=t[i]-t[0];while(q+1<G.length&&G[q+1].ts-st<=tt)q++;const g=G[Math.max(0,q)];cat[i]=ix.get(g.ft+'x'+g.rt);ratio[i]=g.ft/g.rt;ft[i]=g.ft;rt[i]=g.rt;}
  D.catGear=cat;D._a.gear=ratio;D.gearF=ft;D.gearR=rt;
  {const rings=[...new Set(G.map(g=>g.ft))].sort((a,b)=>a-b),rc=new Int8Array(n).fill(-1);for(let i=0;i<n;i++)rc[i]=rings.indexOf(ft[i]);
   D.catRing=rc;D.ringCats=rings.map((f,j)=>[`corona ${f}`,j?'#4f46e5':'#0d9488',f]);}D.axsShifts={r:G.filter(g=>!g.fr).length,f:G.filter(g=>g.fr).length};
  Object.assign(D,dSeries(D,0,n-1));D.mcKey=null;
}
/* somme per rapporto, corona e pignone (solo tempo in movimento) */
function axsStats(D){
  const A=D._a,t=A.t,n=t.length,dist=A.dist,w=A.w,cad=A.cad,mov=A.mov,mk=()=>({t:0,d:0,ws:0,wt:0,cs:0,ct:0}),C=D.gearCats.map(mk),F={},R={};
  for(let i=0;i<n-1;i++){if(mov&&!mov[i])continue;const dt=Math.min(Math.max(t[i+1]-t[i],0),5);if(!dt)continue;const c=D.catGear[i];if(c<0)continue;
    const dd=dist?Math.max(0,dist[i+1]-dist[i]):0;for(const o of [C[c],F[D.gearF[i]]||(F[D.gearF[i]]=mk()),R[D.gearR[i]]||(R[D.gearR[i]]=mk())]){o.t+=dt;o.d+=dd;if(w&&w[i]!=null){o.ws+=w[i]*dt;o.wt+=dt;}if(cad&&cad[i]>0){o.cs+=cad[i]*dt;o.ct+=dt;}}}
  return {C,F,R};
}
const AXSM=[['t','Tempo'],['d','Distanza'],['w','Potenza'],['c','Cadenza'],['v','Velocità']];
const axsVal=(o,m)=>!o?null:m==='t'?o.t:m==='d'?o.d:m==='w'?(o.wt?o.ws/o.wt:null):m==='c'?(o.ct?o.cs/o.ct:null):(o.t?o.d/o.t*3.6:null);
const axsFmt=(v,m)=>v==null?'—':m==='t'?fmtClock(v):m==='d'?nf1.format(v/1000)+' km':m==='w'?nf0.format(v)+' W':m==='c'?nf0.format(v)+' rpm':nf1.format(v)+' km/h';
const BATT={1:'Nuova',2:'Buona',3:'OK',4:'Bassa',5:'Critica',7:'Sconosciuta'},DTYPE={4:'Computer',11:'Misuratore di potenza',120:'Fascia cardio',121:'Sensore velocità/cadenza',122:'Sensore cadenza',123:'Sensore velocità',34:'Cambio AXS',30:'Luce',31:'Radar',40:'Pressione gomme',23:'Sensore velocità'},MANU={1:'Garmin',268:'SRAM',289:'Hammerhead',123:'Polar',263:'Favero',32:'Wahoo',9:'Power2Max',69:'Stages',260:'Zwift'};
const DEVN={front_pressure:['Pressione anteriore','psi'],rear_pressure:['Pressione posteriore','psi'],front_suspension:['Forcella',''],rear_suspension:['Ammortizzatore',''],suspension_mode:['Modalità sospensioni',''],suspension_bias:['Bias sospensioni',''],suspension_effort_zone:['Zona di sforzo (sospensioni)',''],suspension_lsc_fork:['Compressione bassa velocità forcella',''],suspension_lsc_shock:['Compressione bassa velocità ammortizzatore',''],ebike_burn_rate:['Consumo e-bike','Wh/km'],skin_temperature:['Temperatura pelle','°C']};
function axsTab(D){
  const kid=axsKid(D.id),X=S.AXS[kid];
  if(!X||X.wait)return '<p class="small">Scarico il file originale del Karoo da intervals.icu…</p>';
  if(X.err)return `<p class="ferr">${esc(X.err)}</p><p class="small">I dati AXS arrivano dal file del Karoo salvato su intervals.icu.</p>`;
  axsApply(D);const A=X.x;let h='';
  const hasG=!!D.gearCats;
  if(hasG){const S2=axsStats(D),m=S.D.axsM,mov=S2.C.reduce((x,o)=>x+o.t,0)||D.moving||1,sh=D.axsShifts,tot=sh.r+sh.f;
    const fr=(A.front||Object.keys(S2.F).map(Number)).slice().sort((a,b)=>a-b),rr=(A.rear||Object.keys(S2.R).map(Number)).slice().sort((a,b)=>b-a);
    const top=D.gearCats.map((c,j)=>[c[0],S2.C[j].t]).sort((a,b)=>b[1]-a[1])[0];
    h+=`<div class="cgrid axsum"><div><b>${nf0.format(tot)}</b><span>cambiate · ${nf0.format(tot/(mov/3600))}/ora</span></div><div><b>${nf0.format(sh.r)} · ${nf0.format(sh.f)}</b><span>dietro · davanti</span></div>
      <div><b>${fr.join('/')}</b><span>corone</span></div><div><b>${rr.length?Math.min(...rr)+'–'+Math.max(...rr):'—'}</b><span>pignoni (${rr.length} v)</span></div><div><b>${esc(top[0])}</b><span>più usato · ${fmtClock(top[1])}</span></div></div>`;
    h+=`<div class="seg mini axsm">${AXSM.map(([k,l])=>`<button class="${m===k?'on':''}" data-act="axsm" data-v="${k}">${l}</button>`).join('')}</div>`;
    /* corone */
    const fv=fr.map(f=>axsVal(S2.F[f],m)),fmax=Math.max(1,...fv.filter(v=>v!=null));
    h+=`<h4 class="ansub">Corone <span class="small">· tocca per vederla sul percorso</span></h4>${fr.map((f,j)=>{const ri=D.ringCats?.findIndex(c=>c[2]===f)??-1,on=S.D.mhl?.k==='ring'&&S.D.mhl.c===ri;return `<button class="axbar axbtn ${on?'on':''}" ${ri>=0?`data-act="anhl" data-k="ring" data-v="${ri}"`:''}><span>${f}</span><i style="width:${fv[j]!=null?(fv[j]/fmax*100).toFixed(1):0}%;background:${j?'#4f46e5':'#0d9488'}"></i><b>${axsFmt(fv[j],m)}${m==='t'&&S2.F[f]?` · ${Math.round(S2.F[f].t/mov*100)}%`:''}</b></button>`;}).join('')}${S.D.mhl?.k==='ring'?'<p class="small" style="margin:2px 0 0"><button class="linkbtn" data-act="anhl" data-v="off">↺ Mappa di prima</button></p>':''}`;
    /* pignoni: una barra per corona */
    const rv=rr.map(r=>fr.map(f=>{const j=D.gearCats.findIndex(c=>c[2]===f&&c[3]===r);return j<0?null:axsVal(S2.C[j],m);})),rmax=Math.max(1,...rv.flat().filter(v=>v!=null));
    const W=400,H=150,bw=W/rr.length;
    h+=`<h4 class="ansub">Pignoni ${m==='t'||m==='d'?'':'(media)'}</h4><div class="axcog"><svg viewBox="0 0 ${W} ${H+18}" role="img" aria-label="Uso dei pignoni">${rr.map((r,i)=>rv[i].map((v,j)=>{if(v==null)return '';const bh=v/rmax*(H-14),x=i*bw+2+j*(bw-4)/fr.length;return `<rect x="${x.toFixed(1)}" y="${(H-bh).toFixed(1)}" width="${((bw-4)/fr.length-1).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${j?'#4f46e5':'#0d9488'}"><title>${fr[j]}×${r}: ${axsFmt(v,m)}</title></rect>`;}).join('')+`<text x="${(i*bw+bw/2).toFixed(1)}" y="${H+13}" text-anchor="middle" class="effax">${r}</text>`).join('')}</svg>
      <div class="small effleg">${fr.map((f,j)=>`<span><i class="effpt" style="background:${j?'#4f46e5':'#0d9488'}"></i>corona ${f}</span>`).join('')}<span>passa sulle barre per i valori</span></div></div>`;
    /* griglia dei rapporti */
    const tmax=Math.max(1,...S2.C.map(o=>o.t));
    h+=`<h4 class="ansub">Ogni rapporto <span class="small">· tocca per vederlo sulla mappa e sul grafico</span></h4><div class="tscroll"><table class="axgrid"><tr><th></th>${rr.map(r=>`<th>${r}</th>`).join('')}</tr>
      ${fr.slice().reverse().map((f,fi)=>`<tr><th>${f}</th>${rr.map((r,ri)=>{const j=D.gearCats.findIndex(c=>c[2]===f&&c[3]===r),o=j<0?null:S2.C[j],cross=fr.length>1&&((f===Math.max(...fr)&&ri<2)||(f===Math.min(...fr)&&ri>rr.length-3));
        const on=S.D.mhl?.k==='gear'&&S.D.mhl.c===j;return `<td class="${cross?'cross':''} ${on?'on':''}" ${o&&o.t?`data-act="anhl" data-k="gear" data-v="${j}" title="${f}×${r} · ${fmtClock(o.t)} · ${axsFmt(axsVal(o,'w'),'w')} · ${axsFmt(axsVal(o,'c'),'c')}"`:''} style="--a:${o?(.08+o.t/tmax*.62).toFixed(2):0}">${o&&o.t?`<b>${m==='t'?fmtClock(o.t):axsFmt(axsVal(o,m),m).replace(/ (W|rpm|km\/h|km)$/,'')}</b>`:''}</td>`;}).join('')}</tr>`).join('')}</table></div>
      <p class="small">Colore più forte = più tempo in quel rapporto. Bordo tratteggiato = catena incrociata.${S.D.mhl?.k==='gear'?' <button class="linkbtn" data-act="anhl" data-v="off">↺ Mappa di prima</button>':''}</p>`;
    /* rapporto nel tempo sopra il profilo, con la potenza */
    const V=dView(D),gs=V.ser.gear,al=V.ser.alt,ws=V.ser.w;
    if(gs?.some(v=>v!=null)){const W2=600,H2=150,N=gs.length,X=i=>i/(N-1)*W2,gv=gs.filter(v=>v!=null),g0=Math.min(...gv),g1=Math.max(...gv),Yg=v=>H2-6-(v-g0)/((g1-g0)||1)*(H2-16);
      const av=al?.filter(v=>v!=null)||[],a0=Math.min(...av),a1=Math.max(...av),Ya=v=>H2-(v-a0)/((a1-a0)||1)*(H2*.55);
      const wv=ws?.filter(v=>v!=null)||[],w1=wv.length?Math.max(...wv):1,Yw=v=>H2-v/w1*(H2-10);
      const pa=av.length?`<path d="M0,${H2} ${al.map((v,i)=>v==null?'':`L${X(i).toFixed(1)},${Ya(v).toFixed(1)}`).join(' ')} L${W2},${H2}Z" fill="#94a3b8" fill-opacity=".22"/>`:'';
      const pw=S.D.axsPw&&wv.length?`<polyline points="${ws.map((v,i)=>v==null?'':`${X(i).toFixed(1)},${Yw(v).toFixed(1)}`).filter(Boolean).join(' ')}" fill="none" stroke="#7b4fd6" stroke-opacity=".55" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`:'';
      const pg=`<polyline points="${gs.map((v,i)=>v==null?'':`${X(i).toFixed(1)},${Yg(v).toFixed(1)}`).filter(Boolean).join(' ')}" fill="none" stroke="#0d9488" stroke-width="2.2" vector-effect="non-scaling-stroke"/>`;
      h+=`<h4 class="ansub">Rapporto nel tempo</h4><div class="anrow" style="margin:0 0 6px"><label class="toggle" style="margin:0"><input type="checkbox" data-chg="axspw" ${S.D.axsPw?'checked':''}> Mostra la potenza</label></div>
        <div class="glegend" style="margin:0 0 4px"><span><i style="background:#0d9488"></i>rapporto (corona ÷ pignone)</span>${S.D.axsPw&&wv.length?'<span><i style="background:#7b4fd6"></i>potenza</span>':''}<span><i style="background:#cbd5e1"></i>quota</span></div>
        <div class="dplot axplot" data-dk="gear" data-unit=""><svg viewBox="0 0 ${W2} ${H2}" preserveAspectRatio="none" aria-hidden="true">${pa}${pw}${pg}</svg><span class="yl" style="top:4%">${nf2.format(g1)}</span><span class="yl" style="top:96%">${nf2.format(g0)}</span><i class="xh"></i><b class="xv"></b></div>${xAxis(V)}
        <p class="small" style="margin-top:22px">Rapporto 2,0 = un giro di pedale fa girare la ruota 2 volte (più alto = più duro). Passa col dito: vedi il punto sulla mappa; tocca per fissarlo. “Rapporto” c’è anche nei 📈 Grafici e come colore della mappa.</p>`;}
  } else h+='<p class="small">In quest’uscita il Karoo non ha registrato cambiate AXS.</p>';
  /* pressioni, sospensioni e altri dati extra */
  const dk=Object.keys(A.dev).filter(k=>DEVN[k]&&A.dev[k].some(x=>x[1]!=null));
  if(dk.length){const st=A.start??A.dev[dk[0]][0][0],T=(D._a?.t?.[D._a.t.length-1]-D._a.t[0])||1;
    h+=`<h4 class="ansub">Sospensioni, pressioni e altro</h4>${dk.map(k=>{const P=A.dev[k],vs=P.map(x=>x[1]),lo=Math.min(...vs),hi=Math.max(...vs),W3=600,H3=60,Y=v=>H3-4-(v-lo)/((hi-lo)||1)*(H3-8);
      const pts=P.map(([ts,v])=>`${(Math.max(0,Math.min(1,(ts-st)/T))*W3).toFixed(1)},${Y(v).toFixed(1)}`).join(' '),[l,u]=DEVN[k],avg=vs.reduce((a,b)=>a+b,0)/vs.length;
      return `<div class="dch"><div class="dch-h"><b>${l}</b><span class="dch-avg">media ${nf1.format(avg)} ${u}${u==='psi'?` (${nf2.format(avg*0.0689476)} bar)`:''} · ${nf1.format(lo)}–${nf1.format(hi)}</span></div><div class="axdev"><svg viewBox="0 0 ${W3} ${H3}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#0ea5e9" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></div></div>`;}).join('')}<p class="small">Valori così come li scrive il Karoo: per le sospensioni sono codici (posizione/modalità), li interpreteremo con le prime uscite.</p>`;}
  else if(hasG)h+='<p class="small" style="margin-top:10px">Nessun dato di sospensioni o pressione gomme in quest’uscita (arriveranno se la bici ha Flight Attendant o TyreWiz).</p>';
  /* batterie */
  const dv=[...A.devs.values()].filter(x=>x.batt!=null||x.charge!=null);
  if(dv.length)h+=`<h4 class="ansub">Batterie a fine uscita</h4><div class="axbatt">${dv.map(x=>{const nm=x.type===4||x.manu===289?'Karoo':(DTYPE[x.type]||'Sensore')+(MANU[x.manu]?' · '+MANU[x.manu]:'');const st=x.charge!=null?x.charge+'%':BATT[x.batt]||'—';const bad=x.batt>=4||(x.charge!=null&&x.charge<20);
    return `<div class="${bad?'bad':''}"><span>${esc(nm)}</span><b>${esc(st)}</b></div>`;}).join('')}</div>`;
  return h;
}
/* ---------- allenamento pianificato (TrainerRoad → calendario intervals.icu): lettura del testo e confronto con l'uscita ---------- */
/* durata: "30 seconds", "4 minutes 30 seconds", "4-6 minutes", "1 hour" → [min,max] secondi */
function wkDur(s){
  const re=/(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;let m,lo=0,hi=0,n=0;
  while((m=re.exec(s))){const u=/^h/i.test(m[3])?3600:/^m/i.test(m[3])?60:1,a=parseFloat(m[1].replace(',','.'))*u,b=m[2]?parseFloat(m[2].replace(',','.'))*u:a;lo+=a;hi+=b;n++;
    /* "4 minutes 30 seconds": solo se le due durate sono attaccate */
    const rest=s.slice(re.lastIndex);if(!(u===3600?/^\s*(and\s*)?\d+\s*(minutes?|mins?)\b/i:/^\s*(and\s*)?\d+\s*(seconds?|secs?)\b/i).test(rest))break;}
  return n?[Math.round(lo),Math.round(hi)]:null;
}
/* un pezzo di frase → passo */
function wkPart(p){
  const d=wkDur(p);if(!d)return null;
  let m;
  if((m=p.match(/from\s+(\d+)\s*(?:watts?\s*)?to\s+(\d+)/i)))return {d,lo:+m[1],hi:+m[2],ramp:true};
  if((m=p.match(/between\s+(\d+)\s*(?:-|and|to)\s*(\d+)/i)))return {d,lo:+m[1],hi:+m[2]};
  if((m=p.match(/\bat\s+(\d+)\b/i)))return {d,lo:+m[1],hi:+m[1],at:true};
  if(/recover|easy|rest|spin|cool/i.test(p))return {d,easy:true};
  return {d,easy:true};
}
/* testo di TrainerRoad → elenco di passi {d:[min,max], lo, hi, easy, ramp, sec, txt} */
function wkParse(desc){
  if(!desc)return [];
  const lines=String(desc).replace(/\r/g,'').split('\n').map(l=>l.trim()).filter(Boolean);
  /* righe spezzate: le unisco al punto precedente */
  const items=[];for(const l of lines){if(/^-\s*/.test(l)||/:\s*$/.test(l)||/^(warm ?up|main set|cool ?down)\b/i.test(l))items.push(l);else if(items.length)items[items.length-1]+=' '+l;else items.push(l);}
  const out=[];let sec='',reps=1,between=null,buf=[];
  const flush=()=>{if(!buf.length){reps=1;between=null;return;}for(let r=0;r<reps;r++){out.push(...buf.map(x=>({...x,set:reps>1?r+1:null})));if(between&&r<reps-1)out.push({d:between,easy:true,sec,txt:'recupero tra le serie'});}buf=[];reps=1;between=null;};
  for(const it of items){
    if(!/^-/.test(it)){flush();sec=it.replace(/:.*$/,'').trim();let m;
      if((m=it.match(/(?:repeat\s*)?(\d+)\s*(?:x|×|sets?\b|times\b)/i)))reps=+m[1];
      if((m=it.match(/with\s+(.+?)\s+(?:recover|rest|easy)/i)))between=wkDur(m[1]);
      /* sforzo scritto sulla stessa riga del titolo: "Main Set: 1 hours and 45 minutes at between 165 and 182 watts." */
      const rest=it.replace(/^[^:]*:\s*/,'');if(rest&&rest!==it&&!/repeat|\d+\s*[x×]|sets?\b|recover/i.test(rest)){const p=wkPart(rest);if(p&&(p.lo||p.easy))buf.push({...p,sec,txt:rest});}
      continue;}
    const txt=it.replace(/^-\s*/,'').trim().replace(/\s*-?\s*(after\s+(the\s+)?last\s+set|skip\w*\s+straight).*$/i,m=>/^\s*-?\s*(after|skip)/i.test(m)&&it.replace(/^-\s*/,'').trim().length>m.length?'':m);
    if(/recover\w*\s+between\s+sets|between\s+sets/i.test(txt)){between=wkDur(txt);continue;}
    if(/skip\s+straight|after\s+(the\s+)?last\s+set/i.test(txt))continue;
    /* over-under: "4x9 minute over-unders. Where 2 minutes are at 212 watts followed by 1 minute at 245 watts … Then recovering for 6 minutes easy after each interval, skipping straight to cool down on last set" */
    const U=(n,u)=>/^s/i.test(u)?+n:+n*60,ou=txt.match(/(\d+)\s*(sec\w*|min\w*)\s+(?:are\s+|is\s+)?at\s+(\d+)\s*w\w*\s+followed\s+by\s+(\d+)\s*(sec\w*|min\w*)\s+at\s+(\d+)\s*w/i);
    if(ou){const bl=txt.match(/^(\d+)\s*[x×]\s*(\d+)\s*(sec\w*|min\w*)/i),rp=bl?+bl[1]:1,a=U(ou[1],ou[2]),b=U(ou[4],ou[5]),n=bl?Math.max(1,Math.round(U(bl[2],bl[3])/(a+b))):1;
      const rc=txt.match(/recover\w*\s+(?:for\s+)?(\d+)\s*(sec\w*|min\w*)/i),rec=rc?U(rc[1],rc[2]):0,skipLast=/skip\w*\s+straight|on\s+(the\s+)?last\s+set/i.test(txt);
      flush();for(let r=0;r<rp;r++){for(let k=0;k<n;k++)out.push({d:[a,a],lo:+ou[3],hi:+ou[3],sec,txt,set:rp>1?r+1:null},{d:[b,b],lo:+ou[6],hi:+ou[6],sec,txt,set:rp>1?r+1:null});
        if(rec&&(r<rp-1||!skipLast))out.push({d:[rec,rec],easy:true,sec,txt:'recupero tra le serie'});}
      continue;}
    let m=txt.match(/^(\d+)\s*[x×]\s*/i),rp=1,body=txt;if(m){rp=+m[1];body=txt.slice(m[0].length);}
    const rb=txt.match(/with\s+(\d+(?:[.,]\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?[\s-]*(sec\w*|min\w*)(?:,?\s*(\d+)\s*sec\w*)?\s+(?:of\s+)?(?:easy\s+)?(?:recover\w*|rest|easy)\s+between/i),rbs=rb?Math.round((parseFloat(rb[1].replace(',','.'))+parseFloat((rb[2]||rb[1]).replace(',','.')))/2*(/^s/i.test(rb[3])?1:60))+(+rb[4]||0):0;
    if(rb)body=body.replace(/\s*with\s+\d.*$/i,'');
    const parts=body.split(/[,;](?!\s*\d+\s*sec)|\.\s+(?=\d)/).map(x=>x.trim()).filter(Boolean).map(wkPart).filter(Boolean);
    for(let r=0;r<rp;r++){for(const p of parts)buf.push({...p,sec,txt});if(rbs&&r<rp-1)buf.push({d:[rbs,rbs],easy:true,sec,txt:'recupero'});}
  }
  flush();return out;
}
/* potenza "facile" stimata per i recuperi */
const wkEasyW=(steps,ftp)=>{const w=steps.filter(s=>!s.easy).map(s=>Math.min(s.lo,s.hi));return Math.round(ftp?ftp*.5:(w.length?Math.min(...w)*.6:120));};
/* linea del piano secondo per secondo (durate a metà intervallo) */
function wkLine(steps,easyW){const L=[];for(const s of steps){const n=Math.round((s.d[0]+s.d[1])/2);for(let k=0;k<n;k++)L.push(s.easy?easyW:s.ramp?s.lo+(s.hi-s.lo)*k/Math.max(1,n-1):(s.lo+s.hi)/2);}return L;}
/* potenza dell'uscita a 1 Hz (con media mobile) */
function wk1hz(t,w,win=5){const T=Math.floor(t[t.length-1]-t[0])+1,a=new Float32Array(T);let j=0;for(let s=0;s<T;s++){while(j<t.length-1&&t[j+1]-t[0]<=s)j++;a[s]=+w[j]||0;}
  if(win>1){const b=new Float32Array(T);let acc=0;for(let s=0;s<T;s++){acc+=a[s];if(s>=win)acc-=a[s-win];b[s]=acc/Math.min(s+1,win);}return b;}return a;}
/* abbinamento piano ↔ lap del Karoo. Regole (dal proprietario):
   - lap in più da saltare: quello iniziale (uscita dal garage), il controllo “pronto a spingere?” prima di ogni blocco (di solito pochi secondi), tutto ciò che viene dopo il defaticamento
   - lap premuto per sbaglio / sosta: un passo del piano può essere spezzato in 2-3 lap, o due passi finire in un lap solo
   - il defaticamento finale non ha durata fissa (si va avanti quanto si vuole)
   Ritorna null se i lap non somigliano al piano (= allenamento non seguito). */
function wkLapMatch(laps,steps){
  const L=(laps||[]).map(l=>({d:+l.elapsed_time||0,w:+(l.avg_watts??l.average_watts)||0}));const n=steps.length,m=L.length;
  const work=steps.filter(s=>!s.easy);if(m<2||!work.length)return null;
  const wMin=Math.min(...work.map(s=>Math.min(s.lo,s.hi))),last=n-1;
  const cost=(i,j0,j1)=>{let d=0,ws=0;for(let j=j0;j<=j1;j++){d+=L[j].d;ws+=L[j].w*L[j].d;}const w=d?ws/d:0,s=steps[i],p=(s.d[0]+s.d[1])/2;
    let c=i===last&&s.easy?(d<p*.7?(p-d)/p:0):d>=s.d[0]&&(d<=s.d[1]||(!s.easy&&s.d[0]>=2400))?0:Math.min(1.5,Math.min(Math.abs(d-s.d[0]),Math.abs(d-s.d[1]))/p);
    if(/warm/i.test(s.sec||''))c=Math.min(c,.4);/* il riscaldamento spesso lo allungo o accorcio */
    if(w){if(!s.easy&&!s.ramp&&w<Math.min(s.lo,s.hi)*.6)c+=.5;if(s.easy&&w>wMin*.95)c+=.3;}return c;};
  const skipL=j=>L[j].d<=90?.1:.6,INF=1e9,dp=Array.from({length:n+1},()=>new Float64Array(m+1).fill(INF)),bk=Array.from({length:n+1},()=>new Array(m+1));
  for(let j=0;j<=m;j++)dp[0][j]=0;
  const up=(i,j,v,b)=>{if(v<dp[i][j]){dp[i][j]=v;bk[i][j]=b;}};
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const v=dp[i][j];if(v>=INF)continue;
    if(i>0&&j<m)up(i,j+1,v+skipL(j),['sl']);
    if(i<n){up(i+1,j,v+(/warm|cool/i.test(steps[i].sec||'')?.2:.8),['ss']);/* riscaldamento/defaticamento senza lap suo: costa poco */
      for(let k=1;k<=(steps[i].d[0]>=2400?12:6)&&j+k<=m;k++)up(i+1,j+k,v+cost(i,j,j+k-1)+(k-1)*.08,['m',j,j+k-1]);
      if(i+1<n&&j<m&&!!steps[i].easy===!!steps[i+1].easy&&!steps[i].ramp&&!steps[i+1].ramp){const s0=steps[i],s1=steps[i+1],p=(s0.d[0]+s0.d[1]+s1.d[0]+s1.d[1])/2;up(i+2,j+1,v+Math.min(1.5,Math.abs(L[j].d-p)/p)+.3,['mm',j]);}}}
  let bj=0;for(let j=1;j<=m;j++)if(dp[n][j]<dp[n][bj])bj=j;
  const res=new Array(n).fill(null);let i=n,j=bj;
  while(i>0){const b=bk[i][j];if(!b)break;if(b[0]==='sl')j--;else if(b[0]==='ss')i--;else if(b[0]==='m'){res[i-1]={j0:b[1],j1:b[2]};i--;j=b[1];}else{res[i-2]={j0:b[1],j1:b[1],half:0};res[i-1]={j0:b[1],j1:b[1],half:1};i-=2;j=b[1];}}
  /* buono se almeno metà degli sforzi ha un lap di durata simile */
  /* buono = durata simile (±35%) e, se il lap ha i watt, potenza plausibile per quello sforzo */
  if(!L.some(l=>l.w>0))return null;/* nessun dato di potenza = allenamento saltato */
  const main=steps.some(s=>!s.easy&&/main/i.test(s.sec||'')),isW=s=>!s.easy&&(!main||/main/i.test(s.sec||'')),nW=steps.filter(isW).length;
  let good=0;steps.forEach((s,k)=>{if(!isW(s)||!res[k])return;const r=res[k];let d=0,ws=0;for(let x=r.j0;x<=r.j1;x++){d+=L[x].d;ws+=L[x].w*L[x].d;}const w=d?ws/d:0;
    let p=(s.d[0]+s.d[1])/2;if(r.half!=null){const o=steps[k+(r.half?-1:1)];p+=(o.d[0]+o.d[1])/2;}
    const lo0=r.half!=null?p*.8:s.d[0]*.8,hi0=r.half!=null?p*1.2:s.d[0]>=2400?1e9:s.d[1]*1.2;/* sforzo lungo (≥40 min): farne di più va bene */if(d>=lo0&&d<=hi0&&(!w||s.ramp||(w>=Math.min(s.lo,s.hi)*.85&&w<=Math.max(s.lo,s.hi)*1.3)))good++;});
  /* i tempi devono venire dai lap: se un lap copre due passi (confine indovinato) il piano non vale. Serve l'80% degli sforzi giusti */
  if(res.some(r=>r?.half!=null))return null;
  return good/nW>=.8?res:null;
}
/* confini dei passi presi dai lap (secondi dall'inizio dell'uscita) */
function wkAlignLaps(t,laps,steps,ftp){
  const R=wkLapMatch(laps,steps);if(!R||!t?.length)return null;const T=Math.floor(t[t.length-1]-t[0])+1,sec=i=>Math.max(0,Math.min(T-1,Math.round(t[Math.min(t.length-1,Math.max(0,i))]-t[0])));
  const res=[];let cur=null;
  steps.forEach((s,k)=>{const r=R[k];if(!r){const c=cur??0;res.push({...s,a:c,b:c,found:false});return;}
    let a=sec(laps[r.j0].start_index),b=sec(laps[r.j1].end_index);
    if(r.half!=null){const o=steps[k+(r.half?-1:1)],p0=(s.d[0]+s.d[1])/2,p1=(o.d[0]+o.d[1])/2,f=r.half?p1/(p0+p1):p0/(p0+p1),mid=Math.round(a+(b-a)*f);if(r.half)a=mid;else b=mid;}
    res.push({...s,a,b,found:true});cur=b;});
  const F=res.filter(s=>s.found);if(!F.length)return null;
  return {o:F[0].a,end:F[F.length-1].b,r:1,steps:res,easyW:wkEasyW(steps,ftp),T,laps:true};
}
/* trova dove inizia l'allenamento nell'uscita e i confini veri di ogni sforzo */
function wkAlign(t,w,steps,ftp){
  if(!steps.length||!w)return null;const P30=wk1hz(t,w,30),P10=wk1hz(t,w,10),T=P30.length,easyW=wkEasyW(steps,ftp),L=wkLine(steps,easyW),n=L.length;if(n<60)return null;
  /* scorro il piano sull'uscita e tengo dove la forma è più simile (correlazione: conta la forma, non se andavi più forte o più piano) */
  const pear=(o,k0,k1)=>{let sx=0,sy=0,sxx=0,syy=0,sxy=0,c=0;for(let k=k0;k<k1;k+=3){const s=o+k;if(s<0||s>=T)continue;const x=L[k],y=P30[s];sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;c++;}
    if(c<20)return -1;return (c*sxy-sx*sy)/Math.sqrt(Math.max(1e-9,(c*sxx-sx*sx)*(c*syy-sy*sy)));};
  /* candidati: i momenti in cui parte davvero uno sforzo simile al primo del piano; l'inizio = quel momento meno la parte del piano che lo precede.
     Tengo il candidato dove tutto il piano somiglia di più (e che entra almeno per il 70% nell'uscita) */
  const fi=steps.findIndex(x=>!x.easy&&!x.ramp);if(fi<0)return null;
  let pre=0;for(let k=0;k<fi;k++)pre+=Math.round((steps[k].d[0]+steps[k].d[1])/2);
  const f=steps[fi],fthr=Math.min(f.lo,f.hi)*.8,need=Math.max(10,Math.round(f.d[0]*.6));const cand=[];
  for(let x=1;x<T;x++){if(P10[x]>=fthr&&P10[x-1]<fthr){let ok=0;for(let y=x;y<Math.min(T,x+need);y++)if(P10[y]>=fthr*.85)ok++;if(ok>=need*.8)cand.push(x-pre);}}
  let best={o:0,r:-2};
  for(const o of cand){const ov=Math.min(n,T-o)-Math.max(0,-o);if(ov<n*.7)continue;const r=pear(o,0,n);if(r>best.r+.03||(best.r<-1))best={o,r};}
  if(best.r<-1){for(let o=-60;o<=T-n*.7;o+=5){const r=pear(o,0,n);if(r>best.r)best={o,r};}}
  const r=pear(best.o,0,n);
  /* passo per passo: ogni sforzo cerca il suo inizio vero; la fine usa la durata del piano (o la cerca se è “4-6 minuti”) */
  const res=[];let cur=Math.max(0,best.o);
  for(const s of steps){const mid=Math.round((s.d[0]+s.d[1])/2);
    if(s.easy||s.ramp){const b=Math.min(T-1,cur+mid);res.push({...s,a:cur,b});cur=b;continue;}
    const thr=Math.min(s.lo,s.hi)*.8;let a=cur,found=false;
    const sus=Math.max(8,Math.min(60,Math.round(s.d[0]*.5)));
    for(let x=Math.max(0,cur-45);x<=Math.min(T-1,cur+300);x++){if(P10[Math.min(T-1,x+9)]<thr)continue;let ok=0;for(let y=x;y<Math.min(T,x+sus);y++)if(P10[Math.min(T-1,y+9)]>=thr*.85)ok++;if(ok>=sus*.85){a=x;found=true;break;}}
    let b=Math.min(T-1,a+mid);
    if(found&&s.d[1]>s.d[0]){/* durata flessibile: finisce quando la potenza cala per almeno 20 s */
      b=Math.min(T-1,a+s.d[1]+20);for(let x=a+s.d[0]-20;x<=Math.min(T-1,a+s.d[1]+20);x++){let low=true;for(let y=x;y<Math.min(T,x+20);y+=2)if(P10[y]>=thr){low=false;break;}if(low){b=x;break;}}}
    if(!found){b=a;}
    res.push({...s,a,b,found});cur=found?b:Math.min(T-1,cur+mid);}
  const end=res.length?res[res.length-1].b:best.o+n;
  return {o:Math.max(0,best.o),end:Math.min(T-1,end),r,steps:res,easyW,T};
}
/* precisione: per ogni sforzo % del target (100 = nel range), e totale pesato sulla durata del piano */
function wkScore(t,w,al){
  let sw=0,sd=0,inb=0,tot=0;const out=[];
  for(const s of al.steps){if(s.easy||s.ramp)continue;const plan=(s.d[0]+s.d[1])/2;
    let sum=0,c=0,ib=0;for(let i=0;i<t.length;i++){const x=t[i]-t[0];if(x<s.a)continue;if(x>s.b)break;const v=+w[i]||0;sum+=v;c++;if(v>=s.lo*.97&&v<=s.hi*1.03)ib++;}
    const avg=c?sum/c:0,mid=(s.lo+s.hi)/2,inside=avg>=s.lo*.98&&avg<=s.hi*1.02,pct=s.found?(inside?100:avg/(avg<s.lo?s.lo:s.hi)*100):0,dur=s.found?Math.min(1,(s.b-s.a)/s.d[0]):0;
    out.push({...s,avg,pct,inband:c?ib/c*100:0,durDone:s.found?s.b-s.a:0,durPct:dur*100,below:s.found?avg<s.lo*.98:true});
    sw+=Math.min(pct,130)*dur*plan;sd+=plan;inb+=(c?ib:0);tot+=c;}
  const good=out.filter(x=>x.found&&x.pct>=85).length;
  return {steps:out,total:sd?sw/sd:null,inband:tot?inb/tot*100:null,match:out.length?good/out.length:0};
}
/* numeri di uno sforzo tra i secondi a e b */
function wkStats(t,arr,a,b){const S={};for(const k in arr){const x=arr[k];if(!x)continue;let s=0,c=0;let j=0;for(let i=0;i<t.length;i++){const tt=t[i]-t[0];if(tt<a)continue;if(tt>b)break;const v=x[i];if(v==null||(k!=='w'&&!(v>0)))continue;s+=+v;c++;}S[k]=c?s/c:null;}return S;}
/* l'ho seguito? risposta salvata (settings/wkans: 1 sì, 0 no). Senza risposta: lo propongo solo se i lap assomigliano agli sforzi del piano */
S.WA={};
function wkFit(D,W){return !!wkLapMatch(D?.laps,W?.steps||[]);}
/* senza lap = nessun allenamento; con lap si mostra sempre (se non somiglia viene segnalato come piano probabilmente sbagliato) */
/* tab Allenamento: piano seguito (con lap), Solo ride, o allenamento riconosciuto dai lap (anche senza piano) */
function wkShow(D){const W=S.WK[D.id];if(W?.wait)return false;const c=wkClass(D,W).c;return c==='s'||c==='d'||(c==='p'&&(D.laps?.length||0)>=2);}
/* tipo di uscita, uguale per l'uscita aperta e per «Esamina le uscite»:
   s = Solo ride (conta il TSS suggerito) · p = piano seguito · d = nessun piano, o i lap non somigliano al piano: allenamento riconosciuto dai lap
   e = pochi lap e sempre sotto soglia = uscita endurance · x = nessun allenamento */
const wkSolo=ev=>/\bsolo\s*ride\b/i.test(ev?.name||'')||/^\s*solo\s*ride\b/i.test(ev?.description||'');
function wkClass(D,W){
  const ev=W?.ev,a=S.WA[D.id],L=D.laps||[],nl=L.length,ftp=ftpAt?.(D.date)||null,pw=L.some(l=>+(l.avg_watts??l.average_watts)>0);let c='x',R=null;
  if(ev&&a!==0&&wkSolo(ev)){c='s';R=wkDetect(D);}
  else if(ev&&a!==0&&nl>=2&&pw&&W.steps?.length&&D._a?.t&&wkFit(D,W)){/* piano solo se i lap lo confermano; i tempi vengono dai lap */const al=wkAlignLaps(D._a.t,L,W.steps,ftp);if(al){c='p';R=wkPlanReps(al);}else{R=wkDetect(D);if(R)c='d';}}
  else{R=wkDetect(D);if(R)c='d';}
  let l=(R&&wkKind(D,R)?.l)||'';
  /* senza piano, uscita lunga e regolare sotto soglia (i lap sono a caso) = uscita endurance, non un allenamento */
  /* endurance = più del 66% del tempo in movimento in Z2 (56–75% FTP), lap e piano non contano, purché non sia chiaramente un allenamento a ripetute.
     Un'uscita lunga «regolare» dai lap ma con poca Z2 (giro libero, un po' di tutto) non ha etichetta */
  const free=c==='x'||(c==='d'&&(R.steady||(R.reps.length<2&&!R.reps[0].subs)));
  if(free&&ftp&&(D.moving||0)>=1800){const z2=wkZ2(D,ftp);if(z2>.66){c='e';l='Endurance';}else if(c==='d'&&R.steady){c='x';R=null;l='';}}
  return {c,R,l};
}
/* quota del tempo in movimento in Z2 (56–75% FTP); ogni campione pesa il suo intervallo (max 5 s, così le pause non contano) */
function wkZ2(D,ftp){const A=D._a,t=A?.t,w=A?.w;if(!t?.length||!w)return 0;let z=0,tot=0;
  for(let i=1;i<t.length;i++){const dt=Math.min(5,t[i]-t[i-1]);if(!(dt>0))continue;const mv=A.mov?A.mov[i]:((A.vel?.[i]||0)>1||(+w[i]||0)>0);if(!mv)continue;tot+=dt;const p=(+w[i]||0)/ftp;if(p>=.56&&p<=.75)z+=dt;}
  return tot?z/tot:0;}
/* TSS: suggerito dal piano (carico di intervals.icu o «TSS» nel testo) e fatto (tempo in movimento × NP² / FTP²) */
const wkTssPlan=ev=>{const v=+ev?.icu_training_load||0;if(v>0)return Math.round(v);const m=String(ev?.description||'').match(/(\d{2,3})\s*TSS\b|\bTSS\D{0,15}?(\d{2,3})\b/i);return m?+(m[1]||m[2]):null;};
const wkTss=D=>{const f=ftpAt?.(D.date),np=D.np;return f&&np&&D.moving?Math.round(D.moving*np*np/(f*f*36)):null;};
/* main set riconosciuto dai lap (quando il piano di intervals.icu non è quello fatto):
   sforzo = lap con watt alti (≥ il più basso tra 75% FTP e 80% del lap lungo più forte) di almeno 45 s; un lap corto (<60 s) in mezzo a due lap alti resta dentro (strada, lap premuto per sbaglio).
   Servono almeno 2 sforzi di 2 minuti o più. Dentro uno sforzo, se i lap hanno watt diversi (>8%) = over-under */
function wkDetect(D){
  if(D._detL===D.laps&&D._detA===D._a)return D._det;D._detL=D.laps;D._detA=D._a;D._det=null;
  const A=D._a,t=A?.t,L=D.laps||[];if(!t?.length||L.length<2)return null;
  const lw=L.map(l=>+(l.avg_watts??l.average_watts)||0);if(!lw.some(x=>x>0))return null;
  const ftp=ftpAt?.(D.date)||null,mxL=Math.max(0,...L.map((l,i)=>(l.elapsed_time||0)>=120?lw[i]:0));let thr;
  if(ftp)thr=Math.min(ftp*.75,mxL*.8||ftp*.75);else{const v=L.map((l,i)=>[lw[i],l.elapsed_time||0]).sort((a,b)=>a[0]-b[0]),tot=v.reduce((s,x)=>s+x[1],0);let c=0,med=0;for(const x of v){c+=x[1];if(c>=tot/2){med=x[0];break;}}thr=Math.min(med*1.25,mxL*.8||med*1.25);}
  const sec=i=>Math.round(t[Math.min(t.length-1,Math.max(0,i))]-t[0]),hi=i=>lw[i]>=thr&&(L[i].elapsed_time||0)>=45;
  /* uscita lunga (≥75 min) tutta in endurance/tempo: i lap sono a caso (li premo per vedere le medie) → un solo sforzo lungo e regolare */
  if(ftp&&t[t.length-1]-t[0]>=4500){const inn=L.map((l,i)=>({i,d:l.elapsed_time||0,w:lw[i]})).filter(x=>x.d>=45&&x.i>0&&x.i<L.length-1),tot=inn.reduce((a,x)=>a+x.d,0),ok=inn.filter(x=>x.w>=ftp*.56).reduce((a,x)=>a+x.d,0),mx=Math.max(0,...inn.filter(x=>x.d>=600).map(x=>x.w));/* uno strappo breve (salita) non conta */
    if(inn.length&&tot>=3600&&ok/tot>=.8&&mx<=ftp*.87){const a=sec(L[inn[0].i].start_index),b=sec(L[inn[inn.length-1].i].end_index),nx=L[inn[inn.length-1].i+1];
      D._det={reps:[{a,b,subs:null}],wu:{a:0,b:a},cd:nx?{a:b,b:sec(nx.end_index)}:null,steady:true};return D._det;}}
  const G=[];let cur=null;
  L.forEach((l,i)=>{if(hi(i)){if(!cur)cur={j0:i,j1:i};else cur.j1=i;}else if(cur&&(l.elapsed_time||0)<60&&i+1<L.length&&hi(i+1)){}else if(cur){G.push(cur);cur=null;}});if(cur)G.push(cur);
  const reps=G.map(g=>{const a=sec(L[g.j0].start_index),b=sec(L[g.j1].end_index),ls=[];for(let j=g.j0;j<=g.j1;j++)if((L[j].elapsed_time||0)>=45)ls.push(j);
    let subs=null,q=false;if(ls.length>=2){subs=ls.map(j=>({a:sec(L[j].start_index),b:sec(L[j].end_index),w:lw[j]}));
      if(ls.length>=3){const ws=ls.map(j=>lw[j]),mn=Math.min(...ws),mx=Math.max(...ws),av=ws.reduce((x,y)=>x+y,0)/ws.length;q=(mx-mn)/av>.08;}}
    return {a,b,subs,q,j1:g.j1};}).filter(r=>r.b-r.a>=120);
  /* le serie hanno la stessa struttura dall'inizio alla fine: un blocco in testa o in coda lungo molto diverso (±50%) dalla serie tipica
     è riscaldamento/defaticamento, non una serie (es. 9′ di riscaldamento sopra soglia prima di serie da 5′) */
  if(reps.length>=3){const md=reps.map(r=>r.b-r.a).sort((x,y)=>x-y)[reps.length>>1],off=r=>Math.abs(r.b-r.a-md)>md*.5;
    while(reps.length>=3&&off(reps[0]))reps.shift();while(reps.length>=3&&off(reps[reps.length-1]))reps.pop();}
  /* over-under: se almeno metà delle serie a più lap ha watt diversi (>8%), lo sono tutte (stessa struttura); altrimenti solo quelle */
  {const mu=reps.filter(r=>r.subs),nq=mu.filter(r=>r.q).length,all=nq>0&&nq*2>=mu.length;for(const r of reps)if(!r.q&&!all)r.subs=null;}
  /* over e under si alternano sempre (mai due uguali di fila) e l'ordine è lo stesso in tutto l'allenamento:
     ogni coppia di lap vicini vota se il 1° tratto della serie è il più alto; vince la maggioranza (pari = si parte con under).
     Un lap che non centra il target resta al suo posto nella sequenza */
  let ov=0;for(const r of reps)if(r.subs)for(let i=0;i+1<r.subs.length;i++)ov+=(i%2?-1:1)*Math.sign(r.subs[i].w-r.subs[i+1].w);
  for(const r of reps)if(r.subs)r.subs.forEach((s,i)=>{s.kind=(i%2===0)===(ov>0)?'over':'under';delete s.w;});
  if(!reps.length||(reps.length<2&&reps[0].b-reps[0].a<1200))return null;/* 2+ sforzi, o uno solo lungo (≥20 min) */
  /* tanti lap senza struttura (durate che non si ripetono) = prove su salite o tratti di strada, non un allenamento */
  if(reps.length>=2){const ds=reps.map(r=>r.b-r.a).sort((x,y)=>x-y),md=ds[ds.length>>1];if(ds.filter(d=>Math.abs(d-md)<=md*.2).length<Math.max(2,Math.ceil(reps.length*.6)))return null;}
  else if(L.length>8)return null;
  const wa=(L[0].elapsed_time||0)<60&&L.length>1?sec(L[1].start_index):0,last=reps[reps.length-1];
  /* attivazione: sforzi nel riscaldamento prima della 1ª ripetuta (TrainerRoad li mette più corti o più bassi di quelli della serie) */
  const op=G.map(g=>({a:sec(L[g.j0].start_index),b:sec(L[g.j1].end_index)})).filter(o=>o.a>=wa&&o.b<=reps[0].a);
  /* defaticamento: lap facili dopo l'ultima ripetuta. Gli allenamenti di TrainerRoad durano 15, 30, 45, 60… min:
     finisce col lap che chiude più vicino (entro 2′) a un multiplo di 15′ dall'inizio; se nessuno ci va vicino, il lap subito dopo l'ultima ripetuta */
  let cd=null;{let best=121;for(let j=last.j1+1;j<L.length&&!hi(j);j++){const e=sec(L[j].end_index);if(!cd)cd={a:last.b,b:e};if(e-last.b>1200)break;
    const m=((e-wa)%900+900)%900,dd=Math.min(m,900-m);if(e-wa>=840&&dd<best){best=dd;cd={a:last.b,b:e};}}}
  /* serie: se i recuperi hanno due lunghezze, quelli lunghi (≥1,5× il più corto) separano le serie; ogni serie ha lo stesso numero di ripetute (almeno 2) */
  let sets=null;if(reps.length>=4){const gp=reps.slice(1).map((r,k)=>r.a-reps[k].b),sh=Math.min(...gp),cut=gp.map(g=>g>=sh*1.5&&g-sh>=60);
    if(cut.some(Boolean)){const sz=[];let n=1;cut.forEach(c=>{if(c){sz.push(n);n=1;}else n++;});sz.push(n);
      if(sz.length>=2&&sz[0]>=2&&sz.every(x=>x===sz[0])){let k=0;reps.forEach((r,i)=>{r.set=k;if(cut[i])k++;});sets={n:sz.length,per:sz[0]};}}}
  D._det={reps,wu:{a:wa,b:reps[0].a},cd,op,sets};return D._det;
}
/* ripetute dal piano abbinato: sforzi consecutivi del main set (i recuperi le separano); over/under se dentro la ripetuta i target sono diversi */
function wkPlanReps(al){
  const main=al.steps.some(s=>!s.easy&&/main/i.test(s.sec||'')),reps=[];let g=null;
  for(const s of al.steps){const w=!s.easy&&!s.ramp&&(!main||/main/i.test(s.sec||''));
    if(w&&s.found){if(!g)g=[];g.push(s);}else if(g&&(s.easy||!w||!s.found)){reps.push(g);g=null;}}if(g)reps.push(g);
  const R=reps.map(g=>{const lo=Math.min(...g.map(s=>s.lo)),dif=g.some(s=>s.lo!==lo);return {a:g[0].a,b:g[g.length-1].b,subs:dif&&g.length>=2?g.map(s=>({a:s.a,b:s.b,kind:s.lo>lo?'over':'under'})):null};});
  if(!R.length)return null;const L=R[R.length-1];return {reps:R,wu:{a:al.o,b:R[0].a},cd:al.end>L.b+30?{a:L.b,b:al.end}:null};
}
/* tipo di allenamento dal main set, con le zone di TrainerRoad (% FTP):
   Endurance 56–75 · Tempo 76–87 · Sweet Spot 88–94 · Threshold 95–105 · VO2max 106–120 · Anaerobico >120.
   Over-under = dentro le ripetute si alternano tratti sopra e sotto. Altrimenti steady (endurance…threshold) o VO2max (sopra soglia) */
function wkKind(D,R){
  if(!R?.reps?.length)return null;const A=D._a,t=A.t,ftp=ftpAt?.(D.date)||null;
  if(R.reps.some(r=>r.subs?.some(s=>s.kind==='over')&&r.subs.some(s=>s.kind==='under')))return {k:'ou',l:'Over-under'};
  if(!ftp)return null;let sw=0,sd=0;
  for(const r of R.reps){let s=0,c=0;for(let i=wkSec2i(t,r.a);i<=wkSec2i(t,r.b)&&i<t.length;i++){const w=A.w?.[i];if(w!=null){s+=+w;c++;}}if(c){sw+=s/c*(r.b-r.a);sd+=r.b-r.a;}}
  if(!sd)return null;const p=Math.round(sw/sd/ftp*100);/* limiti non rigidi: conta il numero arrotondato che vedi */
  const z=p>120?'Anaerobico':p>=106?'VO2max':p>=95?'Threshold':p>=88?'Sweetspot':p>=76?'Tempo':'Endurance';
  return {k:p>=106?'vo2':'steady',l:(p>=106?'':'Steady ')+z,p};
}
const wkTag=K=>K?`<span class="wktag wk-${K.k}" title="${K.p?'Main set al '+nf0.format(K.p)+'% dell’FTP':''}">${esc(K.l)}${K.p?' · '+nf0.format(K.p)+'%':''}</span>`:'';
/* colore rispetto alla fase precedente dello stesso tipo: watt più alti (oltre 2 W) = verde, più bassi = rosso; FC più bassa (anche 1 bpm) = verde, più alta = rosso */
const wkCw=(w,p)=>{if(w==null||p==null)return '';const d=Math.round(w)-Math.round(p);return d>2?'up':d<-2?'down':'';};
const wkCh=(h,p)=>{if(h==null||p==null)return '';const d=Math.round(h)-Math.round(p);return d>0?'down':d<0?'up':'';};
/* riscaldamento, defaticamento e frequenza cardiaca: salita a ogni ripetuta, discesa nei recuperi, discesa negli under */
function wkHr(D,R){
  if(!R?.reps?.length)return '';const A=D._a,t=A.t,ix=s=>wkSec2i(t,s),hasHR=!!A.hr?.some(x=>x>0);
  const rng=(a,b)=>{let sw=0,cw=0,sh=0,ch=0,sc=0,cc=0,mx=0,mn=1e9;for(let i=ix(a);i<=ix(b)&&i<t.length;i++){const w=A.w?.[i],h=A.hr?.[i],c=A.cad?.[i];if(w!=null){sw+=+w;cw++;}if(h>0){sh+=+h;ch++;if(h>mx)mx=+h;if(h<mn)mn=+h;}if(c>0){sc+=+c;cc++;}}
    return {w:cw?sw/cw:null,hr:ch?sh/ch:null,mx:ch?mx:null,mn:ch?mn:null,cad:cc?sc/cc:null,d:b-a};};
  const f=(v,u='')=>v!=null?nf0.format(v)+u:'—',sg=v=>v==null?'—':(v>0?'+':v<0?'−':'')+nf0.format(Math.abs(v)),cb=(v,u=' bpm')=>v==null?'—':`<b class="${v>0?'down':v<0?'up':''}">${sg(v)}${u}</b>`;/* FC: rosso se sale, verde se scende */
  /* calo della FC dopo uno sforzo che finisce in a (fase lunga fino a b) */
  const drop=(a,b)=>{if(!hasHR)return null;const s0=Math.max(rng(a-20,a).mx||0,rng(a,a+Math.min(30,b-a)).mx||0)||null,/* picco: la FC sale ancora per qualche secondo dopo lo sforzo */s30=b-a>=30?rng(a+25,a+35).hr:null,s1=b-a>=60?rng(a+55,a+65).hr:null,s2=b-a>=120?rng(a+115,a+125).hr:null,s3=b-a>=75&&Math.abs(b-a-120)>15?rng(b-10,b).hr:null;return s0&&(s30||s1)?{s0,s30,s1,s2,s3}:null;};
  /* fine dello sforzo = fine del lap più vicino (entro 150 s) al confine trovato: contano i tempi dei lap, non i watt */
  const lapE=(D.laps||[]).map(l=>Math.round(t[Math.min(t.length-1,Math.max(0,l.end_index))]-t[0]));
  const effEnd=r=>{let e=r.b,bd=151;for(const x of lapE){const d=Math.abs(x-r.b);if(d<bd&&x>r.a){bd=d;e=x;}}return e;};
  /* calo della FC dal picco: 30 s, 1 min, 2 min e fine della fase (solo i punti che la fase raggiunge) */
  const dropTxt=dr=>`da ${nf0.format(dr.s0)}: `+[[dr.s30,'30 s'],[dr.s1,'1 min'],[dr.s2,'2 min']].filter(x=>x[0]).map(([v,l])=>`${l} ${cb(v-dr.s0)}`).concat(dr.s3?[`fine ${cb(dr.s3-dr.s0)} (a ${nf0.format(dr.s3)})`]:[]).join(' · ');
  /* tutte le fasi in ordine: riscaldamento, ripetuta, recupero, ripetuta, …, defaticamento */
  const X=R.reps.map(r=>({...rng(r.a,r.b),end:rng(r.b-20,r.b).hr})),RC=[];
  let rows='',row=(cls,n,x,note,pv)=>`<tr class="${cls}"><td>${n}</td><td>${fmtClock(x.d)}</td><td class="${wkCw(x.w,pv?.w)}">${f(x.w,' W')}</td><td class="${wkCh(x.hr,pv?.hr)}">${f(x.hr)}</td><td>${x.mn!=null?`<span class="${wkCh(x.mn,pv?.mn)}">${nf0.format(x.mn)}</span>–<span class="${wkCh(x.mx,pv?.mx)}">${nf0.format(x.mx)}</span>`:'—'}</td><td>${f(x.cad)}</td><td class="small">${note||''}</td></tr>`;
  if(R.wu&&R.wu.b-R.wu.a>=20){const op=(R.op||[]).filter(o=>o.a>=R.wu.a&&o.b<=R.wu.b);
    if(!op.length)rows+=row('wkph-e','Riscaldamento',rng(R.wu.a,R.wu.b),'');
    else{if(op[0].a-R.wu.a>=20)rows+=row('wkph-e','Riscaldamento',rng(R.wu.a,op[0].a),'');
      op.forEach((o,i)=>{rows+=row('wkph-w','Attivazione '+(i+1),rng(o.a,o.b),'',i?rng(op[i-1].a,op[i-1].b):null);const e=i+1<op.length?op[i+1].a:R.wu.b;if(e-o.b>=20)rows+=row('wkph-r','Recupero',rng(o.b,e),'');});}}
  /* colori (watt, FC media, FC min e max, ognuno per conto suo): confronto con la fase dello stesso tipo prima nella stessa serie;
     la prima di una serie con la prima della serie prima (se c'è). Over/under: la ripetuta fa da serie (Under 2 con Under 1, Under 1 con Under 1 della ripetuta prima) */
  const fst=k=>R.sets?R.reps.findIndex(q=>q.set===R.reps[k].set):0,pvRep=k=>{if(!R.sets)return null;/* senza serie: nessun colore */const f=fst(k);return k>f?X[k-1]:R.sets&&R.reps[k].set>0?X[R.reps.findIndex(q=>q.set===R.reps[k].set-1)]:null;};
  const RcS={},RcB=[];let prS={};
  R.reps.forEach((r,k)=>{const x=X[k];
    rows+=row('wkph-w',R.sets?`Serie ${r.set+1} · Ripetuta ${k+1-fst(k)}`:R.reps.length>1?'Ripetuta '+(k+1):'Sforzo',x,(x.end?'FC a fine '+nf0.format(x.end):'')+(k&&x.hr&&X[0].hr?` · media ${cb(x.hr-X[0].hr)} vs 1ª`:''),pvRep(k));
    if(r.subs){const n={over:0,under:0},cur={},f1={};for(const u of r.subs){n[u.kind]++;const y=rng(u.a,u.b),e=rng(u.b-10,u.b).hr;rows+=row('wkph-s wkph-'+u.kind,(u.kind==='over'?'Over ':'Under ')+n[u.kind],y,e?'FC a fine '+nf0.format(e):'',cur[u.kind]||prS[u.kind]);cur[u.kind]=y;if(!f1[u.kind])f1[u.kind]=y;}prS=f1;}
    const nx=R.reps[k+1];if(nx&&nx.a-r.b>=30){const y=rng(r.b,nx.a),dr=drop(effEnd(r),nx.a);if(dr?.s1)RC.push({k,rate:dr.s0-dr.s1});
      const bt=R.sets&&nx.set!==r.set,sk=R.sets?r.set:0,pv=!R.sets?null:bt?RcB[RcB.length-1]:(RcS[sk]||[]).length?RcS[sk][RcS[sk].length-1]:(RcS[sk-1]||[])[0];
      rows+=row('wkph-r',bt?'Recupero tra le serie':'Recupero',y,dr?dropTxt(dr):'',pv);if(bt)RcB.push(y);else(RcS[sk]=RcS[sk]||[]).push(y);}});
  if(R.cd&&R.cd.b-R.cd.a>=20){const L0=R.reps[R.reps.length-1],dr=drop(effEnd(L0),R.cd.b);rows+=row('wkph-e','Defaticamento',rng(R.cd.a,R.cd.b),dr?dropTxt(dr):'');}
  let h=`<h4 class="ansub">Fase per fase${D.lapSrc?` <span class="small">· tempi dei lap: ${esc(D.lapSrc)}</span>`:''}</h4><div class="tscroll"><table class="t dlap wkph"><tr><th>Fase</th><th>Durata</th><th>Watt medi</th><th>FC media</th><th>FC min–max</th><th>Cadenza</th><th>Frequenza cardiaca</th></tr>${rows}</table></div>`;
  if(!hasHR)return h+'<p class="small">Quest’uscita non ha la frequenza cardiaca.</p>';
  if(X.length>=2&&X[0].hr&&X[X.length-1].hr){const dd=X[X.length-1].hr-X[0].hr,dw=X[0].w&&X[X.length-1].w?(X[X.length-1].w/X[0].w-1)*100:0;
    h+=`<p class="small">Dalla 1ª all’ultima ripetuta la FC media ${dd>=0?'sale':'scende'}: ${cb(dd)} (${cb(dd/(X.length-1))} a ripetuta)${Math.abs(dw)>=3?`, con watt ${dw>0?'più alti':'più bassi'} del ${nf0.format(Math.abs(dw))}%`:' a parità di watt'}.</p>`;}
  if(R.sets){const av=[];for(let q=0;q<R.sets.n;q++){const v=X.filter((x,k)=>R.reps[k].set===q&&x.hr);av.push(v.length?v.reduce((a,x)=>a+x.hr,0)/v.length:null);}
    if(av.every(v=>v!=null))h+=`<p class="small">FC media delle ripetute per serie: ${av.map((v,q)=>`serie ${q+1} <b>${nf0.format(v)}</b>`).join(' → ')} (${cb(av[av.length-1]-av[0])} dalla 1ª all’ultima serie).</p>`;}
  if(RC.length>=2)h+=`<p class="small">Calo della FC nel primo minuto di recupero: <b>${nf0.format(RC[0].rate)} bpm</b> dopo la 1ª, <b>${nf0.format(RC[RC.length-1].rate)} bpm</b> dopo la ${RC[RC.length-1].k+1}ª${RC[RC.length-1].rate<RC[0].rate-3?' — recuperi più lentamente man mano che ti stanchi':''}.</p>`;
  /* over-under: quanto scende la FC negli under */
  const OU=R.reps.map((r,k)=>{if(!r.subs)return null;const v=[];for(let i=1;i<r.subs.length;i++){const o=r.subs[i-1],u=r.subs[i];if(o.kind!=='over'||u.kind!=='under')continue;const top=rng(o.b-15,o.b).mx,endU=rng(u.b-10,u.b).hr;if(top&&endU)v.push(top-endU);}return v.length?{k,v}:null;}).filter(Boolean);
  if(OU.length){h+='<h4 class="ansub">Over-under: la FC scende negli under?</h4><div class="tscroll"><table class="t dlap"><tr><th>Serie</th><th>Ogni under (FC fine over → fine under)</th><th>Media</th></tr>';
    for(const o of OU){const m=o.v.reduce((a,b)=>a+b,0)/o.v.length;h+=`<tr><td>${o.k+1}</td><td>${o.v.map(x=>`${cb(-x,'')}`).join(' · ')}</td><td>${cb(-m)}</td></tr>`;}
    h+='</table></div><p class="small">Segno meno = negli under la FC scende (recuperi anche sopra soglia). Segno più = continua a salire.</p>';}
  return h;
}
/* struttura del main set: «5 × (3 × 2′ over / 2′ under)» se ogni ripetuta ha gli stessi over-under, altrimenti «N sforzi» */
function wkOuSet(R){
  const n=R.reps.length,plain=n+' sforz'+(n>1?'i':'o');
  const fd=x=>{x=Math.round(x/15)*15;const m=Math.floor(x/60),r=x%60;return m?m+'′'+(r?r+'″':''):r+'″';};
  if(R.sets&&!R.reps.some(r=>r.subs)){const md=v=>{v=[...v].sort((a,b)=>a-b);return v[v.length>>1]||0;},gp=R.reps.slice(1).map((r,k)=>[r.a-R.reps[k].b,r.set!==R.reps[k].set]);
    return `${R.sets.n} × (${R.sets.per} × ${fd(md(R.reps.map(r=>r.b-r.a)))} / ${fd(md(gp.filter(g=>!g[1]).map(g=>g[0])))}) · ${fd(md(gp.filter(g=>g[1]).map(g=>g[0])))} tra le serie`;}
  if(!R.reps.every(r=>r.subs))return plain;
  const cnt=R.reps.map(r=>r.subs.filter(u=>u.kind==='over').length);if(!cnt[0]||cnt.some(c=>c!==cnt[0]))return plain;
  const md=k=>{const v=R.reps.flatMap(r=>r.subs.filter(u=>u.kind===k).map(u=>u.b-u.a)).sort((a,b)=>a-b);return v[v.length>>1]||0;};
  const ou=`${cnt[0]} × ${fd(md('over'))} over / ${fd(md('under'))} under`;return n>1?`${n} × (${ou})`:ou;
}
/* carico dal calendario di intervals.icu l'allenamento di quel giorno */
S.WK={};
async function wkLoad(id){
  if(S.WK[id]||!window.__ck||S.K?.off)return;const it=actItem(id);if(!it||!CYC.has(it[2]))return;if(!wkOn(it[1].slice(0,10))){S.WK[id]={none:1};return;}S.WK[id]={wait:1};
  try{const d=it[1].slice(0,10),L=await iv(`/athlete/ATH/events?oldest=${d}&newest=${d}&category=WORKOUT`),kid=axsKid(id);
    const W=(Array.isArray(L)?L:[]).filter(e=>e.category==='WORKOUT'&&e.description);
    const nm=String(rnName(id)||it[6]||'').toLowerCase().replace(/^\W+/,'');
    const ev=W.find(e=>kid&&e.paired_activity_id===kid)||W.find(e=>nm&&nm.includes(String(e.name||'').toLowerCase()))||W[0]||null;
    S.WK[id]=ev?{ev,steps:wkParse(ev.description)}:{none:1};}
  catch(e){S.WK[id]={err:e.message||'Errore'};}
  S.D.html='';render();
}
const wkSec2i=(t,s)=>{const x=t[0]+s;let lo=0,hi=t.length-1;while(lo<hi){const m=(lo+hi)>>1;if(t[m]<x)lo=m+1;else hi=m;}return lo;};
const wkCol=p=>p==null?'':p>=98?'up':'down';
function wkTab(D){
  const W=S.WK[D.id],A=D._a;
  if(!A?.w)return '<p class="small">Quest’uscita non ha dati di potenza: non posso riconoscere l’allenamento.</p>';
  const K=wkClass(D,W),R=K.R;
  /* trovato in automatico dai lap (può sbagliare: lo scrivo). Niente % di riuscita e niente nome del piano */
  const det=()=>R?`<div class="wkhd"><div><span class="small">Riconosciuto automaticamente dai lap${K.c!=='d'?'':W?.ev?' (non dai dati del piano: i lap non gli somigliano)':' (uscita senza piano)'}</span><b>${R.steady?'Uscita lunga e regolare (i lap non contano)':'Main set: '+wkOuSet(R)}</b></div>${wkTag(wkKind(D,R))}</div>`+wkHr(D,R):'';
  if(K.c==='s'){const tp=wkTssPlan(W.ev),td=wkTss(D);
    return `<div class="wkhd"><div><span class="small">Piano di TrainerRoad · uscita libera</span><b>${esc(W.ev.name)}</b></div></div><div class="cgrid axsum"><div><b>${td!=null?nf0.format(td):'—'}</b><span>TSS fatto</span></div><div><b>${tp!=null?nf0.format(tp):'—'}</b><span>TSS suggerito</span></div>${td!=null&&tp?`<div><b class="${td>=tp*.9?'up':'down'}">${td>=tp?'+':'−'}${nf0.format(Math.abs(td-tp))}</b><span>differenza</span></div>`:''}</div>`+(R?'<div style="margin-top:12px">'+det()+'</div>':'')+wkText(W.ev);}
  if(K.c!=='p')return det()+(W?.ev&&!wkSolo(W.ev)?`<p class="small" style="margin-top:10px">Nel calendario c’era «${esc(W.ev.name)}», ma i lap non lo confermano: il piano non viene usato.</p>`:'');
  if(!W.steps.length)return `<h4 class="ansub">${esc(W.ev.name)}</h4><p class="small">Non riesco a leggere i passi dal testo del piano.</p>${wkText(W.ev)}`;
  if(!D.wk||D.wk.ev!==W.ev){const al=wkAlignLaps(A.t,D.laps,W.steps,ftpAt?.(D.date)||null);D.wk={ev:W.ev,al,sc:al?wkScore(A.t,A.w,al):null};}
  const {al,sc}=D.wk;if(!al||!sc)return `<h4 class="ansub">${esc(W.ev.name)}</h4><p class="small">Non trovo il piano in quest’uscita.</p>${wkText(W.ev)}`;
  const ok=sc.match>=.6,done=sc.steps.filter(s=>s.found).length,T=al.T,t=A.t;
  const fit=wkFit(D,W);
  let h=S.WA[D.id]==null?'<p class="small" style="margin:0 0 8px">Riconosciuto automaticamente: i lap somigliano al piano. Non l’hai fatto? <button class="btn ghost" data-act="wkans" data-v="0">Non l’ho fatto</button></p>':'';
  h+=`<div class="wkhd"><div><span class="small">Piano di TrainerRoad (calendario intervals.icu)</span><b>${esc(W.ev.name)}</b>${wkTag(wkKind(D,wkPlanReps(al)))}</div>
    <div class="wktot ${wkCol(sc.total)}"><span>Esecuzione</span><b>${sc.total!=null?nf0.format(sc.total)+'%':'—'}</b></div></div>
    ${ok?'':`<p class="notice bad" style="margin:6px 0">Solo il ${nf0.format(sc.match*100)}% degli sforzi del piano si ritrova in quest’uscita: probabilmente hai fatto un allenamento diverso. Il confronto qui sotto è solo indicativo.</p>`}
    <div class="cgrid axsum"><div><b>${done}/${sc.steps.length}</b><span>sforzi fatti</span></div><div><b>${sc.inband!=null?nf0.format(sc.inband)+'%':'—'}</b><span>tempo nel range</span></div>
      <div><b>${fmtClock(Math.max(0,al.end-al.o))}</b><span>allenamento</span></div></div>
    <p class="small" style="margin:2px 0 8px">Per ogni sforzo: <b>Da fare</b> = watt e durata del piano, <b>Fatto</b> = i tuoi watt medi e quanto è durato davvero. La % è la tua potenza rispetto al target: 100% = giusto, sopra 100% = più forte del piano. <span class="up">Verde</span> = fatto, <span class="down">rosso</span> = sotto o non fatto.</p>`;
  /* grafico: potenza vera e fasce del piano */
  const P=wk1hz(t,A.w,10),Wd=600,Hd=170,mx=Math.max(...al.steps.filter(s=>!s.easy).map(s=>Math.max(s.lo,s.hi)),...Array.from(P))*1.05||1,X=s=>s/T*Wd,Y=v=>Hd-v/mx*Hd;
  let pts='';const stp=Math.max(1,Math.round(T/600));for(let s=0;s<T;s+=stp)pts+=`${X(s).toFixed(1)},${Y(P[s]).toFixed(1)} `;
  const bands=al.steps.map(s=>s.easy?'':s.ramp?`<polygon points="${X(s.a)},${Y(s.lo)} ${X(s.b)},${Y(s.hi)} ${X(s.b)},${Hd} ${X(s.a)},${Hd}" fill="#0ea5e9" fill-opacity=".10"/>`:`<rect x="${X(s.a).toFixed(1)}" y="${Y(s.hi*1.02).toFixed(1)}" width="${Math.max(1.5,X(s.b)-X(s.a)).toFixed(1)}" height="${Math.max(3,Y(s.lo*.98)-Y(s.hi*1.02)).toFixed(1)}" fill="${s.found?'#16a34a':'#e5484d'}" fill-opacity=".28" stroke="${s.found?'#16a34a':'#e5484d'}" stroke-opacity=".7"/>`).join('');
  const yt=niceTicks(0,mx,3);D.wk.P=P;
  /* sforzo selezionato: resto del grafico velato, sforzo incorniciato */
  const hk=S.D.hlr?.key===D.id?S.D.hlr.wk:null,hs=hk!=null?sc.steps[hk]:null;
  const hl=hs?`<rect x="0" y="0" width="${X(hs.a).toFixed(1)}" height="${Hd}" class="wkdim"/><rect x="${X(hs.b).toFixed(1)}" y="0" width="${Math.max(0,Wd-X(hs.b)).toFixed(1)}" height="${Hd}" class="wkdim"/><rect x="${X(hs.a).toFixed(1)}" y="1" width="${Math.max(2,X(hs.b)-X(hs.a)).toFixed(1)}" height="${Hd-2}" fill="none" stroke="${hs.below?'#e5484d':'#16a34a'}" stroke-width="2" vector-effect="non-scaling-stroke"/>`:'';
  h+=`<div class="wkplot" data-t="${T}"><svg viewBox="0 0 ${Wd} ${Hd}" preserveAspectRatio="none" aria-hidden="true">${yt.map(v=>`<line x1="0" x2="${Wd}" y1="${Y(v)}" y2="${Y(v)}" class="dgl"/>`).join('')}
    <rect x="0" y="0" width="${X(al.o).toFixed(1)}" height="${Hd}" fill="#94a3b8" fill-opacity=".18"/><rect x="${X(al.end).toFixed(1)}" y="0" width="${Math.max(0,Wd-X(al.end)).toFixed(1)}" height="${Hd}" fill="#94a3b8" fill-opacity=".18"/>
    ${bands}<polyline points="${pts}" fill="none" stroke="#7b4fd6" stroke-width="1.6" vector-effect="non-scaling-stroke"/>${hl}</svg>${yt.map(v=>`<span class="yl" style="top:${(Y(v)/Hd*100).toFixed(1)}%">${nf0.format(v)}</span>`).join('')}<i class="xh"></i><b class="xv"></b></div>
    <div class="dxax wkax">${[0,.25,.5,.75,1].map(f=>`<span style="left:${f*100}%;${f===1?'transform:translateX(-100%)':''}">${fmtClock(T*f)}</span>`).join('')}</div>
    <div class="glegend" style="margin:22px 0 6px"><span><i style="background:#7b4fd6"></i>la tua potenza</span><span><i style="background:#16a34a"></i>target fatto</span><span><i style="background:#e5484d"></i>target mancato</span><span><i style="background:#cbd5e1"></i>fuori dall’allenamento</span></div>`;
  /* ogni sforzo */
  const avg=(arr,a,b)=>{if(!arr)return null;let s=0,c=0;for(let i=a;i<=b;i++){const v=arr[i];if(v>0){s+=+v;c++;}}return c?s/c:null;};
  /* durata leggibile: 40 s, 4 min, 4 min 30 s */
  const dur=x=>{x=Math.round(x);if(x<60)return x+' s';const m=Math.floor(x/60),r=x%60;return m+' min'+(r?' '+r+' s':'');};
  const durR=d=>d[0]===d[1]?dur(d[0]):d[0]%60===0&&d[1]%60===0?`${d[0]/60}–${d[1]/60} min`:dur(d[0])+' – '+dur(d[1]);
  h+=wkHr(D,wkPlanReps(al));
  h+=`<h4 class="ansub">Ogni sforzo <span class="small">· tocca per vederlo sulla mappa e sul grafico</span></h4><div class="wklist">${(()=>{const pv={};return sc.steps.map((s,k)=>{const i0=wkSec2i(t,s.a),i1=wkSec2i(t,s.b),hr=s.found?avg(A.hr,i0,i1):null,cd=s.found?avg(A.cad,i0,i1):null;
    const pk=s.lo+'-'+s.hi,pp=pv[pk];if(s.found)pv[pk]={w:s.avg,hr};
    const tg=s.lo===s.hi?`${s.lo} W`:`${s.lo}–${s.hi} W`,on=S.D.hlr?.key===D.id&&S.D.hlr.wk===k;
    const pw=!s.found?'':s.avg>s.hi*1.02?`<span class="up">${nf0.format(s.avg-s.hi)} W sopra il target</span>`:s.avg<s.lo*.98?`<span class="down">${nf0.format(s.lo-s.avg)} W sotto il target</span>`:'<span class="up">dentro il target</span>';
    const tm=!s.found?'':s.durDone>s.d[1]+10?` · ${dur(s.durDone-s.d[1])} più lungo`:s.durDone<s.d[0]-10?` · ${dur(s.d[0]-s.durDone)} più corto`:'';
    return `<button class="wkrow ${on?'on':''}" data-act="wkhl" data-v="${k}" ${s.found?'':'disabled'}><span class="wkn">${k+1}</span>
      <span class="wkpl"><small>Da fare${s.sec?' · '+esc(s.sec):''}${s.set?' · serie '+s.set:''}</small><b>${tg} per ${durR(s.d)}</b></span>
      <span class="wkdo"><small>Fatto</small>${s.found?`<b><span class="${wkCw(s.avg,pp?.w)}">${nf0.format(s.avg)} W</span> per ${dur(s.durDone)}</b><small>${pw}${tm}</small><small>nel target per il ${nf0.format(s.inband)}% del tempo${hr?` · <span class="${wkCh(hr,pp?.hr)}">${nf0.format(hr)} bpm</span>`:''}${cd?' · '+nf0.format(cd)+' rpm':''}</small>`:'<b class="down">non fatto</b>'}</span>
      <span class="wkp ${s.below?'down':'up'}">${nf0.format(s.pct)}%<small>del target</small></span></button>`;}).join('');})()}</div>`;
  return h+wkText(W.ev);
}
/* cursore sul grafico dell'allenamento: valori + punto sulla mappa; tocco = 📍 fissato */
function wkAt(e){const pl=e.target.closest?.('.wkplot');if(!pl)return null;const D=S.D.cache.get(actIdFromHash());if(!D?.wk?.sc||!D._a)return null;
  const r=pl.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),T=+pl.dataset.t,s=Math.min(T-1,Math.round(f*T)),si=wkSec2i(D._a.t,s);
  let a=0;if(D.bi){let lo=0,hi=D.bi.length-1;while(lo<hi){const m=(lo+hi)>>1;if(D.bi[m]<si)lo=m+1;else hi=m;}a=lo;}
  return {pl,D,f,s,si,a};}
function wkHover(e){const o=wkAt(e);if(!o)return;const {pl,D,f,s,si,a}=o,A=D._a,al=D.wk.al,P=D.wk.P;
  const k=D.wk.sc.steps.findIndex(x=>s>=x.a&&s<=x.b),st=al.steps.find(x=>s>=x.a&&s<x.b),w=P?.[s],hr=A.hr?.[si],cd=A.cad?.[si];
  const tg=k>=0?(()=>{const x=D.wk.sc.steps[k];return 'sforzo '+(k+1)+': '+(x.lo===x.hi?x.lo:x.lo+'–'+x.hi)+' W';})():s<al.o?'prima dell’allenamento':s>al.end?'dopo (rientro)':st?.easy?'recupero':'';
  const xh=pl.querySelector('.xh'),xv=pl.querySelector('.xv');xh.style.left=(f*100)+'%';xh.style.display='block';xv.style.display='block';
  xv.textContent=[fmtClock(s),w!=null?nf0.format(w)+' W':null,hr>0?nf0.format(hr)+' bpm':null,cd>0?nf0.format(cd)+' rpm':null,tg||null].filter(Boolean).join(' · ');
  xv.style.left=f>.6?'auto':`calc(${f*100}% + 6px)`;xv.style.right=f>.6?`calc(${(1-f)*100}% + 6px)`:'auto';
  mapCursor(D,a);}
function wkLeave(){const pl=$main.querySelector('.wkplot');if(!pl||pl.querySelector('.xh')?.style.display!=='block')return;pl.querySelectorAll('.xh,.xv').forEach(x=>x.style.display='none');const D=S.D.cache.get(actIdFromHash());if(D)mapCursor(D,null);}
$main.addEventListener('pointermove',e=>{if(e.target.closest?.('.wkplot'))wkHover(e);else wkLeave();});
$main.addEventListener('pointerdown',e=>{if(e.target.closest?.('.wkplot'))wkHover(e);});
$main.addEventListener('click',e=>{const o=wkAt(e);if(!o||!o.D.route||Date.now()-(S.D.dragT||0)<400)return;if(pinAt(o.D)!=null)return;
  S.D.pin={id:o.D.id,si:o.si};pinRedraw();});
/* testo originale del piano, con i target evidenziati */
function wkText(ev){const html=esc(String(ev.description||'').replace(/\n{2,}/g,'\n').trim()).replace(/(\d+\s*(?:-|to|and)\s*\d+|\b\d{2,3}\b)(\s*watts?)?/g,(m,a,b)=>/^\d+$/.test(a)&&+a<40?m:`<b class="wkt">${a}${b||''}</b>`).replace(/\n/g,'<br>');
  return `<details class="wktxt"><summary>📄 Istruzioni del piano</summary><p class="small">${html}</p></details>`;}
/* ---------- archivio dei segmenti (salvati dai percorsi Strava e dai preferiti) ---------- */
S.SA={map:new Map(),q:'',f:'',sort:'nome',busy:null,err:null,del:null};
function polyDec(str){const out=[];let i=0,la=0,lo=0;while(i<str.length){let b,sh=0,r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5;}while(b>=32);la+=r&1?~(r>>1):r>>1;sh=0;r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5;}while(b>=32);lo+=r&1?~(r>>1):r>>1;out.push([la/1e5,lo/1e5]);}return out;}
function ptsLen(P){let d=0;for(let i=1;i<(P?.length||0);i++)d+=hav(P[i-1][0],P[i-1][1],P[i][0],P[i][1]);return d;}
function thinPts(P,step){if(!P?.length)return [];step=Math.max(step,ptsLen(P)/1500);/* al massimo ~1500 punti, ma sempre tutta la traccia */
  const f=p=>{const o=[+(+p[0]).toFixed(5),+(+p[1]).toFixed(5),p[2]!=null?Math.round(p[2]*10)/10:null];if(p[3]!=null)o.push(Math.round(p[3]*10)/10);return o;};const o=[f(P[0])];let acc=0;for(let i=1;i<P.length;i++){acc+=hav(P[i-1][0],P[i-1][1],P[i][0],P[i][1]);if(acc>=step||i===P.length-1){o.push(f(P[i]));acc=0;}}return o;}
function routePoly(P){return polyIdx(P).map(i=>[P[i][0],P[i][1]]);}
function polyIdx(P){/* traccia per le mappe: indici dei punti dove la strada curva (scarto max ~4 m), al massimo ~4000 punti */
  if(!P?.length)return [];const n=P.length,kx=111320*Math.cos(P[0][0]*Math.PI/180),ky=110540,X=P.map(p=>[p[1]*kx,p[0]*ky]);
  const run=tol=>{const keep=new Uint8Array(n);keep[0]=keep[n-1]=1;const st=[[0,n-1]],t2=tol*tol;
    while(st.length){const [a,b]=st.pop();if(b<=a+1)continue;const ax=X[a][0],ay=X[a][1],dx=X[b][0]-ax,dy=X[b][1]-ay,L=dx*dx+dy*dy;let mi=-1,md=t2;
      for(let i=a+1;i<b;i++){const px=X[i][0]-ax,py=X[i][1]-ay,t=L?Math.max(0,Math.min(1,(px*dx+py*dy)/L)):0,qx=px-t*dx,qy=py-t*dy,d=qx*qx+qy*qy;if(d>md){md=d;mi=i;}}
      if(mi>0){keep[mi]=1;st.push([a,mi],[mi,b]);}}
    const o=[];for(let i=0;i<n;i++)if(keep[i])o.push(i);return o;};
  let tol=4,o=run(tol);while(o.length>4000&&tol<300){tol*=1.6;o=run(tol);}return o;}
async function saSave(list){/* list: [{id,name,dist,grade,elev,cat,start,end,pts,star}] */
  if(!list.length)return;const cur=(await S.db.doc('segarch/all').get()).data()?.items||{};let ch=false;
  for(const x of list){const o=cur[x.id]||{};const n={...o,...Object.fromEntries(Object.entries(x).filter(([k,v])=>v!=null&&!(k==='name'&&o.own))),star:!!(o.star||x.star),at:o.at||new Date().toISOString()};if(JSON.stringify(n)!==JSON.stringify(o)){cur[x.id]=n;ch=true;}}
  if(ch) await S.db.doc('segarch/all').set({items:cur});
}
async function saStarred(){
  if(S.SA.busy)return;S.SA.busy='Leggo i segmenti preferiti da Strava…';S.SA.err=null;render();
  try{const list=[];for(let pg=1;pg<=5;pg++){const j=await sgApi(`/segments/starred?per_page=100&page=${pg}`);if(!Array.isArray(j)||!j.length)break;list.push(...j);if(j.length<100)break;}
    const out=[];let k=0;
    for(const x of list){k++;S.SA.busy=`Preferiti: ${k}/${list.length}…`;render();
      let pts=S.SA.map.get(String(x.id))?.pts;if(!pts?.length||pts[0][2]==null){try{pts=await segStreamPts(x.id)||pts;}catch(e){if(/troppe richieste/.test(e.message))throw e;}
        if(!pts?.length){try{const d=await sgApi('/segments/'+x.id);if(d?.map?.polyline)pts=thinPts(polyDec(d.map.polyline),25);}catch(e){if(/troppe richieste/.test(e.message))throw e;}}}
      out.push({id:String(x.id),name:x.name,dist:x.distance,grade:x.average_grade,elev:x.elevation_high!=null&&x.elevation_low!=null?Math.round(x.elevation_high-x.elevation_low):null,cat:x.climb_category||0,start:x.start_latlng,end:x.end_latlng,pts,star:true});}
    await saSave(out);flash(`${out.length} segmenti preferiti nell’archivio.`);
  }catch(e){S.SA.err=e.message||'Errore';}
  S.SA.busy=null;render();
}
async function saOpen(id){
  anRecAdd('s:'+id);
  let x=saGet(id);if(!x)return;
  if(x.mine){dsAn(MS,x.id);return;}
  const cut=x.pts?.length&&x.dist&&(x.pts[x.pts.length-1][3]!=null?x.pts[x.pts.length-1][3]-x.pts[0][3]:ptsLen(x.pts))<x.dist*.97;/* tracce salvate tagliate dalla versione precedente */
  if(!x.pts?.length||cut||x.pts.some(p=>p[2]==null)){flash('Scarico la traccia con la quota da Strava…');try{const pts=await segStreamPts(x.id);if(pts?.length){x={...x,pts};saSave([{id:x.id,pts}]).catch(()=>{});}}catch(e){}}
  if(!x.pts?.length){flash('Per questo segmento non ho la traccia: aprilo da un percorso Strava che lo contiene.');return;}
  const sg={id:x.id,name:x.name,dist:x.dist,grade:x.grade,elev:x.elev,cat:x.cat,i0:0,i1:x.pts.length-1,km0:0};
  S.AN.tab='analizza';S.AN.parent=null;S.AN.route={name:x.name,src:'strava',seg:sg,pts:x.pts.map(p=>p.slice(0,4))};S.AN.wx=null;S.D.csel=null;
  if(location.hash!=='#analisi')location.hash='#analisi';anRefresh();if(S.AN.useWx)setTimeout(anWeather,50);anOSM().catch(()=>{});
  if(!S.SG.det[x.id]) sgApi('/segments/'+x.id).then(j=>{S.SG.det[x.id]={pr:j?.athlete_segment_stats?.pr_elapsed_time||null,prDate:j?.athlete_segment_stats?.pr_date||null,n:j?.athlete_segment_stats?.effort_count||0,kom:j?.xoms?.kom||null,qom:j?.xoms?.qom||null};S.D.html='';render();}).catch(()=>{S.SG.det[x.id]={};});
}
/* traccia completa di un segmento (con la quota) dagli stream di Strava */
async function segStreamPts(id){
  const j=await sgApi(`/segments/${id}/streams?keys=latlng,altitude,distance&key_by_type=true&resolution=high&series_type=distance`);
  const by={};(Array.isArray(j)?j:Object.entries(j||{}).map(([k,v])=>({type:k,...v}))).forEach(x=>{by[x.type]=x.data;});
  if(!by.latlng?.length) return null;
  return thinPts(by.latlng.map((p,i)=>[p[0],p[1],by.altitude?.[i]??null,by.distance?.[i]??null]),10);
}
/* ---------- mappa navigabile con più tracce (archivio segmenti e percorsi) ---------- */
S.MM={};
const mmX=(lo,z)=>(lo+180)/360*256*2**z,mmY=(la,z)=>{const r=la*Math.PI/180;return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*256*2**z;};
function polyEnc(P){let o='',pla=0,plo=0;const e=v=>{v=v<0?~(v<<1):v<<1;let r='';while(v>=32){r+=String.fromCharCode((32|(v&31))+63);v>>=5;}return r+String.fromCharCode(v+63);};for(const p of P){const la=Math.round(p[0]*1e5),lo=Math.round(p[1]*1e5);o+=e(la-pla)+e(lo-plo);pla=la;plo=lo;}return o;}
