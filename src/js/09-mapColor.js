function mapColor(D){
  const opts=mapColorOpts(D);if(!opts.length) return null;
  let k=S.D.mcol;if(!opts.includes(k))k=opts.includes('w')?'w':opts.includes('grd')?'grd':opts[0];
  const key=k+'|'+D.id+'|'+(D.windArr?1:0)+(D.catSurf?1:0)+(D.catGear?1:0)+(D.catRing?1:0);if(D.mcKey===key) return D.mc;
  if(k==='surf'||k==='way'||k==='gear'||k==='ring'){const arr=k==='surf'?D.catSurf:k==='gear'?D.catGear:k==='ring'?D.catRing:D.catWay,cats=k==='surf'?SURF:k==='gear'?D.gearCats:k==='ring'?D.ringCats:WAYT;D.mc={k,cat:cats,val:p=>{const c=arr[p[3]];return c<0?null:c;},col:c=>cats[c]?.[1]||'#cbd5e1',lo:0,hi:1,opts};D.mcKey=key;return D.mc;}
  if(k==='rain'){const RC=[['meno del 20%','#cbd5e1'],['20–40%','#93c5fd'],['40–60%','#3b82f6'],['60–80%','#1d4ed8'],['oltre l’80%','#172554']];D.mc={k,cat:RC.map(([t,c])=>['pioggia '+t,c]),val:p=>{const v=D.rainArr[p[3]];return v<20?0:v<40?1:v<60?2:v<80?3:4;},col:c=>RC[c][1],lo:0,hi:1,opts};D.mcKey=key;return D.mc;}
  if(k==='wind'){D.mc={k,val:p=>D.windArr[p[3]],col:x=>x>5?'#e5484d':x<-5?'#3fb950':'#9aa0a6',lo:0,hi:1,opts};D.mcKey=key;return D.mc;}
  const s=D._s,arr=k==='grd'?D.grdArr:s[MCOL[k][2]],mul=k==='spd'?3.6:1;
  const val=p=>{const v=arr[p[3]];return v==null||Number.isNaN(v)?null:v*mul;};
  const v=D.route.map(val).filter(x=>x!=null).sort((a,b)=>a-b);
  const q=f=>v[Math.floor(f*(v.length-1))];
  let lo=v.length?q(.05):0,hi=v.length?q(.95):1;if(k==='tmp'){lo=v[0];hi=v[v.length-1];}if(hi-lo<1e-6)hi=lo+1;
  const col=k==='grd'?(x=>x<-1?`hsl(210,70%,${Math.max(30,60+x*2)}%)`:gradeColor(x)):(x=>{const f=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return k==='tmp'?`hsl(${(220-220*f).toFixed(0)},80%,48%)`:`hsl(${(240-240*f).toFixed(0)},85%,45%)`;});
  D.mc={k,val,col,lo,hi,opts};D.mcKey=key;return D.mc;
}
function routeMap(D){
  if(!D.route) return '';
  const ML=MAPS[S.D.map]||MAPS.std,pw=D.route.some(p=>p[2]!=null);mapDims();
  return `<div class="dmap ${S.D.full?'full':''}"><div class="dmapw"><svg id="dmapsvg" viewBox="0 0 ${MW} ${MH}" ${S.D.full?'preserveAspectRatio="xMidYMid slice"':''} role="img" aria-label="Percorso">${mapInner(D)}</svg>
  ${S.D.mhl||(S.D.hlr&&S.D.hlr.key===mwKey(D))||(S.D.csel!=null&&D.climbs?.[S.D.csel])?'<button class="dmapr" data-act="mapreset" title="Torna al percorso normale">↺ Percorso</button>':''}<div class="dmapz"><button data-act="mfull" title="${S.D.full?'Chiudi schermo intero':'Schermo intero'}" aria-label="${S.D.full?'Chiudi schermo intero':'Schermo intero'}">${S.D.full?'✕':'⛶'}</button><button data-act="mzoom" data-v="1" title="Ingrandisci" aria-label="Ingrandisci">+</button><button data-act="mzoom" data-v="-1" title="Rimpicciolisci" aria-label="Rimpicciolisci">−</button><button data-act="mzoom" data-v="0" title="Mostra tutto il percorso" aria-label="Mostra tutto il percorso">◎</button></div></div>
  <div class="dmapf"><div class="seg mapseg">${Object.entries(MAPS).map(([k,v])=>`<button class="${S.D.map===k?'on':''}" data-act="dmap" data-v="${k}">${v.l}</button>`).join('')}</div>${(()=>{const B=route()==='uscita'?cmpB(D):null;if(!B?.route||B.route.length<2)return '';const t=S.D.cmpTrk||'ab',[la,lb]=cmpLbl(D.id,B.id);return `<div class="seg mapseg">${[['a',la],['b',lb],['ab','Entrambe']].map(([k,l])=>`<button class="${t===k?'on':''}" data-act="cmptrk" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;})()}${route()==='uscita'&&S.D.ovl?.[String(D.id)]?.length?`<button class="linkbtn" data-act="simMapClr" data-id="${esc(D.id)}">Reset mappa</button>`:''}${(()=>{const mc=mapColor(D);if(!mc)return '';const [l,u]=MCOL[mc.k];
  const leg=mc.k==='gear'?`<span class="glegend" style="margin:0"><span><i style="background:${D.gearCats[0][1]}"></i>agile</span><span><i style="background:${D.gearCats[D.gearCats.length-1][1]}"></i>duro</span>${S.D.mhl?.k==='gear'&&S.D.mhl.c!=null?`<span><b>${esc(D.gearCats[S.D.mhl.c]?.[0]||'')}</b></span>`:''}${S.D.mhl?'<button class="slg back" data-act="anhl" data-v="off">↺ Mappa di prima</button>':''}</span>`:mc.cat?`<span class="glegend ${mc.k==='surf'||mc.k==='way'||mc.k==='ring'?'clk':''}" style="margin:0">${mc.cat.map(([t,c],j)=>mc.k==='surf'||mc.k==='way'||mc.k==='ring'?`<button class="slg ${S.D.mhl?.k===mc.k&&S.D.mhl.c!=null?(S.D.mhl.c===j?'on':'dim'):''}" data-act="anhl" data-k="${mc.k}" data-v="${j}" style="--sc:${c}"><i style="background:${c}"></i>${t}</button>`:`<span><i style="background:${c}"></i>${t}</span>`).join('')}${S.D.mhl?'<button class="slg back" data-act="anhl" data-v="off">↺ Mappa di prima</button>':''}</span>`:mc.k==='wind'?`<span class="glegend" style="margin:0"><span><i style="background:#e5484d"></i>contro</span><span><i style="background:#9aa0a6"></i>laterale / debole</span><span><i style="background:#3fb950"></i>a favore</span></span>`:mc.k==='grd'?`<span class="glegend" style="margin:0">${[[-5,'discesa'],[0,'< 3%'],[3,'3–5'],[5,'5–7'],[7,'7–10'],[10,'10–13'],[13,'> 13%']].map(([g,t])=>`<span><i style="background:${mc.col(g)}"></i>${t}</span>`).join('')}</span>`
    :`<span>${nf0.format(mc.lo)} ${u}</span><i class="dgrad ${mc.k==='tmp'?'tmp':''}"></i><span>${nf0.format(mc.hi)} ${u}</span>`;
  return `<select class="sel msel" data-chg="mcol" aria-label="Colore del percorso">${mc.opts.map(k=>`<option value="${k}" ${k===mc.k?'selected':''}>Colore: ${MCOL[k][0]}</option>`).join('')}</select>${leg}`;})()}<span style="flex:1"></span><span>${ML.a}</span></div></div>`;
}
/* schermo intero (finto, funziona anche su iPhone) */
function mapFull(on){
  S.D.full=on;document.body.style.overflow=on?'hidden':'';
  const D=S.D.cache.get(actIdFromHash()),el=document.querySelector('.dmap');
  if(D&&el){if(!on)S.D.mv=null;el.outerHTML=routeMap(D);if(on){mapDims();S.D.mv=mapFit(D);const svg=document.getElementById('dmapsvg');svg.setAttribute('viewBox',`0 0 ${MW} ${MH}`);svg.innerHTML=mapInner(D);}}
  S.D.html='';
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.D.full)mapFull(false);});
window.addEventListener('resize',()=>{if(!S.D.full&&/^(uscita|analisi)$/.test(route())){S.D.html='';render();return;}if(S.D.full){mapDims();const svg=document.getElementById('dmapsvg'),D=S.D.cache.get(actIdFromHash());if(svg&&D){svg.setAttribute('viewBox',`0 0 ${MW} ${MH}`);svg.innerHTML=mapInner(D);}}});
window.addEventListener('hashchange',()=>{if(S.D.full){S.D.full=false;document.body.style.overflow='';}});
/* punto sulla mappa che corrisponde al cursore dei grafici */
function mapCursor(D,a){
  const g=document.getElementById('dmapcur');if(!g||!D.route||!D.bi) return;
  const g2=document.getElementById('dmapcur2');if(g2)g2.style.display='none';
  if(a==null){g.style.display='none';return;}
  const si=D.bi[a],P=D.route;mapCursorB(D,si,g2);let lo=0,hi=P.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(P[m][3]<=si)lo=m;else hi=m-1;}
  const p=P[lo],v=mapView(D),x=mX(p[1],v.z)-(v.cx-MW/2),y=mY(p[0],v.z)-(v.cy-MH/2);
  g.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)})`);g.style.display='';
  const gr=D.ser?.grd?.[a],al=D.ser?.alt?.[a],lb=document.getElementById('dmaplbl'),bg=document.getElementById('dmaplbg');
  if(lb){lb.textContent=[gr!=null?(gr>=0?'+':'')+nf1.format(gr)+'%':null,al!=null?nf0.format(al)+' m':null,D.xd?.[a]!=null?nf1.format(D.xd[a])+' km':null].filter(Boolean).join(' · ');
    try{bg.setAttribute('width',(lb.getComputedTextLength()+14).toFixed(0));const flip=x>MW-170;bg.parentNode.setAttribute('transform',flip?`translate(${-(lb.getComputedTextLength()+28)},-14)`:'translate(14,-14)');}catch(e){}}
}
/* confronto: il punto dell'altra uscita allo stesso km (o allo stesso tempo se i grafici sono a tempo) */
function mapCursorB(D,si,g2){const t=S.D.cmpTrk||'ab';if(!g2||t==='a'||route()!=='uscita')return;const B=cmpB(D),A=D._a,BA=B?._a;if(!B?.route||!A||!BA)return;
  const byT=D.x==='t'&&!D.gapX,bx=byT?BA.t:BA.dist,ax=byT?A.t:A.dist;if(!bx||!ax||ax[si]==null)return;
  const tx=byT?A.t[si]-A.t[0]+BA.t[0]:ax[si];if(tx>bx[bx.length-1])return;
  let lo=0,hi=bx.length-1;while(lo<hi){const m=(lo+hi)>>1;if(bx[m]<tx)lo=m+1;else hi=m;}const bi=lo,P=B.route;
  let l=0,h=P.length-1;while(l<h){const m=(l+h+1)>>1;if(P[m][3]<=bi)l=m;else h=m-1;}
  const p=P[l],v=mapView(D),x=mX(p[1],v.z)-(v.cx-MW/2),y=mY(p[0],v.z)-(v.cy-MH/2);g2.setAttribute('transform',`translate(${x.toFixed(1)},${y.toFixed(1)})`);g2.style.display='';}
/* zoom e spostamento della mappa */
function mapRedraw(){const D=S.D.cache.get(actIdFromHash()),svg=document.getElementById('dmapsvg');if(D&&svg){svg.innerHTML=mapInner(D);if(S.D.cur!=null)mapCursor(D,S.D.cur);}}
function mapZoom(dz,px,py){
  const D=S.D.cache.get(actIdFromHash());if(!D?.route) return;
  if(dz===0){S.D.mv=mapFit(D);mapRedraw();return;}
  const v=mapView(D),ML=MAPS[S.D.map]||MAPS.std,nz=Math.max(3,Math.min(ML.max,v.z+dz));if(nz===v.z) return;
  if(px==null){px=MW/2;py=MH/2;}
  const f=2**(nz-v.z),wx=v.cx-MW/2+px,wy=v.cy-MH/2+py;
  v.cx=wx*f-(px-MW/2);v.cy=wy*f-(py-MH/2);v.z=nz;mapRedraw();
}
const mapPt=(svg,cx,cy)=>{const r=svg.getBoundingClientRect();return [(cx-r.left)/r.width*MW,(cy-r.top)/r.height*MH,MW/r.width];};
const MP={pts:new Map(),pinch:null,acc:0};
$main.addEventListener('pointerdown',e=>{const svg=e.target.closest('#dmapsvg');if(!svg)return;svg.setPointerCapture(e.pointerId);MP.pts.set(e.pointerId,[e.clientX,e.clientY]);MP.down=MP.pts.size===1?[e.clientX,e.clientY]:null;MP.pinHit=!!e.target.closest('.mpin');
  if(MP.pts.size===2){const [a,b]=[...MP.pts.values()];MP.pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
$main.addEventListener('pointermove',e=>{const svg=e.target.closest('#dmapsvg');if(!svg||!MP.pts.has(e.pointerId))return;
  const D=S.D.cache.get(actIdFromHash());if(!D?.route)return;const v=mapView(D);
  const old=MP.pts.get(e.pointerId);MP.pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(MP.down&&Math.hypot(e.clientX-MP.down[0],e.clientY-MP.down[1])>=6)MP.down=null;
  if(MP.pts.size===1){const k=mapPt(svg,0,0)[2];v.cx-=(e.clientX-old[0])*k;v.cy-=(e.clientY-old[1])*k;mapRedraw();return;}
  if(MP.pts.size===2&&MP.pinch){const [a,b]=[...MP.pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),r=d/MP.pinch;
    if(r>1.45||r<.69){const m=mapPt(svg,(a[0]+b[0])/2,(a[1]+b[1])/2);mapZoom(r>1?1:-1,m[0],m[1]);MP.pinch=d;}}});
const mapUp=e=>{const was=MP.pts.has(e.pointerId);MP.pts.delete(e.pointerId);if(MP.pts.size<2)MP.pinch=null;
  if(was&&e.type==='pointerup'&&MP.down&&!MP.pts.size&&Math.hypot(e.clientX-MP.down[0],e.clientY-MP.down[1])<6){if(MP.pinHit){S.D.pin=null;pinRedraw();}else{const svg=document.getElementById('dmapsvg');if(svg)mapSelect(svg,e.clientX,e.clientY);}}
  if(!MP.pts.size)MP.down=null;};
function mapSelect(svg,cx,cy){
  const D0=S.D.cache.get(actIdFromHash());if(!D0?.route||!D0.bi) return;const D=/^(uscita|analisi)$/.test(route())?dView(D0):D0,v=mapView(D0),[px,py,k]=mapPt(svg,cx,cy);
  let best=null,bd=Infinity;for(const p of D.route){const x=mX(p[1],v.z)-(v.cx-MW/2),y=mY(p[0],v.z)-(v.cy-MH/2),d=(x-px)**2+(y-py)**2;if(d<bd){bd=d;best=p;}}
  if(!best||Math.sqrt(bd)>40*k){dLeave();return;}
  if(best[3]<D.bi[0]||(D!==D0&&best[3]>S.D.zoom.i1)){dLeave();return;}
  let a=0;while(a+1<D.bi.length&&D.bi[a+1]<=best[3])a++;
  const xs=D.x==='d'?D.xd:D.xt;dShow(D,a,(xs[a]-xs[0])/((xs[xs.length-1]-xs[0])||1));
}
$main.addEventListener('pointerup',mapUp);$main.addEventListener('pointercancel',mapUp);
$main.addEventListener('wheel',e=>{const svg=e.target.closest('#dmapsvg');if(!svg)return;e.preventDefault();
  MP.acc+=e.deltaY;if(Math.abs(MP.acc)<60)return;const m=mapPt(svg,e.clientX,e.clientY);mapZoom(MP.acc<0?1:-1,m[0],m[1]);MP.acc=0;},{passive:false});
/* comandi della mappa solo dopo un clic (o tocco) sulla mappa: prima la rotella e il dito scorrono la pagina. Clic fuori o Esc per uscire. */
const MG={sel:null,pend:null,eat:0};
const mgStyle=document.head.appendChild(document.createElement('style'));
const mgSel=box=>box.dataset.mm?`.dmap[data-mm="${box.dataset.mm}"]`:'.dmap:has(#dmapsvg)';
function mgSet(sel){if(MG.sel===sel)return;MG.sel=sel;mgStyle.textContent=sel?`${sel}{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent)}${sel}:not(.full) .dmapw svg{touch-action:none;cursor:grab}`:'';}
/* il disegno di una mappa non ancora attiva (a schermo intero è sempre attiva) */
const mgOff=e=>{const svg=e.target?.closest?.('#dmapsvg, .mmap svg'),box=svg?.closest('.dmap');return box&&!box.classList.contains('full')&&mgSel(box)!==MG.sel?box:null;};
addEventListener('pointerdown',e=>{const box=e.target.closest?.('.dmap');MG.pend=null;MG.eat=0;
  if(MG.sel&&(!box||box.classList.contains('sgmap')||mgSel(box)!==MG.sel))mgSet(null);
  const off=mgOff(e);if(off){e.stopPropagation();if(e.button===0)MG.pend={sel:mgSel(off),x:e.clientX,y:e.clientY,id:e.pointerId};}},true);
addEventListener('pointerup',e=>{const p=MG.pend;if(!p||p.id!==e.pointerId)return;MG.pend=null;if(Math.hypot(e.clientX-p.x,e.clientY-p.y)<8){mgSet(p.sel);MG.eat=Date.now();}},true);
addEventListener('pointercancel',()=>{MG.pend=null;},true);
/* il primo clic accende soltanto: non sceglie punti né segmenti */
addEventListener('click',e=>{if(mgOff(e)||(MG.eat&&Date.now()-MG.eat<500&&e.target.closest?.('.dmapw svg'))){MG.eat=0;e.stopPropagation();e.preventDefault();}},true);
['wheel','dblclick','touchstart','touchmove','touchend','gesturestart','gesturechange','gestureend'].forEach(ev=>addEventListener(ev,e=>{if(mgOff(e))e.stopPropagation();},{capture:true,passive:true}));
addEventListener('keydown',e=>{if(e.key==='Escape')mgSet(null);});
addEventListener('hashchange',()=>mgSet(null));
/* Safari su iPhone: blocca lo zoom della pagina quando le dita sono sulla mappa */
const inMap=e=>e.target&&e.target.closest&&e.target.closest('#dmapsvg');
['touchstart','touchmove'].forEach(ev=>document.addEventListener(ev,e=>{if(inMap(e)&&(e.touches.length>1||ev==='touchmove'))e.preventDefault();},{passive:false}));
['gesturestart','gesturechange','gestureend'].forEach(ev=>document.addEventListener(ev,e=>{if(inMap(e))e.preventDefault();},{passive:false}));
let lastTap=0;
document.addEventListener('touchend',e=>{if(!inMap(e)||e.touches.length||e.changedTouches.length!==1)return;const now=Date.now();if(now-lastTap<300){e.preventDefault();const t=e.changedTouches[0],svg=document.getElementById('dmapsvg'),m=mapPt(svg,t.clientX,t.clientY);mapZoom(1,m[0],m[1]);lastTap=0;}else lastTap=now;},{passive:false});
$main.addEventListener('dblclick',e=>{const svg=e.target.closest('#dmapsvg');if(!svg)return;const m=mapPt(svg,e.clientX,e.clientY);mapZoom(1,m[0],m[1]);});
function statBox(title,rows){rows=rows.filter(r=>r&&r[1]!=null&&r[1]!=='—');if(!rows.length)return '';return `<div class="dsb"><h4>${title}</h4>${rows.map(([l,v,sec])=>`<div class="dsv ${sec?'sec':''}"><span>${l}</span><b>${v}</b></div>`).join('')}</div>`;}
function dStats(D){
  const cfg=athCfg(D.date),wkg=weightAt(D.date);
  const IF=D.np&&cfg.ftp?D.np/cfg.ftp:null,TSS=IF?(D.moving*D.np*IF)/(cfg.ftp*3600)*100:null;
  const c20=D.curve?D.curve[DUR.indexOf(1200)]:null;
  return `${pmcPanel(D)}<div class="dsgrid">
  ${statBox('Distanza',[['Distanza',fmtKm(D.dist/1000)+' km']])}
  ${statBox('Tempo',[['In movimento',fmtClock(D.moving)],['Trascorso',fmtClock(D.elapsed)]])}
  ${statBox('Velocità',[['Media in movimento',D.avgSpd!=null?nf1.format(D.avgSpd)+' km/h':null],['Massima',D.maxSpd?nf1.format(D.maxSpd)+' km/h':null]])}
  ${D.hasW?statBox('Potenza',[['Media',nf0.format(D.pAvg)+' W'+(wkg?` · ${nf2.format(D.pAvg/wkg)} W/kg`:'')],['Massima',nf0.format(D.pMax)+' W'],['Normalized Power (NP)',D.np?nf0.format(D.np)+' W':null],['Media massima 20 min',c20?nf0.format(c20)+' W':null],['Intensity Factor (IF)',IF?nf3.format(IF):null,1],['Training Stress Score (TSS)',TSS?nf1.format(TSS):null,1],['Misuratore',D.pm?esc(D.pm.label):null],['Correzione slope',D.pmc?(D.pmc>0?'+':'−')+nf1.format(Math.abs(D.pmc))+'% (watt corretti)':null],['FTP usata',cfg.ftp?nf0.format(cfg.ftp)+' W':null,1],['Lavoro',nf0.format(D.kj)+' kJ',1]]):''}
  ${D.lrb&&window.PMA?statBox('Bilanciamento S/D',[['Misuratore',D.pm?esc(D.pm.label):null],...PMA.lrRows(D._lr!==undefined?D._lr:(D._lr=PMA.lrStats(D._a?.w,D._a?.lrb,{lte:D._s.lte,rte:D._s.rte,lps:D._s.lps,rps:D._s.rps}))).map(r=>[r[0],esc(r[1]),r[2]])]):''}
  ${statBox('Frequenza cardiaca',D.hr?[['Media',nf0.format(D.hr.avg)+' bpm'],['Massima',nf0.format(D.hr.max)+' bpm']]:[])}
  ${statBox('Quota',[['Discese salvate',D.descents?String(dsList(D).length):null],['Salita totale',D.gain!=null?nf0.format(D.gain)+' m':null],['Discesa totale',D.loss!=null?nf0.format(D.loss)+' m':null],['Quota minima',D.alt?nf0.format(D.alt.min)+' m':null],['Quota massima',D.alt?nf0.format(D.alt.max)+' m':null],['Pendenza max salita',D.gMax!=null?nf1.format(D.gMax)+' %':null],['Pendenza max discesa',D.gMin!=null?nf1.format(D.gMin)+' %':null]])}
  ${statBox('Cadenza pedalata',D.cad?[['Media',nf0.format(D.cad.avg)+' rpm'],['Massima',nf0.format(D.cad.max)+' rpm']]:[])}
  ${statBox('Temperatura',D.tmp?[['Media',nf1.format(D.tmp.avg)+' °C'],['Minima',nf1.format(D.tmp.min)+' °C'],['Massima',nf1.format(D.tmp.max)+' °C']]:[])}
  ${statBox('Calorie',[['Calorie',D.perf?.calories?nf0.format(D.perf.calories)+' kcal':null]])}
  </div>`;
}
function dLaps(D){
  if(!D.laps.length) return '<p class="small">Strava non ha giri (lap) per questa attività.</p>';
  let cum=0;
  return `<div class="tscroll"><table class="t dlap"><tr><th>Lap</th><th>Tempo</th><th>Cumulato</th><th>Km</th><th>Vel. media</th><th>FC media</th><th>FC max</th><th>Potenza media</th><th>Cadenza</th><th>Salita</th><th>Discesa</th></tr>
  ${D.laps.map((l,i)=>{cum+=l.elapsed_time||0;const on=S.D.hlr?.key===D.id&&S.D.hlr.lap===i;return `<tr class="lapr ${on?'on':''}" data-act="laphl" data-v="${i}" title="Tocca per vederlo sulla mappa e le sue statistiche"><td>${i+1}</td><td>${fmtClock(l.elapsed_time)}</td><td>${fmtClock(cum)}</td><td>${nf2.format((l.distance||0)/1000)}</td><td>${l.avg_speed?nf1.format(l.avg_speed*3.6):'—'}</td><td>${l.avg_hr?nf0.format(l.avg_hr):'—'}</td><td>${l.max_hr?nf0.format(l.max_hr):'—'}</td><td>${l.avg_watts?nf0.format(l.avg_watts)+' W':'—'}</td><td>${l.avg_cadence?nf0.format(l.avg_cadence):'—'}</td><td>${l.elevation_gain!=null?nf0.format(l.elevation_gain)+' m':'—'}</td><td>${l.dn!=null?nf0.format(l.dn)+' m':'—'}</td></tr>`;}).join('')}</table></div>
  <p class="small" style="margin:6px 0 0">Tocca un lap per vederlo sulla mappa e le sue statistiche.</p>${(()=>{if(S.D.hlr?.key!==D.id||S.D.hlr.lap==null)return '';const V=dView(D);return V!==D?dZoomStats(D,V).replace('Statistiche del tratto selezionato','Statistiche del lap '+(S.D.hlr.lap+1)):'';})()}`;
}
function zoneBars(title,names,ranges,secs,colors){
  const tot=secs.reduce((a,b)=>a+b,0)||1;
  return `<h3 class="dzt">${title}</h3>${secs.map((s,i)=>i).reverse().map(i=>`<div class="dz"><div class="dzl"><b>Zona ${i+1}</b> ${ranges[i]} · ${names[i]}</div><div class="dzb"><i style="width:${(secs[i]/tot*100).toFixed(1)}%;background:${colors[i]}"></i></div><span class="mono">${fmtClock(secs[i])}</span><span class="mono dzp">${Math.round(secs[i]/tot*100)}%</span></div>`).join('')}`;
}
function dZones(D){
  const cfg=athCfg(D.date);let h='';
  const ZC=['#9aa0a6','#2f7fd0','#3f9b52','#e2b93b','#e07a1f','#c8323c','#7b1fa2'];
  if(D.hrZ){const b=cfg.hrz;h+=zoneBars('Zone di frequenza cardiaca',['Riscaldamento','Facile','Aerobico','Soglia','Massima'],b.map((v,i)=>i<4?`${v} – ${b[i+1]-1} bpm`:`> ${v} bpm`),D.hrZ,ZC.slice(0,5));}
  else if(D.hasHR) h+='<p class="small">Imposta le zone cardio con “Zone e FTP” per vedere il tempo in ciascuna zona.</p>';
  if(D.pZ){const f=cfg.ftp,l=[0,.55,.75,.9,1.05,1.2,1.5].map(x=>Math.round(x*f));h+=zoneBars('Zone di potenza',['Recupero attivo','Resistenza','Tempo','Soglia','VO2 max','Anaerobico','Neuromuscolare'],l.map((v,i)=>i<6?`${i?v+1:0} – ${l[i+1]} W`:`> ${v} W`),D.pZ,ZC);}
  else if(D.hasW) h+='<p class="small">Imposta l’FTP con “Zone e FTP” per vedere le zone di potenza.</p>';
  return h||'<p class="small">Nessun dato di frequenza cardiaca o potenza.</p>';
}
function dEftp(D,cv){
  const r=cpFit(cv),day=String(D.date||today()).slice(0,10),prof=ftpAt(day);
  const i5=DUR.indexOf(300),i20=DUR.indexOf(1200),weak=!r||!(cv[i5]>0)||!(cv[i20]>0);
  if(!r) return `<div class="eftp eftp1"><div><span class="small">FTP stimato da questa uscita</span><b>—</b><small>servono almeno 3 sforzi tra 3 e 30 minuti con la potenza</small></div></div>`;
  return `<div class="eftp eftp1"><div><span class="small">FTP stimato da questa uscita</span><b>${r.ftp} W</b><small>${r.wp?`W′ ${nf1.format(r.wp)} kJ · `:''}migliori 20 min ${r.p20?nf0.format(r.p20)+' W':'—'}</small></div>
    <div><span class="small">FTP nel Profilo il ${itDate(day)}</span><b>${prof?prof+' W':'—'}</b></div>
    <button class="btn" data-act="deftpsave" data-v="${r.ftp}" data-d="${day}">Salva nel Profilo dal ${itDate(day)}</button>
    <p class="small" style="flex-basis:100%;margin:0">${weak?'⚠ Poco affidabile: in quest’uscita mancano sforzi lunghi.':'È affidabile solo se in quest’uscita hai fatto sforzi al massimo (un test o una salita forte di 5–20 minuti): altrimenti il valore viene più basso del tuo FTP vero.'}</p></div>`;
}
