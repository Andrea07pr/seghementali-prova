
/* ================= SALUTE: temperatura del polso e parametri vitali nel sonno ================= */
var VG={range:1,trange:30,pin:{},data:{},drag:null,tap:null,loading:false};
var VITK='apple_sleeping_wrist_temperature';
/* [chiave, nome, colore, unità, decimali, mezza ampiezza minima dell'intervallo tipico] */
function vitDefs(){return [['hr','Frequenza cardiaca',HC.heart,'bpm',0,4],['resp','Frequenza respiratoria',HC.blue,'resp/min',1,1.5],['temp','Temperatura polso',HC.orange,'°C',2,.5],['spo','Ossigeno nel sangue',HC.teal,'%',1,2],['sleep','Durata del sonno',HC.sleep,'h',1,1.5]];}
function vitNum(dec,v){return v.toLocaleString('it-IT',{minimumFractionDigits:dec,maximumFractionDigits:dec});}
function vitShow(D,v){return v==null?'—':D[0]==='sleep'?fmtSleep(v):vitNum(D[4],v)+' '+D[3];}
/* dettaglio minuto per minuto dei giorni che servono: scaricato insieme, un solo ridisegno */
/* elenco dei giorni che hanno il dettaglio minuto per minuto (una sola lettura): gli altri non si scaricano */
function hKeys(){const H=S.HM;if(H.hkeys)return H.hkeys;
  if(!H.hkeysL){H.hkeysL=true;fetch('/api/blobkeys?p=hday:',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(j=>{H.hkeys=new Set((j?.keys||[]).map(k=>k.slice(5)));H.hkeysL=false;render();}).catch(()=>{H.hkeysL=false;});}
  return null;}
function vitReady(days){
  const K=hKeys();if(!K)return false;
  const c=(S.HM.dayc=S.HM.dayc||new Map());for(const d of days)if(!K.has(d)&&!c.has(d))c.set(d,{});
  const miss=days.filter(d=>d<=today()&&(!c.has(d)||c.get(d)==='loading'));
  if(!miss.length)return true;
  if(!VG.loading){VG.loading=true;(async()=>{
    for(let i=0;i<miss.length;i+=6)await Promise.all(miss.slice(i,i+6).map(async d=>{let m={};try{const r=await fetch('/api/blob?k='+encodeURIComponent('hday:'+d),{credentials:'same-origin'});if(r.ok)m=(await r.json())?.m||{};}catch(e){}c.set(d,m);}));
    VG.loading=false;render();})();}
  return false;
}
/* media di una misura tra l'inizio e la fine del sonno della notte che finisce il giorno d */
function vitSleepAvg(k,d){
  const sl=hGet(d,'sleep_analysis');if(!sl?.sleepStart||!sl.sleepEnd)return null;
  const mins=t=>+t.slice(11,13)*60+ +t.slice(14,16),v=[];
  for(const day of [addDays(d,-1),d]){const s=sl.sleepStart.slice(0,10),e=sl.sleepEnd.slice(0,10);if(day<s||day>e)continue;
    const o=S.HM.dayc?.get(day)?.[k];if(!o||typeof o!=='object')continue;
    const a=day===s?mins(sl.sleepStart):0,b=day===e?mins(sl.sleepEnd):1440;
    for(const [m,x] of Object.entries(o))if(+m>=a&&+m<=b)v.push(x);}
  return v.length?v.reduce((p,q)=>p+q,0)/v.length:null;
}
function vitVal(key,d){
  if(d>today())return null;
  if(key==='temp')return hGet(d,VITK);
  if(key==='sleep')return hGet(d,'sleep_analysis')?.total??null;
  if(key==='hr')return vitSleepAvg('heart_rate',d);
  if(key==='spo')return vitSleepAvg('blood_oxygen_saturation',d);
  return vitSleepAvg('respiratory_rate',d)??hGet(d,'respiratory_rate');
}
/* intervallo tipico: media delle 28 notti precedenti ± 2 deviazioni standard (servono almeno 7 notti) */
function vitBase(D,d){
  const v=[];for(let i=1;i<=28;i++){const x=vitVal(D[0],addDays(d,-i));if(x!=null)v.push(x);}
  if(v.length<7)return null;const m=v.reduce((a,b)=>a+b,0)/v.length,sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length);
  return {m,h:Math.max(D[5],2*sd)};
}
function vitNight(D,d){const v=vitVal(D[0],d),b=vitBase(D,d),z=v!=null&&b?(v-b.m)/b.h:null;return {v,b,z,out:z!=null&&Math.abs(z)>1};}
function vitDays(){const c=S.CP.h,n=Math.max(1,Math.min(365,c?dayDiff(c.lo,c.hi):VG.trange));let end=cpDay();if(end>today())end=today();const a=[];for(let i=n-1;i>=0;i--)a.push(addDays(end,-i));return a;}
/* grafico con valori sotto il cursore e punto fisso (VG.data[id] = posizioni x e testi) */
function vitGraph(id,xs,labels,keys,svg,extra,days,sotto,nocur){
  VG.data[id]={xs,labels,keys};const p=nocur?-1:keys.indexOf(VG.pin[id]);
  const mark=(cls,i)=>i<0?`<div class="${cls}" style="display:none"><i></i><b></b></div>`:`<div class="${cls}" style="display:block"><i style="left:${xs[i]*100}%"></i><b style="${xs[i]>.55?`right:calc(${(1-xs[i])*100}% + 8px)`:`left:calc(${xs[i]*100}% + 8px)`}">${esc(labels[i])}</b></div>`;
  return `<div class="hbig vg" data-vg="${id}"${nocur?' data-nocur="1" style="cursor:default"':''}><svg viewBox="0 0 1000 200" preserveAspectRatio="none">${svg}</svg>${extra}${nocur?'':mark('vh',-1)+mark('vp',p)}</div>
  <div class="vgx">${sotto!=null?sotto:days.map((d,i)=>(days.length-1-i)%Math.ceil(days.length/5)?'':`<span style="left:${xs[i]*100}%">${+d.slice(8,10)}/${+d.slice(5,7)}</span>`).join('')}</div>
  ${nocur?'':`<div class="vgfoot"><button class="linkbtn" data-vgr="${id}" ${p<0?'style="visibility:hidden"':''}>Reset punto</button></div>`}`;
}
function tempCard(){
  if(hLatest(VITK,cpDay(),3650)[0]==null)return '';
  const D=vitDefs()[2],days=vitDays(),d=days[days.length-1];if(days.length===1)return tempDayCard(D,d);const N=days.map(x=>vitNight(D,x));
  const last=N[N.length-1],dev=last.v!=null&&last.b?last.v-last.b.m:null,sign=x=>(x>=0?'+':'−')+vitNum(2,Math.abs(x));
  const all=N.flatMap(n=>[n.v,n.b?n.b.m-n.b.h:null,n.b?n.b.m+n.b.h:null]).filter(x=>x!=null);
  const head=`<div class="hct"><span class="hdot" style="background:${HC.orange}"></span>Temperatura del polso nel sonno</div>
    <div class="hcv">${dev!=null?sign(dev)+'<small> °C dal tuo valore di base</small>':last.v!=null?vitNum(2,last.v)+'<small> °C</small>':'—'}</div>
    <div class="hcs">${last.v==null?'Nessuna misura per questa notte.':`${vitNum(2,last.v)} °C la notte del ${itDate(d)}`}${last.b?` · base ${vitNum(2,last.b.m)} °C · <b class="${last.out?'vbad':'vok'}">${last.v==null?'':last.out?(dev>0?'Sopra il tipico':'Sotto il tipico'):'Tipica'}</b>`:' · servono 7 notti per il valore di base'}</div>`;
  if(!all.length)return `<div class="hcard wide">${head}</div>`;
  const mn=Math.min(...all),mx=Math.max(...all),lo=mn-(mx-mn||1)*.1,hi=mx+(mx-mn||1)*.1,n=days.length,X=i=>(i+.5)/n,Y=v=>200-(v-lo)/(hi-lo)*200;
  const band=N.map((q,i)=>q.b?`<rect x="${(i/n*1000).toFixed(1)}" y="${Y(q.b.m+q.b.h).toFixed(1)}" width="${(1000/n+.6).toFixed(1)}" height="${(Y(q.b.m-q.b.h)-Y(q.b.m+q.b.h)).toFixed(1)}" fill="${HC.orange}" opacity=".13"/>`:'').join('');
  let path='',on=false;N.forEach((q,i)=>{if(q.v==null){on=false;return;}path+=(on?'L':'M')+(X(i)*1000).toFixed(1)+','+Y(q.v).toFixed(1);on=true;});
  const dots=N.map((q,i)=>q.v==null?'':`<b class="vdot" style="left:${X(i)*100}%;top:${Y(q.v)/2}%;background:${q.out?HC.heart:HC.orange}"></b>`).join('');
  const ticks=niceTicks(lo,hi,4).map(v=>`<span class="yl" style="top:${Y(v)/2}%">${vitNum(1,v)}°</span>`).join('');
  const lab=N.map((q,i)=>`${itDate(days[i])}\n${q.v==null?'nessuna misura':vitNum(2,q.v)+' °C'+(q.b?'\n'+sign(q.v-q.b.m)+' °C dalla base':'')}`);
  return `<div class="hcard wide">${head}${vitGraph('temp',days.map((x,i)=>X(i)),lab,days,band+`<path d="${path}" fill="none" stroke="${HC.orange}" stroke-width="2" vector-effect="non-scaling-stroke"/>`,dots+ticks,days)}<div class="hcs">fascia colorata = intervallo tipico</div></div>`;
}
var VNOMI=['Battito','Respiro','Temp. polso','Ossigeno','Sonno'];
function vitNumTxt(D,v){return D[0]==='sleep'?fmtSleep(v).replace(' h ','h'):D[0]==='temp'?vitNum(1,v):v>=10?vitNum(0,v):vitNum(1,v);}
/* altezza del punto in px: la fascia tipica sta fra b1 e b2, subito sotto c'è la riga dei numeri, più in basso i valori bassi */
function vitY(z,hi,b1,b2,lo,fondo){if(z==null)return (b1+b2)/2;if(z>1)return b1-Math.min(1,(z-1)/1.2)*(b1-hi);if(z<-1)return lo+Math.min(1,(-z-1)/1.2)*(fondo-lo);return (b1+b2)/2-z*((b2-b1)/2-3);}
function vitPageDays(){const c=S.CP.h,n=Math.max(1,Math.min(90,c?dayDiff(c.lo,c.hi):VG.range));let end=cpDay();if(end>today())end=today();const a=[];for(let i=n-1;i>=0;i--)a.push(addDays(end,-i));return a;}
/* sul telefono tutto più basso (stesse proporzioni) per stare in una schermata */
const vitK=(pc,ph)=>matchMedia('(max-width:700px)').matches?ph:pc;
function vitalsCard(days,bare){
  days=days||vitPageDays();if(!days.length)return `<div class="hcard wide"><p class="small">Nessun dato in questo periodo.</p></div>`;const need=[];for(let x=addDays(days[0],-29);x<=days[days.length-1];x=addDays(x,1))need.push(x);
  const title=bare?'':`<div class="hct"><span class="hdot" style="background:${HC.sleep}"></span>Parametri vitali nel sonno</div>`;
  if(!vitReady(need))return `<div class="hcard wide">${title}<p class="small">Carico i dati delle notti…</p></div>`;
  if(!days.length)return `<div class="hcard wide">${title}<p class="small">Nessun dato in questo periodo.</p></div>`;
  const defs=vitDefs(),d=days[days.length-1],N=days.map(x=>defs.map(D=>vitNight(D,x))),n=days.length,L=defs.length;
  if(n===1)return vitDayCard(title,defs,d,N[0]);
  /* linea morbida al posto di punti e numeri: telefono da Mese in su, computer da Anno in su; Settimana senza cursore */
  const line=vitK(n>31,n>7),X=i=>(i+.5)/n,nums=!line&&n<=31,many=n>14;
  /* corsia: nome in alto, zona alta, fascia tipica, riga numeri, zona bassa */
  const H=!nums?96:many?124:108,lo=!nums?76:many?106:90;
  let lanes='';const k=vitK(1,.62),P=v=>(v*k).toFixed(1);
  defs.forEach((D,j)=>{const t=j*H;
    lanes+=`<div class="vlane" style="top:${P(t)}px;height:${P(H)}px;--c:${D[2]}"><span class="vlbl"><i></i>${VNOMI[j]}</span><i class="vband" style="top:${P(38)}px;height:${P(28)}px"></i>${line?vitLine(N.map(r=>r[j]),X,z=>(vitY(z,24,38,66,lo,H-8)*k),H*k,D[2],n):''}</div>`;
    if(!line)N.forEach((row,i)=>{const q=row[j];if(q.v==null)return;
      lanes+=`<b class="gl${q.out?' out':''}${q.z==null?' nob':''}" style="left:${X(i)*100}%;top:${P(t+vitY(q.z,24,38,66,lo,H-8))}px;--c:${D[2]}"></b>`;
      if(nums)lanes+=`<span class="vnum${q.out?' out':''}" style="left:${X(i)*100}%;top:${P(t+(many?83:76))}px;color:${D[2]}">${vitNumTxt(D,q.v)}</span>`;
    });
  });
  if(n<=14)for(let i=1;i<n;i++)lanes+=`<i class="vcol" style="left:${i/n*100}%"></i>`;
  const lab=N.map((row,i)=>itDate(days[i])+'\n'+row.map((q,j)=>`${defs[j][1]}: ${vitShow(defs[j],q.v)}${q.out?(q.z>0?' ▲':' ▼'):''}`).join('\n'));
  return `<div class="hcard wide">${title}<div class="hcs">dal ${itDate(days[0])} al ${itDate(d)}</div>
    <div class="vlanes${many?' many':''}" style="--h:${P(H*L)}px">${vitGraph('vit',days.map((x,i)=>X(i)),lab,days,'',lanes,days,undefined,n<=7)}</div>
    <div class="hcs">fascia colorata = intervallo tipico · sopra la fascia = alto · sotto = basso${nums?'':' · numeri fino a 30 gg'}</div></div>`;
}
/* vista di un giorno: una colonna per misura, come nell'app Salute, più l'elenco con gli intervalli */
function vitDayCard(title,defs,d,row){
  const have=row.filter(q=>q.z!=null).length,outs=row.filter(q=>q.out).length;
  const status=!have?'Dati insufficienti':!outs?'Tipici':outs===1?'1 fuori dal tipico':outs+' fuori dal tipico';
  const xs=defs.map((D,j)=>(j+.5)/defs.length);
  const k=vitK(1,.7),P=v=>(v*k).toFixed(1);
  let g=`<i class="vband" style="top:${P(80)}px;height:${P(80)}px"></i>${[1,2,3,4].map(k=>`<i class="vcol" style="left:${k*20}%"></i>`).join('')}`;
  row.forEach((q,j)=>{if(q.v==null)return;const D=defs[j];
    g+=`<b class="gl big${q.out?' out':''}${q.z==null?' nob':''}" style="left:${xs[j]*100}%;top:${P(vitY(q.z,24,80,160,208,244))}px;--c:${D[2]}"></b><span class="vnum big${q.out?' out':''}" style="left:${xs[j]*100}%;top:${P(178)}px;color:${D[2]}">${vitNumTxt(D,q.v)}</span>`;});
  g+=`<span class="vzl" style="top:${P(44)}px">Alto</span><span class="vzl" style="top:${P(120)}px">Tipico</span><span class="vzl" style="top:${P(224)}px">Basso</span>`;
  const lab=row.map((q,j)=>`${defs[j][1]}\n${vitShow(defs[j],q.v)}${q.out?(q.z>0?' ▲ alto':' ▼ basso'):q.z!=null?' · tipico':''}`);
  const sotto=defs.map((D,j)=>`<span style="left:${xs[j]*100}%;color:${D[2]}">${VNOMI[j].replace(' polso','.')}</span>`).join('').replace('Temp..','Temp.');
  return `<div class="hcard wide">${title}<div class="hcv ${outs?'vbad':''}">${status}</div><div class="hcs">notte del ${itDate(d)}</div>
    <div class="vday">${vitGraph('vitd',xs,lab,defs.map(D=>D[0]),'',g,[d],sotto,true)}</div>
    <div class="vrows">${row.map((q,j)=>`<div><span><i style="background:${defs[j][2]}"></i>${defs[j][1]}</span><b>${vitShow(defs[j],q.v)}</b><em class="${q.out?'vbad':'vok'}">${q.z==null?'':q.out?(q.z>0?'alto':'basso'):'tipico'}</em><small>${q.b?(defs[j][0]==='sleep'?fmtSleep(q.b.m-q.b.h)+' – '+fmtSleep(q.b.m+q.b.h):vitNum(defs[j][4],q.b.m-q.b.h)+' – '+vitNum(defs[j][4],q.b.m+q.b.h)):''}</small></div>`).join('')}</div></div>`;
}
/* riquadri piccoli nella pagina Salute: toccandoli si apre la pagina con tutti i dati */
function vitSmall(href,title,color,value,sub,graph){return `<a class="hcard hlink" href="#salute/${href}"><div class="hct"><span class="hdot" style="background:${color}"></span>${title}<span class="hgo">›</span></div><div class="hcv">${value}</div><div class="hcs">${sub}</div>${graph}</a>`;}
function vitalsTile(){
  const d=cpDay(),need=[];for(let x=addDays(d,-29);x<=d;x=addDays(x,1))need.push(x);
  if(!vitReady(need))return vitSmall('vitali','Parametri vitali',HC.sleep,'…','Carico i dati delle notti…','');
  const defs=vitDefs(),N=defs.map(D=>vitNight(D,d)),have=N.filter(q=>q.z!=null).length,outs=N.filter(q=>q.out).length;
  /* colonne: altezza secondo la posizione rispetto all'intervallo tipico (fascia = 30-70%) */
  const alt=z=>z==null?50:Math.max(10,Math.min(100,Math.abs(z)<=1?50+z*20:Math.sign(z)*(20+Math.min(1,(Math.abs(z)-1)/1.2)*(z>0?30:12))+50));
  const g=`<div class="vmini"><div class="vbars"><i class="vtip"></i>${N.map((q,j)=>`<div>${q.v==null?'':`<b class="${q.out?'out':''}${q.z==null?' nob':''}" style="height:${alt(q.z)}%;--c:${defs[j][2]}" title="${defs[j][1]}: ${vitShow(defs[j],q.v)}"></b>`}</div>`).join('')}</div>
    <div class="vbnum">${N.map((q,j)=>`<span class="${q.out?'out':''}" style="color:${defs[j][2]}">${q.v==null?'—':vitNumTxt(defs[j],q.v)}</span>`).join('')}</div></div>`;
  return vitSmall('vitali','Parametri vitali',HC.sleep,!have?'—':!outs?'Tipici':`<span class="vbad">${outs}</span><small> fuori dal tipico</small>`,'notte del '+itDate(d),g);
}
function tempTile(){
  const d=cpDay();if(hLatest(VITK,d,3650)[0]==null)return '';
  const n=vitNight(vitDefs()[2],d),dev=n.v!=null&&n.b?n.v-n.b.m:null;
  return vitSmall(VITK,'Temperatura polso',HC.orange,
    dev!=null?(dev>=0?'+':'−')+vitNum(2,Math.abs(dev))+'<small> °C</small>':n.v!=null?vitNum(2,n.v)+'<small> °C</small>':'—',
    n.v==null?'Nessuna misura per questa notte':vitNum(2,n.v)+' °C'+(n.b?` · <b class="${n.out?'vbad':'vok'}">${n.out?(dev>0?'sopra il tipico':'sotto il tipico'):'tipica'}</b>`:''),
    spark(hSeries(VITK,d,S.H.range),HC.orange,'line'));
}
/* pagina con tutti i dati */
function viewVital(k){
  const H=S.H;if(!H.day)H.day=today();const cp=S.CP.h,d=cpDay();
  return `<div class="bar"><a class="btn ghost" href="#salute">← Salute</a></div>
  <div class="ctl"><div class="nav"><button class="btn arrow" data-act="hprev" aria-label="Indietro">‹</button><strong>${cpTitle('h',cp?cpLabel(cp.lo,cp.hi):`${GGL[(new Date(d+'T12:00:00').getDay()+6)%7]} ${+d.slice(8,10)} ${MESI3[+d.slice(5,7)-1]} ${d.slice(0,4)}`)}</strong><button class="btn arrow" data-act="hnext" aria-label="Avanti" ${(cp?cp.hi>today():d>=today())?'disabled':''}>›</button><button class="btn" data-act="htoday">Oggi</button></div>
  <div class="seg">${k==='vitali'?[[1,'Giorno'],[7,'7 gg'],[30,'30 gg'],[90,'90 gg']].map(([v,l])=>`<button class="${!cp&&VG.range===v?'on':''}" data-vr="${v}">${l}</button>`).join(''):[[1,'Giorno'],[7,'7 gg'],[30,'30 gg'],[90,'90 gg'],[365,'1 anno']].map(([v,l])=>`<button class="${!cp&&VG.trange===v?'on':''}" data-vt="${v}">${l}</button>`).join('')}</div></div>
  <div class="vitpage">${k==='vitali'?vitalsCard():tempCard()||'<p class="small">Nessun dato.</p>'}</div>`;
}
/* cursore e punto fisso: un tocco lo mette, si trascina, doppio tocco o «Reset punto» lo toglie */
function vitIdx(el,e){const r=el.getBoundingClientRect(),xs=VG.data[el.dataset.vg].xs;return Math.max(0,Math.min(xs.length-1,Math.floor((e.clientX-r.left)/r.width*xs.length)));}
function vitMark(el,cls,i){const G=VG.data[el.dataset.vg],m=el.querySelector('.'+cls);if(!m)return;if(i<0){m.style.display='none';return;}
  const x=G.xs[i],t=m.querySelector('b');m.style.display='block';m.querySelector('i').style.left=x*100+'%';t.textContent=G.labels[i];t.style.left=x>.55?'auto':`calc(${x*100}% + 8px)`;t.style.right=x>.55?`calc(${(1-x)*100}% + 8px)`:'auto';}
function vitPin(el,i){const id=el.dataset.vg,G=VG.data[id];VG.pin[id]=i<0?null:G.keys[i];vitMark(el,'vp',i);const b=document.querySelector(`[data-vgr="${id}"]`);if(b)b.style.visibility=i<0?'hidden':'visible';}
$main.addEventListener('pointerdown',e=>{const el=e.target.closest('.vg');if(!el||el.dataset.nocur)return;
  const id=el.dataset.vg,G=VG.data[id],i=vitIdx(el,e),p=G.keys.indexOf(VG.pin[id]),r=el.getBoundingClientRect();
  const near=p>=0&&Math.abs(e.clientX-(r.left+G.xs[p]*r.width))<26;
  VG.drag={el,x:e.clientX,fresh:p<0,on:p<0||near,moved:false};
  if(p<0){vitPin(el,i);vitMark(el,'vh',-1);}else if(!near)vitMark(el,'vh',i);
  try{el.setPointerCapture(e.pointerId);}catch(_){}});
$main.addEventListener('pointermove',e=>{const g=VG.drag,el=g?g.el:e.target.closest('.vg');if(!el||el.dataset.nocur)return;
  if(g&&Math.abs(e.clientX-g.x)>6)g.moved=true;
  if(g?.on){if(g.moved)vitPin(el,vitIdx(el,e));}else vitMark(el,'vh',vitIdx(el,e));});
function vitUp(e){const g=VG.drag;if(!g)return;VG.drag=null;if(e.pointerType!=='mouse')vitMark(g.el,'vh',-1);
  if(g.moved||e.type==='pointercancel'){VG.tap=null;return;}
  const now=Date.now(),id=g.el.dataset.vg;if(VG.tap&&VG.tap.id===id&&now-VG.tap.t<350){VG.tap=null;vitPin(g.el,-1);vitMark(g.el,'vh',-1);}else VG.tap={id,t:now};}
$main.addEventListener('pointerup',vitUp);$main.addEventListener('pointercancel',vitUp);
$main.addEventListener('pointerout',e=>{const el=e.target.closest('.vg');if(el&&!el.dataset.nocur&&!VG.drag&&!el.contains(e.relatedTarget))vitMark(el,'vh',-1);});
$main.addEventListener('click',e=>{const b=e.target.closest('[data-vgr]');if(!b)return;const el=document.querySelector(`.vg[data-vg="${b.dataset.vgr}"]`);if(el)vitPin(el,-1);});
$main.addEventListener('click',e=>{const b=e.target.closest('[data-vt]');if(!b)return;VG.trange=+b.dataset.vt;S.CP.h=null;render();});
/* temperatura del polso: vista di una notte */
function tempDayCard(D,d){
  const q=vitNight(D,d),sign=x=>(x>=0?'+':'−')+vitNum(2,Math.abs(x)),dev=q.v!=null&&q.b?q.v-q.b.m:null;
  const p7=[];for(let i=1;i<=7;i++){const x=vitVal('temp',addDays(d,-i));if(x!=null)p7.push(x);}const a7=p7.length?p7.reduce((a,b)=>a+b,0)/p7.length:null;
  return `<div class="hcard wide"><div class="hct"><span class="hdot" style="background:${HC.orange}"></span>Temperatura del polso nel sonno</div>
    <div class="hcv">${dev!=null?sign(dev)+'<small> °C dal tuo valore di base</small>':q.v!=null?vitNum(2,q.v)+'<small> °C</small>':'—'}</div>
    <div class="hcs">notte del ${itDate(d)}</div>
    <div class="vrows"><div><span><i style="background:${HC.orange}"></i>Misura della notte</span><b>${q.v!=null?vitNum(2,q.v)+' °C':'—'}</b><em class="${q.out?'vbad':'vok'}">${q.v==null||!q.b?'':q.out?(dev>0?'sopra il tipico':'sotto il tipico'):'tipica'}</em><small></small></div>
      <div><span><i style="background:${HC.orange}"></i>Valore di base (28 notti)</span><b>${q.b?vitNum(2,q.b.m)+' °C':'—'}</b><em></em><small>${q.b?'tipico '+vitNum(2,q.b.m-q.b.h)+' – '+vitNum(2,q.b.m+q.b.h):'servono 7 notti'}</small></div>
      <div><span><i style="background:${HC.orange}"></i>Media 7 notti prima</span><b>${a7!=null?vitNum(2,a7)+' °C':'—'}</b><em></em><small>${a7!=null&&q.v!=null?sign(q.v-a7)+' °C':''}</small></div></div></div>`;
}
$main.addEventListener('click',e=>{const b=e.target.closest('[data-vr]');if(!b)return;VG.range=+b.dataset.vr;S.CP.h=null;render();});

/* pagine con la stessa struttura del Sonno (Giorno, Settimana, Mese, Anno, 2 anni, 5 anni, Tutto, Confronta anni) */
function vitSpan(lo,hi){const a=[],t1=addDays(today(),1),end=hi>t1?t1:hi;for(let x=lo;x<end;x=addDays(x,1))a.push(x);return a;}
function vitAllDays(){return [...(hKeys()||[])].sort();}
HMX.vitali={title:'Parametri vitali nel sonno',color:HC.sleep,dayOnly:true,first:()=>vitAllDays()[0]||null,
  wait:(V,per)=>{if(V==='confronto'){const a=vitAllDays();return !!hKeys()&&(!a.length||vitReady(vitSpan(addDays(a[0],-29),addDays(today(),1))));}
    const lo=V==='giorno'?per.lo:per.lo,hi=V==='giorno'?addDays(per.lo,1):per.hi;return vitReady(vitSpan(addDays(lo,-29),hi));},
  day:d=>vitalsCard([d],true),
  period:(lo,hi)=>{const days=vitSpan(lo,hi);return vitalsCard(days,true);},
  compare:()=>{const defs=vitDefs(),ys=[...new Set(vitAllDays().map(d=>d.slice(0,4)))].sort().reverse();
    if(!ys.length)return '<div class="hcard hbigcard"><p class="small">Nessun dato.</p></div>';
    const rows=ys.map(y=>{let out=0,nn=0;const av=defs.map(D=>{const v=[];for(let x=y+'-01-01';x<(+y+1)+'-01-01'&&x<=today();x=addDays(x,1)){const q=vitNight(D,x);if(q.v!=null){v.push(q.v);if(q.out)out++;}}nn=Math.max(nn,v.length);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;});
      return `<tr><td>${y}</td>${av.map((v,j)=>`<td class="mono">${vitShow(defs[j],v)}</td>`).join('')}<td class="mono">${nn}</td><td class="mono">${out}</td></tr>`;}).join('');
    return `<div class="hcard hbigcard"><div class="tscroll"><table class="t"><tr><th>Anno</th>${defs.map(D=>`<th>${D[1]} (media)</th>`).join('')}<th>Notti con dati</th><th>Valori fuori dal tipico</th></tr>${rows}</table></div></div>`;}};
HMX[VITK]={day:d=>tempDayCard(vitDefs()[2],d)};

/* linea morbida di una corsia (media mobile sui periodi lunghi), coordinate in px della corsia */
function vitLine(Q,X,Yz,Hl,col,n){const w=n<=40?1:n<=120?2:n<=400?3:7,idx=Q.map((q,i)=>q.v==null?-1:i).filter(i=>i>=0);if(idx.length<2)return '';
  const pts=idx.map((i,a)=>{let t=0,c=0;for(let b=Math.max(0,a-w);b<=Math.min(idx.length-1,a+w);b++){const z=Q[idx[b]].z;t+=z==null?0:z;c++;}return [X(i)*1000,Yz(t/c)];});
  return `<svg viewBox="0 0 1000 ${Hl.toFixed(1)}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none"><path d="${smoothPath(smoothPts(pts,400))}" fill="none" stroke="${col}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`;}
