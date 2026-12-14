/* ================= DISCESE (solo MTB / E-MTB): salvate in descents/all, riconosciute sul GPS dell'uscita, senza richieste a Strava ================= */
const DS={map:new Map(),ver:0,ready:false,sel:null,pending:null,strava:null,open:null,q:'',sort:'nome'};
/* le salite usano le stesse funzioni (tutti gli sport): salvate in climbs/all, con classifiche separate Bici / E-bike / A piedi */
const SL={map:new Map(),ver:0,ready:false,sel:null,pending:null,strava:null,open:null,q:'',sort:'nome',up:true};
Object.assign(DS,{kind:'d',up:false,tab:'discese',doc:'descents/all',pl:'ds',scope:'bp',w:{uno:'discesa',Uno:'Discesa',tante:'discese',Tante:'Discese',nuova:'Nuova discesa',salvata:'Discesa salvata.',nessuna:'Nessuna discesa salvata',gruppo:'Per Bike Park',cerca:'Cerca per nome o Bike Park…',dove:'un’uscita MTB o E-MTB'}});
Object.assign(SL,{kind:'g',tab:'salite',doc:'climbs/all',pl:'sl',scope:'town',w:{uno:'salita',Uno:'Salita',tante:'salite',Tante:'Salite',nuova:'Nuova salita',salvata:'Salita salvata.',nessuna:'Nessuna salita salvata',gruppo:'Per città',cerca:'Cerca per nome o città…',dove:'un’uscita'}});
/* i tuoi segmenti: come le salite (tutti gli sport), salvati solo nell'app in mysegs/all */
const MS={map:new Map(),ver:0,ready:false,sel:null,pending:null,strava:null,open:null,q:'',sort:'nome',up:true,seg:true};
const dsK=k=>k==='g'?SL:k==='m'?MS:DS;
const SLGR=[['bike','Bici'],['ebike','E-bike'],['foot','A piedi'],['other','Altri sport']];
const W_F={la:'la',una:'una',della:'della',questa:'questa',quella:'quella',gia:'salvata'};
Object.assign(DS.w,W_F);Object.assign(SL.w,W_F);
Object.assign(MS,{kind:'m',tab:'segmenti',doc:'mysegs/all',pl:'ms',scope:'town',w:{uno:'segmento',Uno:'Segmento',tante:'segmenti',Tante:'Segmenti',nuova:'Nuovo segmento',salvata:'Segmento salvato.',nessuna:'Nessun segmento salvato',gruppo:'Per città',cerca:'Cerca per nome o città…',dove:'un’uscita'}});
Object.assign(MS.w,{la:'il',una:'un',della:'del',questa:'questo',quella:'quello',gia:'salvato'});
const slGroup=sp=>/^E(MountainBike|Bike)Ride$/.test(sp||'')?'ebike':CYC.has(sp)?'bike':/Run|Walk|Hike/.test(sp||'')?'foot':'other';
const slGroupName=g=>SLGR.find(x=>x[0]===g)[1];
const actSport=D=>actItem(String(D.id))?.[2]||D.sport||'';
const dsM=(p,q)=>{const k=111320,x=(p[1]-q[1])*k*Math.cos(p[0]*Math.PI/180),y=(p[0]-q[0])*k;return Math.hypot(x,y);};
const dsOk=l=>Array.isArray(l)&&(l[0]||l[1]);
/* distanza di un punto da una traccia (tratto per tratto) */
function dsToLine(p,line){
  const k=111320,c=Math.cos(p[0]*Math.PI/180);let best=Infinity,px=null,py=null;
  for(const q of line){if(!dsOk(q))continue;const x=(q[1]-p[1])*k*c,y=(q[0]-p[0])*k;
    if(px==null)best=Math.min(best,Math.hypot(x,y));else{const dx=x-px,dy=y-py,l=dx*dx+dy*dy,f=l?Math.max(0,Math.min(1,-(px*dx+py*dy)/l)):0;best=Math.min(best,Math.hypot(px+f*dx,py+f*dy));}
    px=x;py=y;}
  return best;
}
/* quota parte dei punti intermedi di a che stanno vicino alla traccia b */
function dsCover(a,b,max){const n=Math.min(20,a.length);let ok=0;for(let k=0;k<n;k++){if(dsToLine(a[Math.round(k*(a.length-1)/Math.max(1,n-1))],b)<=max)ok++;}return n?ok/n:0;}
const dsCan=(D,K=DS)=>!!(D&&(K.up||D.descents)&&D._a?.dist&&D._a?.alt&&D._s?.location);
/* dislivello del tratto: negativo per le discese, positivo (up) per le salite */
function dsDrop(D,i0,i1,up){
  const A=D._a.alt,sm=i=>{let s=0,c=0;for(let q=Math.max(i0,i-3);q<=Math.min(i1,i+3);q++)if(A[q]!=null){s+=+A[q];c++;}return c?(up?-s:s)/c:null;};
  let ref=null,dn=0;for(let i=i0;i<=i1;i++){const v=sm(i);if(v==null)continue;if(ref==null)ref=v;else if(v<ref-1){dn+=ref-v;ref=v;}else if(v>ref+1)ref=v;}return dn;
}
function dsPts(D,i0,i1){const L=D._s.location,d=D._a.dist,o=[];let last=-1e9;
  for(let i=i0;i<=i1;i++){if(!dsOk(L[i])||(d[i]-last<20&&i<i1))continue;last=d[i];o.push([+L[i][0].toFixed(5),+L[i][1].toFixed(5)]);}return o;}
const dsIdx=(D,m)=>{const d=D._a.dist;let lo=0,hi=D.n-1;while(lo<hi){const k=(lo+hi)>>1;if(d[k]<m)lo=k+1;else hi=k;}return lo;};
/* tutti i passaggi di una discesa salvata in quest'uscita: stessa partenza, stesso arrivo e punti intermedi uguali */
function dsFind(D,it){
  const L=D._s.location,d=D._a.dist,out=[];if(!it.pts?.length)return out;
  const a=it.pts[0],b=it.pts[it.pts.length-1];let bi=-1,bd=35,skip=-1;
  const tryAt=s=>{let e=-1,ed=35;for(let j=s+1;j<D.n&&d[j]-d[s]<=it.len*1.2+50;j++){if(d[j]-d[s]<it.len*.8-50||!dsOk(L[j]))continue;const x=dsM(L[j],b);if(x<ed){ed=x;e=j;}}
    if(e<0)return;const seg=L.slice(s,e+1);if(dsCover(it.pts,seg,40)<.9||dsCover(dsPts(D,s,e),it.pts,40)<.9)return;out.push({i0:s,i1:e});skip=e;};
  for(let i=0;i<D.n;i++){if(i<=skip||!dsOk(L[i]))continue;const x=dsM(L[i],a);if(x<bd){bd=x;bi=i;}else if(bi>=0&&x>60){tryAt(bi);bi=-1;bd=35;}}
  if(bi>=0)tryAt(bi);
  return out;
}
/* potenza normalizzata del passaggio: serie a 1 Hz, media mobile di 30 s (come per l'uscita intera); sotto i 30 s non esiste */
function dsNP(D,i0,i1){
  const A=D._a,t=A.t,w=A.w;if(!w)return null;const N=Math.round(t[i1]-t[i0])+1;if(!(N>=30))return null;
  const p=new Float64Array(N);let any=false;
  for(let i=i0;i<=i1;i++){const k=Math.round(t[i]-t[i0]),v=Number(w[i])||0;if(k<0||k>=N)continue;p[k]=v;if(v>0)any=true;const g=i<i1?Math.round(t[i+1]-t[i0])-k:1;if(g>1&&g<=5)for(let q=1;q<g&&k+q<N;q++)p[k+q]=v;}
  if(!any)return null;let acc=0,s4=0,c=0;for(let k=0;k<N;k++){acc+=p[k];if(k>=30)acc-=p[k-30];if(k>=29){s4+=Math.pow(Math.max(0,acc/30),4);c++;}}
  return Math.round(Math.pow(s4/c,.25));
}
/* potenza media / NP e bici di un passaggio: la riga sopra il tempo */
const dsBike=act=>{const it=actItem(String(act));if(!it||!CYC.has(it[2]))return '';const b=rideBikeAny(it);return b?bikeName(b):S.G.map?'Senza bici':'';};
const dsAbove=(p,act)=>[p.w||p.np?`${segW(p)?nf0.format(segW(p)):'—'} / NP ${p.np?nf0.format(p.np):'—'} W`:'',dsBike(act)].filter(Boolean).map(esc).join(' · ');
function dsRun(D,i0,i1){
  const A=D._a,t=A.t,len=A.dist[i1]-A.dist[i0],el=Math.max(1,Math.round(t[i1]-t[i0]));
  const avg=a=>{if(!a)return null;let s=0,c=0;for(let i=i0;i<=i1;i++)if(a[i]>0){s+=+a[i];c++;}return c?Math.round(s/c):null;};
  let mx=0;if(A.vel)for(let i=i0;i<=i1;i++)if(A.vel[i]>mx)mx=+A.vel[i];
  const s=segTimes(A,i0,i1);
  return {a:Math.round(A.dist[i0]),b:Math.round(A.dist[i1]),el,sp:len/el*3.6,max:mx?mx*3.6:null,hr:avg(A.hr),w:s.w,wm:s.wm,mv:s.mv,cs:s.cs,np:dsNP(D,i0,i1)};
}
/* discese (o salite) salvate presenti in quest'uscita, numerate in ordine di percorso */
function dsList(D,K=DS){
  if(!dsCan(D,K))return [];const C='_c'+K.kind;if(D[C]&&D[C].ver===K.ver)return D[C].list;
  const list=[];
  for(const it of K.map.values()){const saved=it.runs?.[String(D.id)];
    const P=saved?saved.p.map(r=>({i0:dsIdx(D,r.a),i1:dsIdx(D,r.b)})):dsFind(D,it);
    for(const p of P)if(p.i1>p.i0)list.push({id:it.id,it,...p,run:{...dsRun(D,p.i0,p.i1),...(K.up?{sport:saved?.sport||actSport(D)}:{})},drop:dsDrop(D,p.i0,p.i1,K.up),len:D._a.dist[p.i1]-D._a.dist[p.i0]});}
  list.sort((x,y)=>x.i0-y.i0);D[C]={ver:K.ver,list};return list;
}
async function dsMod(fn,K=DS){const cur=(await S.db.doc(K.doc).get()).data()?.items||{};fn(cur);K.map=new Map(Object.entries(cur));K.ver++;await S.db.doc(K.doc).set({items:cur});}
const dsNewRuns=(D,K)=>({d:D.date,p:[],...(K.up?{sport:actSport(D)}:{})});
/* i passaggi riconosciuti per la prima volta vengono memorizzati */
function dsAuto(D,K=DS){
  if(!K.ready||K.busy||!dsCan(D,K))return;const k=String(D.id),nw=dsList(D,K).filter(x=>!x.it.runs?.[k]);if(!nw.length)return;
  K.busy=true;setTimeout(()=>dsMod(cur=>{for(const x of nw){const it=cur[x.id];if(!it)continue;it.runs=it.runs||{};const r=it.runs[k]||(it.runs[k]=dsNewRuns(D,K));if(!r.p.some(p=>p.a===x.run.a))r.p.push(x.run);}},K)
    .then(()=>{K.busy=false;S.D.html='';render();}).catch(()=>{}),0);
}
const dsPasses=it=>Object.entries(it.runs||{}).flatMap(([act,r])=>r.p.map(p=>({act,d:r.d,...(r.sport?{sport:r.sport}:{}),...p}))).sort((x,y)=>segT(x)-segT(y));
const dsMeta=(len,drop,up)=>`${nf2.format(len/1000)} km · ${up?'+':'−'}${nf0.format(drop)} m${up?` · ${nf1.format(drop/Math.max(1,len)*100)}%`:''}`;
const slVam=(it,el)=>nf0.format((it.drop||0)/el*3600)+' m/h';
function dsRanks(P,it,act,a,up){if(!P.length)return '';const best=segT(P[0]);
  return P.map((p,i)=>{const t=segT(p),w=segW(p);return `<button class="effrow attb ${p.act===act&&p.a===a?'tod':''} ${S.av?.j.act===p.act&&S.av.j.a===p.a?'on':''}" data-att="p" data-id="${esc(p.act)}" data-a="${p.a}" data-b="${p.b}" data-date="${esc(p.d)}" data-name="${esc(it.name)}"><div><span class="mono"><b>${i+1}. ${fmtClock(t)}</b></span> ${i?`<span class="down">+${fmtClock(t-best)}</span>`:'🏆'} <b>${nf1.format(segSp(p))} km/h</b>
    <div class="small">${[itDate(p.d),w?nf0.format(w)+' W':'',p.np?'NP '+nf0.format(p.np):'',p.hr?nf0.format(p.hr)+' bpm':'',kgTxt(p.d),up?slVam(it,t):p.max?'max '+nf1.format(p.max)+' km/h':'',dsBike(p.act)].filter(Boolean).map(esc).join(' · ')}</div>${p.mv!=null?`<div class="small">${segNoPed(p)}</div>`:''}</div><span>›</span></button>`;}).join('');}
function dsPassTable(it,act,a,K=DS){const P=dsPasses(it);
  bikeNeed();attNeed(K,it);
  const bar=P.length?`<div class="anrow" style="margin:8px 0 4px">${act?'':segPBtn()}<span class="small">tocca un tempo per vedere quel passaggio</span></div>`:'';
  if(!K.up)return bar+dsRanks(P,it,act,a,false);
  /* salite: una classifica per gruppo, i tempi in e-bike non si confrontano con quelli senza motore */
  return bar+SLGR.map(([g,n])=>{const L=P.filter(p=>slGroup(p.sport)===g);return L.length?`<h4 style="margin:12px 0 4px">${n} · ${L.length} ${L.length===1?'tempo':'tempi'}</h4>`+dsRanks(L,it,act,a,!K.seg):'';}).join('');}
/* scheda di un passaggio: come quella dei segmenti */
function dsRow(D,x,n,K){
  const h=S.D.hlr,on=!!h&&h.key===mwKey(D)&&h.i0===x.i0&&h.i1===x.i1,k=String(D.id),r=x.run;
  const grp=K.up?slGroup(r.sport):null,others=dsPasses(x.it).filter(p=>!(p.act===k&&p.a===r.a)&&(!grp||slGroup(p.sport)===grp)),best=others[0],rec=!best||segT(r)<=segT(best),gap=rec?null:segT(r)-segT(best),cnt=others.length+1;
  const cmp=!best?`<span class="muted">primo passaggio${grp?' ('+slGroupName(grp)+')':''}</span>`:rec?`<span class="up">il tuo record su ${cnt} volte${grp?' ('+slGroupName(grp)+')':''}</span>`:`<span class="down">+${fmtClock(gap)}</span> <span class="muted">dal record ${fmtClock(segT(best))}</span>`;
  let det='';
  if(on){const mx=Math.max(segT(r),best?segT(best):0),wkg=S.P.weight;
    det=`<div class="sgdet" data-card="${k}|${x.i0}|${x.i1}"><div class="cgrid">
      <div><b>${fmtClock(segT(r))}</b><span>tempo</span></div><div><b>${nf1.format(segSp(r))} km/h</b><span>velocità media</span></div>
      ${K.up&&!K.seg?`<div><b>${slVam({drop:x.drop},segT(r))}</b><span>VAM</span></div><div><b>+${nf0.format(x.drop)} m</b><span>dislivello</span></div>`:r.max?`<div><b>${nf1.format(r.max)} km/h</b><span>velocità max</span></div>`:''}
      ${segStopCells(r)}
      ${segW(r)?`<div><b>${nf0.format(segW(r))} W${wkg?` · ${nf2.format(segW(r)/wkg)} W/kg`:''}</b><span>potenza media</span></div>`:''}
      ${r.hr?`<div><b>${nf0.format(r.hr)} bpm</b><span>FC media</span></div>`:''}
      <div><b>${nf1.format(x.drop/Math.max(1,x.len)*100)}%</b><span>pendenza media</span></div></div>
      ${best?`<div class="sgcmp"><div><span>${dayLbl(D.date)}</span><i class="${rec?'rec':'cur'}" style="width:${(segT(r)/mx*100).toFixed(1)}%"></i><b>${fmtClock(segT(r))}</b></div><div><span>${rec?'Miglior altro':'Record'}</span><i style="width:${(segT(best)/mx*100).toFixed(1)}%"></i><b>${fmtClock(segT(best))} · ${itDate(best.d)}</b></div></div>`:''}
      <div class="anrow sgbtns"><button class="btn ghost" data-act="dc-zoom" data-k="${K.kind}" data-i0="${x.i0}" data-i1="${x.i1}">🔍 Analizza nei grafici</button><button class="btn ghost" data-act="dc-an" data-k="${K.kind}" data-v="${x.id}" data-i0="${x.i0}" data-i1="${x.i1}">Apri in Analisi</button>${segPBtn()}<button class="btn ghost" data-act="dc-forget" data-k="${K.kind}" data-v="${x.id}" data-a="${r.a}">Togli da quest’uscita</button></div>
      ${komTxt(komSeg(x.it))?`<p class="small">${esc(komTxt(komSeg(x.it)))}</p>`:''}${dsPassTable(x.it,k,r.a,K)}</div>`;
    const av=attPanel(`${k}|${x.i0}|${x.i1}`,best?{el:segT(best),date:best.d}:null,K.up&&!K.seg?x.drop:0,x.len,det,{id:x.it.id,name:x.it.name,dist:x.len,grade:(K.up?1:-1)*x.drop/Math.max(1,x.len)*100,elev:x.drop,cat:0});if(av)det=`<div class="sgdet" data-card="${k}|${x.i0}|${x.i1}">${av}${dsPassTable(x.it,k,r.a,K)}</div>`;}
  return `<div class="sgrow ${on?'on':''}"><button class="sgmain" data-act="dc-hl" data-k="${K.kind}" data-i0="${x.i0}" data-i1="${x.i1}"><span class="sgt"><b>${n}. ${esc(x.it.name)}</b>${best&&rec?'<span class="sgb gold">🏆 Record</span>':''}</span>
    <span class="small">km ${nf1.format(D._a.dist[x.i0]/1000)} · ${dsMeta(x.len,x.drop,K.up)}</span>${(()=>{const c=`${k}|${x.i0}|${x.i1}`,v=on&&S.av?.card===c&&!S.av.wait&&!S.av.err?S.av:null,p=v&&dsPasses(x.it).find(p=>p.act===v.j.act&&p.a===v.j.a),ab=v?(p?dsAbove(p,p.act):''):dsAbove(r,k),hd=`<span class="sgtm"><b class="mono">${fmtClock(segT(r))}</b> ${cmp}</span>`;return (ab?`<span class="small">${ab}</span>`:'')+(on?attHead(c,best?segT(best):0,hd):hd);})()}</button>${det}</div>`;
}
/* segmenti Strava già presenti nell'uscita che scendono (nessuna richiesta in più) */
const dsSegs=(D,K)=>(D.segs||[]).map((g,i)=>{const A=D._a.alt,len=D._a.dist[g.i1]-D._a.dist[g.i0],s=K.up?-1:1,net=((A[g.i0]??0)-(A[g.i1]??0))*s;return {g,i,len,drop:dsDrop(D,g.i0,g.i1,K.up),ok:g.grade*s<=-2||(len>0&&net/len>=.02)};}).filter(x=>x.ok&&x.len>0);
function dsForm(D,K){
  const P=K.pending;if(!P||P.id!==D.id)return '';const len=D._a.dist[P.i1]-D._a.dist[P.i0];
  const sim=P.sim&&K.map.get(P.sim),W=K.w,b=a=>`data-act="${a}" data-k="${K.kind}"`;
  return `<div class="climb sel dsform"><div class="ch"><b>${W.nuova}</b><span class="small">${dsMeta(len,dsDrop(D,P.i0,P.i1,K.up),K.up)}</span></div>
    ${sim?`<p class="small">Ho trovato ${W.una} ${W.uno} uguale o molto simile già ${W.gia}: <b>${esc(sim.name)}</b> (${dsMeta(sim.len,sim.drop,K.up)}). Vuoi usare ${W.quella}?</p><div class="anrow"><button class="btn" ${b('dc-use')}>Usa “${esc(sim.name)}”</button><button class="btn ghost" ${b('dc-new')}>No, è un’altra</button><button class="btn ghost" ${b('dc-cancel')}>Annulla</button></div>`
    :`<div class="f"><label>Nome ${W.della} ${W.uno}</label><input class="dsname" data-k="${K.kind}" value="${esc(P.name)}" placeholder="${K.seg?'es. Rettilineo del fiume':K.up?'es. Salita al passo':'es. Sentiero del bosco'}" autocomplete="off"></div><div class="anrow"><button class="btn" ${b('dc-ok')}>Salva</button><button class="btn ghost" ${b('dc-cancel')}>Annulla</button></div>`}</div>`;
}
const G0=(D,K)=>dsSegs(D,K).some(x=>String(x.g.id)===K.pending.seg);
/* dove eri nella lista prima di aggiungere: ci torni dopo Salva o Annulla */
function dsKeep(K){const w=document.querySelector('.mwin');K.at={y:window.scrollY,w:w?w.scrollTop:0,fs:!!S.D.mwFs,tab:S.D.mwTab};}
function dsBack(K){const p=K.at;if(!p)return;K.at=null;S.D.mwTab=p.tab;if(!mwWide())mwFs(p.fs);dsRedraw();const w=document.querySelector('.mwin');if(w)w.scrollTop=p.w;window.scrollTo(0,p.y);}
/* sezione Discese / Salite dell'uscita */
function dsTab(D,K=DS){
  const auto=()=>K.up?dClimbs(D):dDescents(D);
  if(!dsCan(D,K)||!D.route||!K.ready)return auto();
  const L=dsList(D,K),sv=K.strava===D.id,W=K.w,k=`data-k="${K.kind}"`;
  let h=`<div class="anrow" style="margin-bottom:10px"><button class="btn ghost ${sv?'on':''}" data-act="dc-strava" ${k}>Cerca ${W.uno} da Strava</button><button class="btn ghost" data-act="dc-add" ${k} title="Seleziona ${W.una} ${W.uno} a mano" aria-label="Seleziona ${W.una} ${W.uno} a mano">＋</button></div>`+(sv&&K.pending?.seg&&G0(D,K)?'':dsForm(D,K));
  if(sv){const G=dsSegs(D,K);h+=G.length?G.map(x=>{const have=L.some(y=>Math.abs(y.i0-x.g.i0)<15&&Math.abs(y.i1-x.g.i1)<15);
      return `<div class="climb"><div class="ch"><b>${esc(sgNm(x.g.id,x.g.name))}</b><span class="small">${dsMeta(x.len,x.drop,K.up)}</span><span style="flex:1"></span><button class="linkbtn" data-act="dc-hl" ${k} data-i0="${x.g.i0}" data-i1="${x.g.i1}">Mostra sulla mappa</button> · ${have?'<span class="small">✓ già salvata</span>':`<button class="linkbtn" data-act="dc-pick" ${k} data-v="${x.i}">Aggiungi</button>`}</div></div>`+(K.pending?.seg===String(x.g.id)?dsForm(D,K):'');}).join('')
    :`<p class="small">Nessun segmento Strava in ${K.up?'salita':'discesa'} in quest’uscita.</p>`;}
  h+=L.length?L.map((x,i)=>dsRow(D,x,i+1,K)).join(''):`<p class="small">Nessuna ${W.uno} salvata in quest’uscita.</p>`;
  return h+`<h3 style="margin:22px 0 8px">Rilevate in automatico</h3>`+auto();
}
/* scheda Segmenti dell'uscita: i tuoi (aggiunti a mano) e sotto quelli di Strava */
function msTab(D){
  const K=MS,sync=S.mcp&&/^\d+$/.test(String(D.id))&&D.src!=='file'?'<div class="anrow" style="margin-bottom:10px"><button class="btn ghost" data-act="dc-resync" data-k="m">Aggiorna segmenti da Strava</button></div>':'';
  if(!dsCan(D,K)||!D.route||!K.ready)return sync+actSegList(D);
  const L=dsList(D,K);
  return `<div class="anrow" style="margin-bottom:10px"><button class="btn ghost" data-act="dc-add" data-k="m" title="Seleziona un segmento a mano" aria-label="Seleziona un segmento a mano">＋</button></div>`+dsForm(D,K)
    +(L.length?L.map((x,i)=>dsRow(D,x,i+1,K)).join(''):'<p class="small">Nessun segmento tuo salvato in quest’uscita.</p>')
    +'<h3 style="margin:22px 0 8px">Segmenti di Strava</h3>'+sync+actSegList(D);
}
/* segmenti salvati che Strava non ha messo in quest'uscita: cercati sul GPS dell'uscita e aggiunti (tempo, FC e watt della stessa uscita) */
function gpsSegs(D){
  if(!D?.n||!D._a?.t||!D._a.dist||!D._s?.location||D._gs===S.SA.map)return;
  const it=actItem(String(D.id));if(it&&!CYC.has(it[2]))return;
  D._gs=S.SA.map;if(D._segsS===undefined)D._segsS=D.segs||null;
  const A=D._a,have=D._segsS||[],add=[],cells=new Set();for(const p of D._s.location)if(p&&dsOk(p))cells.add(ctCell(p));
  const near=p=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(cells.has(ctCell(p,i,j)))return true;return false;};
  for(const [id,x] of S.SA.map){
    if(!(x.pts?.length>1&&x.dist>0)||!near(x.pts[0])||!near(x.pts[x.pts.length-1]))continue;
    for(const {i0,i1} of dsFind(D,{pts:x.pts,len:x.dist})){
      if(have.some(g=>String(g.id)===String(id)&&Math.min(g.i1,i1)>Math.max(g.i0,i0)))continue;
      const r=dsRun(D,i0,i1);let c=0,n=0;if(A.cad)for(let i=i0;i<=i1;i++)if(A.cad[i]>0){c+=+A.cad[i];n++;}
      add.push({gps:true,id:/^\d+$/.test(id)?+id:id,name:x.name,dist:x.dist,grade:x.grade??0,elev:x.elev,cat:x.cat||0,el:r.el,w:r.w,hr:r.hr,cad:n?c/n:null,i0,i1,km0:A.dist[i0]/1000});
    }
  }
  D.segs=add.length?[...have,...add].sort((a,b)=>a.i0-b.i0):D._segsS||undefined;
}
/* selezione a mano: due cursori accanto alla mappa (sotto sul telefono) */
const dsAt=(D,i)=>'km '+nf3.format(D._a.dist[i]/1000)+' · '+fmtClock(Math.round(D._a.t[i]-D._a.t[0]));
/* il campione che sta 1 secondo prima (dir=-1) o dopo (dir=1) */
function dsStep(D,i,dir){const t=D._a.t;let j=i+dir;while(j>0&&j<D.n-1&&dir*(t[j]-t[i])<1)j+=dir;return Math.max(0,Math.min(D.n-1,j));}
function dsSelPanel(D,K){
  const s=K.sel,tot=Math.floor(D._a.dist[D.n-1]),r={i0:s.ia,i1:s.ib};
  const arrow=(k,d,ch)=>`<button class="btn ghost" data-act="dc-step" data-k="${K.kind}" data-e="${k}" data-v="${d}" title="1 secondo ${d<0?'indietro':'avanti'}" aria-label="1 secondo ${d<0?'indietro':'avanti'}">${ch}</button>`;
  return `<h3 style="margin:0 0 10px">Seleziona ${K.w.la} ${K.w.uno}</h3>
    ${[['a','Inizio'],['b','Fine']].map(([k,l])=>`<div class="f"><label>${l}: <b data-dsv="${k}">${dsAt(D,s['i'+k])}</b></label><div style="display:flex;gap:6px;align-items:center">${arrow(k,-1,'‹')}<input type="range" data-dsr="${k}" data-k="${K.kind}" min="0" max="${tot}" step="10" value="${Math.round(s[k])}" style="flex:1;min-width:0">${arrow(k,1,'›')}</div></div>`).join('')}
    <div class="cgrid" style="margin:8px 0 12px"><div><b data-dsv="len">${nf2.format((s.b-s.a)/1000)} km</b><span>lunghezza</span></div><div><b data-dsv="drop">${K.up?'+':'−'}${nf0.format(dsDrop(D,r.i0,r.i1,K.up))} m</b><span>dislivello ${K.up?'positivo':'negativo'}</span></div></div>
    <div class="anrow"><button class="btn" data-act="dc-save" data-k="${K.kind}">Salva</button><button class="btn ghost" data-act="dc-cancel" data-k="${K.kind}">Annulla</button></div>`;
}
/* centra la mappa sul punto che stai correggendo, senza toccare lo zoom scelto */
function dsCenter(D,i){
  let p=null;for(let d=0;d<D.n&&!p;d++)p=[D._s.location[i-d],D._s.location[i+d]].find(q=>q&&dsOk(q))||null;if(!p)return;
  const v=mapView(D);v.cx=mX(p[1],v.z);v.cy=mY(p[0],v.z);
}
/* aggiorna il pannello e la mappa dopo aver mosso Inizio (k='a') o Fine (k='b') */
function dsSelShow(D,K,k,skip){
  const s=K.sel,r=dsRange(D,K),set=(n,v)=>{const el=document.querySelector(`[data-dsv="${n}"]`);if(el)el.textContent=v;};
  dsCenter(D,s['i'+k]);
  for(const n of ['a','b']){set(n,dsAt(D,s['i'+n]));const i=document.querySelector(`[data-dsr="${n}"]`);if(i&&i!==skip)i.value=Math.round(s[n]);}
  set('len',nf2.format((s.b-s.a)/1000)+' km');set('drop',(K.up?'+':'−')+nf0.format(dsDrop(D,r.i0,r.i1,K.up))+' m');
  const m=document.querySelector('.mwork .mwmap');if(m)m.innerHTML=routeMap(D);
}
function dsSet(D,K,k,i){const s=K.sel;s['i'+k]=i;s[k]=D._a.dist[i];}
/* Inizio e Fine restano ad almeno 50 m: se serve si sposta l'altro */
function dsGap(D,K,k){
  const s=K.sel,d=D._a.dist;if(s.ib>s.ia&&s.b-s.a>=50)return;
  if(k==='a'){let j=dsIdx(D,s.a+50);dsSet(D,K,'b',j);if(d[j]-s.a<50)dsSet(D,K,'a',dsIdx(D,d[j]-50));}
  else{let j=dsIdx(D,Math.max(0,s.b-50));if(s.b-d[j]<50&&j>0)j--;dsSet(D,K,'a',j);if(s.b-d[j]<50)dsSet(D,K,'b',dsIdx(D,d[j]+50));}
}
function dsSelWork(D,mapHtml,K){
  if(!mwWide()){if(S.D.mwFs)mwFs(false);return `<div class="mwork mwm"><div class="mwmap">${mapHtml}</div></div><div class="panel">${dsSelPanel(D,K)}</div>`;}
  return `<div class="mwork nopin"><div class="mwmap">${mapHtml}</div><div class="mwside"><div class="mwin" data-tab="sel"><div class="mwbody">${dsSelPanel(D,K)}</div></div></div></div>`;
}
function dsRange(D,K){const s=K.sel,i0=s.ia,i1=s.ib;S.D.hlr={key:mwKey(D),i0,i1,c:MW_SEG};S.D.csel=null;return {i0,i1};}
function dsRedraw(){S.D.html='';render();}
function dsPending(D,i0,i1,name,K,seg){
  const pts=dsPts(D,i0,i1);if(pts.length<3){flash('Tratto troppo corto o senza GPS.');return false;}
  const len=D._a.dist[i1]-D._a.dist[i0];
  const sim=[...K.map.values()].find(it=>it.pts?.length&&Math.abs(it.len-len)<=Math.max(60,it.len*.2)&&dsM(it.pts[0],pts[0])<80&&dsM(it.pts[it.pts.length-1],pts[pts.length-1])<80&&dsCover(pts,it.pts,50)>=.8&&dsCover(it.pts,pts,50)>=.8);
  K.pending={id:D.id,i0,i1,name:name||'',sim:sim?.id||null,seg:seg?String(seg):null};K.strava=null;S.D.tab=K.tab;S.D.mwTab=K.tab;return true;
}
function dsAddRun(it,D,i0,i1,K){it.runs=it.runs||{};const k=String(D.id),r=it.runs[k]||(it.runs[k]=dsNewRuns(D,K)),run=dsRun(D,i0,i1);r.p=r.p.filter(p=>Math.min(p.b,run.b)-Math.max(p.a,run.a)<(run.b-run.a)/2);r.p.push(run);}
function dsShowForm(){dsRedraw();setTimeout(()=>{const f=[...document.querySelectorAll('.dsform')].pop();if(!f)return;if(!mwWide())f.scrollIntoView({behavior:'smooth',block:'nearest'});f.querySelector('input')?.focus({preventScroll:true});},40);}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act^="dc-"]');if(!t)return;const a=t.dataset.act,v=t.dataset.v,K=dsK(t.dataset.k),W=K.w,mod=fn=>dsMod(fn,K),fail=()=>flash('Non sono riuscito a salvare.');
  if(a==='dc-open'){K.open=K.open===v?null:v;const o=K.open&&K.map.get(v);if(o)komRefresh(komSeg(o));dsRedraw();return;}
  if(a==='dc-name'){const it=K.map.get(v),nm=it&&prompt('Nuovo nome '+W.della+' '+W.uno,it.name)?.trim();if(nm&&nm!==it.name)mod(c=>{if(c[v])c[v].name=nm;}).then(dsRedraw).catch(fail);return;}
  if(a==='dc-del'){if(confirm(`Eliminare ${W.questa} ${W.uno} e i suoi tempi?`))mod(c=>{delete c[v];}).then(dsRedraw).catch(fail);return;}
  if(a==='dc-arch'){dsAn(K,v);return;}
  const D=S.D.cache.get(actIdFromHash());
  if(a==='dc-cancel'){K.sel=null;K.pending=null;if(D){S.D.hlr=null;S.D.mv=mapFit(D);}dsRedraw();dsBack(K);return;}
  if(!D)return;
  const i0=+t.dataset.i0,i1=+t.dataset.i1;
  if(a==='dc-hl'){const h=S.D.hlr,same=h&&h.key===mwKey(D)&&h.i0===i0&&h.i1===i1,inMw=!!t.closest('.mwork');
    S.D.mhl=null;if(!same){const x=dsList(D,K).find(y=>y.i0===i0&&y.i1===i1);if(x)komRefresh(komSeg(x.it));}if(same){S.D.hlr=null;S.D.mv=mapFit(D);}else{S.D.hlr={key:mwKey(D),i0,i1,c:MW_SEG};S.D.csel=null;mwFocus(D,i0,i1);S.D.mwTab=K.tab;if(!mwWide())mwFs(true);}
    dsRedraw();if(!same&&!inMw&&mwWide())setTimeout(()=>document.querySelector('.mwork')?.scrollIntoView({behavior:'smooth',block:'start'}),40);return;}
  if(a==='dc-an'){const it=K.map.get(v);if(it){const len=D._a.dist[i1]-D._a.dist[i0],dr=dsDrop(D,i0,i1,K.up);actSegOpen(D,{id:it.id,name:it.name,dist:len,grade:(K.up?1:-1)*dr/Math.max(1,len)*100,elev:dr,cat:0,i0,i1});}return;}
  if(a==='dc-zoom'){S.D.zoom={id:D.id,i0,i1:Math.min(i1,D.n-1)};S.D.cur=null;S.D.mwTab='grafici';if(!mwWide())mwFs(true);dsRedraw();mwZoomShow();return;}
  if(a==='dc-strava'){K.strava=K.strava===D.id?null:D.id;dsRedraw();return;}
  if(a==='dc-add'){dsKeep(K);const tot=Math.floor(D._a.dist[D.n-1]),h=S.D.hlr?.key===mwKey(D)?S.D.hlr:null;
    for(const O of [DS,SL,MS])if(O!==K){O.sel=null;O.pending=null;}const ia=h?h.i0:dsIdx(D,tot*.4),ib=h?Math.min(h.i1,D.n-1):dsIdx(D,tot*.5);K.sel={id:D.id,ia,ib,a:D._a.dist[ia],b:D._a.dist[ib]};K.pending=null;S.D.zoom=null;if(S.D.mwFs)mwFs(false);
    const r=dsRange(D,K);mwFocus(D,r.i0,r.i1);dsRedraw();setTimeout(()=>document.querySelector('.mwork')?.scrollIntoView({behavior:'smooth',block:'start'}),40);return;}
  if(a==='dc-resync'){t.disabled=true;t.textContent='Leggo da Strava…';strava('refresh_activity_performance',{activity_id:String(D.id)}).then(()=>{S.D.cache.delete(D.id);S.D.hlr=null;S.D.html='';render();flash('Segmenti riletti da Strava.');}).catch(e=>{dsRedraw();flash(errMsg(e));});return;}
  if(a==='dc-step'){if(!K.sel)return;const k=t.dataset.e;dsSet(D,K,k,dsStep(D,K.sel['i'+k],+v));dsGap(D,K,k);dsSelShow(D,K,k);return;}
  if(a==='dc-save'){if(!K.sel)return;if(!K.at)dsKeep(K);const r=dsRange(D,K);if(dsPending(D,r.i0,r.i1,'',K)){K.sel=null;S.D.hlr=null;S.D.mv=mapFit(D);dsShowForm();}return;}
  if(a==='dc-pick'){dsKeep(K);const g=D.segs?.[+v];if(g&&dsPending(D,g.i0,g.i1,sgNm(g.id,g.name),K,g.id))dsShowForm();return;}
  if(a==='dc-new'){K.pending.sim=null;dsShowForm();return;}
  if(a==='dc-use'||a==='dc-ok'){const P=K.pending;if(!P||P.id!==D.id)return;let id=P.sim;
    if(a==='dc-ok'){const nm=t.closest('.dsform').querySelector('.dsname').value.trim();if(!nm){flash(`Scrivi il nome ${W.della} ${W.uno}.`);return;}id=K.kind+Date.now().toString(36);P.name=nm;}
    K.pending=null;
    mod(c=>{if(a==='dc-ok')c[id]={id,name:P.name,at:new Date().toISOString(),len:Math.round(D._a.dist[P.i1]-D._a.dist[P.i0]),drop:Math.round(dsDrop(D,P.i0,P.i1,K.up)),pts:dsPts(D,P.i0,P.i1),runs:{},...(P.seg?{seg:P.seg}:{})};if(c[id]&&P.seg)c[id].seg=P.seg;if(c[id])dsAddRun(c[id],D,P.i0,P.i1,K);})
      .then(()=>{flash(W.salvata);dsRedraw();dsBack(K);}).catch(()=>{K.pending=P;flash('Non sono riuscito a salvare.');dsRedraw();});dsRedraw();return;}
  if(a==='dc-forget'){if(!confirm('Togliere questo passaggio da quest’uscita?'))return;const k=String(D.id);S.D.hlr=null;S.D.mv=mapFit(D);
    /* l'elenco vuoto resta salvato: così non viene riconosciuta di nuovo */
    mod(c=>{const r=c[v]?.runs;if(!r)return;if(!r[k])r[k]=dsNewRuns(D,K);r[k].p=r[k].p.filter(p=>p.a!==+t.dataset.a);}).then(dsRedraw).catch(fail);return;}
});
let dsRaf=0;
document.addEventListener('input',e=>{
  const x=e.target,K=dsK(x.dataset?.k);if(x.classList?.contains('dsname')){if(K.pending)K.pending.name=x.value;return;}
  const k=x.dataset?.dsr;if(!k||!K.sel)return;const D=S.D.cache.get(K.sel.id);if(!D)return;
  dsSet(D,K,k,dsIdx(D,+x.value));dsGap(D,K,k);
  cancelAnimationFrame(dsRaf);dsRaf=requestAnimationFrame(()=>{if(K.sel)dsSelShow(D,K,k,x);});
});
window.addEventListener('hashchange',()=>{for(const K of [DS,SL,MS]){K.sel=null;K.pending=null;K.strava=null;K.at=null;}});
/* archivio delle discese e delle salite (Analisi) */
const dsLast=it=>Object.values(it.runs||{}).reduce((m,r)=>r.p.length&&String(r.d)>m?String(r.d):m,'');
const DSSORT=[['nome','Nome A–Z'],['km','Più lunghe'],['data','Aggiunte di recente'],['ultima','Ultima volta fatta']];
const dsRecTxt=(P,K)=>!P.length?'':!K.up?' · record '+fmtClock(segT(P[0])):SLGR.map(([g,n])=>{const p=P.find(x=>slGroup(x.sport)===g);return p?` · record ${n} ${fmtClock(segT(p))}`:'';}).join('');
function viewDsArchive(K=DS,noBar){
  const all=[...K.map.values()],W=K.w,k=`data-k="${K.kind}"`;
  if(!all.length)return `<div class="empty"><h3>${W.nessuna}</h3><p>Apri ${W.dove}, vai in “${W.Tante}” e aggiungine una da Strava o con “＋”.</p></div>`;
  const pt=it=>it.pts?.[0]||null,q=(K.q||'').trim().toLowerCase(),nm=(a,b)=>a.name.localeCompare(b.name,'it');
  if(q)plNeed(all.map(pt));
  const so={nome:nm,km:(a,b)=>b.len-a.len||nm(a,b),data:(a,b)=>String(b.at||'').localeCompare(String(a.at||''))||nm(a,b),ultima:(a,b)=>dsLast(b).localeCompare(dsLast(a))||nm(a,b)}[K.sort||'nome'];
  const found=new Set();if(q)for(const g of plGroups(all,pt,K.scope))if(g.name.toLowerCase().includes(q))g.ids.forEach(x=>found.add(x));
  const list=all.filter(it=>!q||qMatch(it.name,q)||found.has(it)||plTown(pt(it)).toLowerCase().includes(q)).sort(so);
  const card=it=>{const P=dsPasses(it),on=K.open===it.id,last=dsLast(it);
    return `<div class="climb ${on?'sel':''}"><div class="ch"><button class="linkbtn" data-act="dc-open" ${k} data-v="${it.id}"><b>${esc(it.name)}</b></button><button class="btn ghost" data-act="dc-name" ${k} data-v="${it.id}" title="Cambia nome" aria-label="Cambia nome">✎</button>${ctBtn(K.kind+':'+it.id)}<span class="small">${dsMeta(it.len,it.drop,K.up)} · ${P.length} ${P.length===1?'passaggio':'passaggi'}${dsRecTxt(P,K)}${komTxt(komSeg(it))?' · '+esc(komTxt(komSeg(it))):''}${last?' · ultima volta '+itDate(last):''}</span></div>
      ${on?`<div class="anrow"><button class="btn ghost" data-act="dc-arch" ${k} data-v="${it.id}">Apri in Analisi</button><button class="btn ghost" data-act="dc-del" ${k} data-v="${it.id}">Elimina</button></div>`+dsPassTable(it,null,null,K):''}</div>`;};
  const rows=L=>L.map(card).join('');
  return (noBar?'':ctBar())+`<div class="panel">${K.seg?'<h3 style="margin:0 0 8px">I tuoi segmenti</h3>':''}<div class="ctl artools"><input class="search" type="search" id="dsq${K.kind}" data-inp="dsq" ${k} value="${esc(K.q||'')}" placeholder="${W.cerca}" style="flex:1;min-width:200px">
    <select class="sel" data-dssort="1" ${k}>${DSSORT.map(([v,l])=>`<option value="${v}" ${(K.sort||'nome')===v?'selected':''}>${l}</option>`).join('')}</select>${plBtn(K.pl,W.gruppo)}</div>
    <p class="small">${list.length} di ${all.length} ${W.tante}</p>${PL.on[K.pl]?plHtml(list,all,pt,K.scope,rows,K.kind,q):rows(list)}</div>`;
}
document.addEventListener('input',e=>{if(e.target.dataset?.inp!=='dsq')return;const K=dsK(e.target.dataset.k),id=e.target.id;K.q=e.target.value;clearTimeout(K.qt);K.qt=setTimeout(()=>{const pos=e.target.selectionStart;S.D.html='';render();const el=document.getElementById(id);if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}},250);});
document.addEventListener('change',e=>{if(!e.target.dataset?.dssort)return;dsK(e.target.dataset.k).sort=e.target.value;S.D.html='';render();});
