function mmMap(key,lines,act,legend){
  const L=lines.filter(x=>x.pts?.length>1),W=1000,H=560;
  if(!L.length) return `<div class="panel"><p class="small">Nessuna traccia da mostrare sulla mappa.</p></div>`;
  const sig=L.map(x=>x.id).join(',');let M=S.MM[key];
  if(!M||M.sig!==sig){let la0=90,la1=-90,lo0=180,lo1=-180;for(const x of L)for(const p of x.pts){la0=Math.min(la0,p[0]);la1=Math.max(la1,p[0]);lo0=Math.min(lo0,p[1]);lo1=Math.max(lo1,p[1]);}
    let z=17;for(;z>2;z--){if(mmX(lo1,z)-mmX(lo0,z)<=W-80&&mmY(la0,z)-mmY(la1,z)<=H-80)break;}
    M=S.MM[key]={sig,z,clo:(lo0+lo1)/2,cla:(la0+la1)/2,full:M?.full||false};}
  M.lines=L;M.act=act;
  return `<div class="dmap mmap ${M.full?'full':''}" data-mm="${key}"><div class="dmapw"><svg class="mmsvg" viewBox="0 0 ${W} ${H}" ${M.full?'preserveAspectRatio="xMidYMid slice"':''} role="img" aria-label="Mappa">${mmInner(M,W,H)}</svg>
    <div class="dmapz"><button data-act="mmfull" data-id="${key}" aria-label="Schermo intero">${M.full?'✕':'⛶'}</button><button data-act="mmzoom" data-id="${key}" data-v="1" aria-label="Zoom avanti">+</button><button data-act="mmzoom" data-id="${key}" data-v="-1" aria-label="Zoom indietro">−</button><button data-act="mmfit" data-id="${key}" aria-label="Inquadra tutto">◎</button></div></div>
    <div class="dmapf"><span>${legend||''}</span><span style="flex:1"></span><span>© OpenStreetMap</span></div></div>`;
}
function mmInner(M,W,H){
  const z=M.z,cx=mmX(M.clo,z),cy=mmY(M.cla,z),X=lo=>mmX(lo,z)-cx+W/2,Y=la=>mmY(la,z)-cy+H/2,n=2**z;
  let t='';for(let tx=Math.floor((cx-W/2)/256);tx<=Math.floor((cx+W/2)/256);tx++)for(let ty=Math.floor((cy-H/2)/256);ty<=Math.floor((cy+H/2)/256);ty++){if(ty<0||ty>=n)continue;t+=`<image href="${MAPS.std.u(z,((tx%n)+n)%n,ty)}" x="${(tx*256-cx+W/2).toFixed(1)}" y="${(ty*256-cy+H/2).toFixed(1)}" width="256.5" height="256.5"/>`;}
  const ln=M.lines.map(x=>{const d='M'+x.pts.map(p=>X(p[1]).toFixed(1)+','+Y(p[0]).toFixed(1)).join('L'),a=x.pts[0];
    return `<g class="sgline" data-act="${M.act}" data-id="${esc(x.id)}"><title>${esc(x.title||x.name)}</title><path d="${d}" class="sghit"/><path d="${d}" class="sgp" style="stroke:${x.color||'#fc4c02'}"/><circle cx="${X(a[1]).toFixed(1)}" cy="${Y(a[0]).toFixed(1)}" r="5" class="sgst"/></g>`;}).join('');
  return `<rect width="${W}" height="${H}" class="dmapbg"/>${t}${ln}`;
}
function mmRedraw(key){const M=S.MM[key],el=document.querySelector(`.mmap[data-mm="${key}"] svg`);if(M&&el)el.innerHTML=mmInner(M,1000,560);}
function mmZoom(key,d,fx,fy){const M=S.MM[key];if(!M)return;const nz=Math.max(3,Math.min(18,M.z+d));if(nz===M.z)return;
  if(fx!=null){const cx=mmX(M.clo,M.z),cy=mmY(M.cla,M.z),wx=cx+(fx-500),wy=cy+(fy-280),f=2**(nz-M.z),ncx=wx*f-(fx-500),ncy=wy*f-(fy-280);M.z=nz;mmSetC(M,ncx,ncy);}else M.z=nz;mmRedraw(key);}
function mmSetC(M,px,py){const k=256*2**M.z;M.clo=px/k*360-180;const yy=Math.PI*(1-2*py/k);M.cla=Math.atan(Math.sinh(yy))*180/Math.PI;}
const MMP={key:null,pts:new Map(),moved:0,last:0};
function mmPt(svg,x,y){const r=svg.getBoundingClientRect(),k=Math.max(1000/r.width,560/r.height);/* slice/meet */const sx=1000/r.width,sy=560/r.height,s2=svg.getAttribute('preserveAspectRatio')?Math.min(sx,sy):Math.max(sx,sy);return [(x-r.left-r.width/2)*s2+500,(y-r.top-r.height/2)*s2+280,s2];}
$main.addEventListener('pointerdown',e=>{const box=e.target.closest('.mmap');if(!box||e.target.closest('.dmapz'))return;MMP.key=box.dataset.mm;MMP.pts.set(e.pointerId,[e.clientX,e.clientY]);if(MMP.pts.size===1)MMP.moved=0;});
$main.addEventListener('pointermove',e=>{if(!MMP.key||!MMP.pts.has(e.pointerId))return;const M=S.MM[MMP.key],svg=document.querySelector(`.mmap[data-mm="${MMP.key}"] svg`);if(!M||!svg)return;
  const prev=MMP.pts.get(e.pointerId);
  if(MMP.pts.size===2){const [a,b]=[...MMP.pts.values()];const d0=Math.hypot(a[0]-b[0],a[1]-b[1]);MMP.pts.set(e.pointerId,[e.clientX,e.clientY]);const [c,d]=[...MMP.pts.values()];const d1=Math.hypot(c[0]-d[0],c[1]-d[1]);MMP.pinch=(MMP.pinch||0)+Math.log2(d1/(d0||1));MMP.moved+=10;
    if(Math.abs(MMP.pinch)>=.6){const m=mmPt(svg,(c[0]+d[0])/2,(c[1]+d[1])/2);mmZoom(MMP.key,MMP.pinch>0?1:-1,m[0],m[1]);MMP.pinch=0;}return;}
  const [,,k]=mmPt(svg,0,0),dx=(e.clientX-prev[0])*k,dy=(e.clientY-prev[1])*k;MMP.moved+=Math.abs(e.clientX-prev[0])+Math.abs(e.clientY-prev[1]);MMP.pts.set(e.pointerId,[e.clientX,e.clientY]);
  if(MMP.moved<4)return;mmSetC(M,mmX(M.clo,M.z)-dx,mmY(M.cla,M.z)-dy);if(!MMP.raf)MMP.raf=requestAnimationFrame(()=>{MMP.raf=null;mmRedraw(MMP.key);});});
const mmUp=e=>{if(!MMP.pts.has(e.pointerId))return;MMP.pts.delete(e.pointerId);if(!MMP.pts.size){if(MMP.moved>=4)MMP.last=Date.now();MMP.key=null;MMP.pinch=0;}};
$main.addEventListener('pointerup',mmUp);$main.addEventListener('pointercancel',mmUp);
document.addEventListener('click',e=>{if(Date.now()-MMP.last<350&&e.target.closest&&e.target.closest('.mmap svg')){e.stopPropagation();e.preventDefault();}},true);
$main.addEventListener('wheel',e=>{const svg=e.target.closest('.mmap svg');if(!svg)return;e.preventDefault();MMP.acc=(MMP.acc||0)+e.deltaY;if(Math.abs(MMP.acc)<60)return;const key=svg.closest('.mmap').dataset.mm,m=mmPt(svg,e.clientX,e.clientY);mmZoom(key,MMP.acc<0?1:-1,m[0],m[1]);MMP.acc=0;},{passive:false});
$main.addEventListener('dblclick',e=>{const svg=e.target.closest('.mmap svg');if(!svg)return;const key=svg.closest('.mmap').dataset.mm,m=mmPt(svg,e.clientX,e.clientY);mmZoom(key,1,m[0],m[1]);});
['touchstart','touchmove'].forEach(ev=>document.addEventListener(ev,e=>{if(e.target?.closest?.('.mmap svg')&&(e.touches.length>1||ev==='touchmove'))e.preventDefault();},{passive:false}));
function segOverview(list){
  const L=list.filter(x=>x.pts?.length>1);if(!L.length) return '';
  let la0=90,la1=-90,lo0=180,lo1=-180;for(const x of L)for(const p of x.pts){la0=Math.min(la0,p[0]);la1=Math.max(la1,p[0]);lo0=Math.min(lo0,p[1]);lo1=Math.max(lo1,p[1]);}
  const W=1000,H=520,PAD=30,mx=lo=>(lo+180)/360,my=la=>{const r=la*Math.PI/180;return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2;};
  let z=16;for(;z>2;z--){const k=256*2**z;if((mx(lo1)-mx(lo0))*k<=W-2*PAD&&(my(la0)-my(la1))*k<=H-2*PAD)break;}
  const k=256*2**z,cx=(mx(lo0)+mx(lo1))/2*k,cy=(my(la0)+my(la1))/2*k,X=lo=>mx(lo)*k-cx+W/2,Y=la=>my(la)*k-cy+H/2;
  const tx0=Math.floor((cx-W/2)/256),tx1=Math.floor((cx+W/2)/256),ty0=Math.floor((cy-H/2)/256),ty1=Math.floor((cy+H/2)/256);
  let tiles='';for(let tx=tx0;tx<=tx1;tx++)for(let ty=ty0;ty<=ty1;ty++){if(ty<0||ty>=2**z)continue;const n=2**z,xx=((tx%n)+n)%n;tiles+=`<image href="${MAPS.std.u(z,xx,ty)}" x="${(tx*256-cx+W/2).toFixed(1)}" y="${(ty*256-cy+H/2).toFixed(1)}" width="256" height="256"/>`;}
  const lines=L.map(x=>{const d='M'+x.pts.map(p=>X(p[1]).toFixed(1)+','+Y(p[0]).toFixed(1)).join('L');const a=x.pts[0];
    return `<g class="sgline" data-act="saopen" data-id="${esc(x.id)}"><title>${esc(x.name)}${x.dist?' · '+nf2.format(x.dist/1000)+' km':''}${x.grade!=null?' · '+nf1.format(x.grade)+'%':''}</title><path d="${d}" class="sghit"/><path d="${d}" class="sgp ${x.star?'star':''}"/><circle cx="${X(a[1]).toFixed(1)}" cy="${Y(a[0]).toFixed(1)}" r="5" class="sgst"/></g>`;}).join('');
  return `<div class="dmap sgmap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mappa dei segmenti"><rect width="${W}" height="${H}" class="dmapbg"/>${tiles}${lines}</svg><div class="dmapf"><span>Tocca un segmento per aprirlo · il pallino è la partenza${L.some(x=>x.star)?' · in giallo i preferiti':''}</span><span style="flex:1"></span><span>© OpenStreetMap</span></div></div>`;
}
function viewSegArchive(){
  const A=S.SA,all=saAll();
  let h=`<div class="panel"><div class="bar" style="margin:0 0 8px"><h3 style="margin:0">🟧 Archivio segmenti</h3><span style="flex:1"></span>${A.busy?`<span class="small">${esc(A.busy)}</span>`:'<button class="btn" data-act="sastar">⭐ Importa i preferiti da Strava</button>'}</div>
    ${A.err?`<p class="ferr">${esc(A.err)}</p>`:''}<p class="small" style="margin:0">Qui ci sono i tuoi segmenti, quelli trovati nei percorsi Strava che analizzi e i tuoi preferiti. Analizzando un tour Komoot o un file, l’app cerca anche tra questi.</p></div>`;
  if(!all.length) return h+'<div class="empty"><h3>Nessun segmento salvato</h3><p>Analizza un percorso Strava e cerca i suoi segmenti, oppure importa i preferiti.</p></div>';
  const q=A.q.trim().toLowerCase();
  let list=all.filter(x=>(!A.f||(A.f==='star'?x.star:A.f==='climb'?x.cat>0:true))&&(!q||qMatch(x.name,q)));
  const so={mio:(a,b)=>(a.ord??1e9)-(b.ord??1e9)||String(a.at).localeCompare(String(b.at)),nome:(a,b)=>a.name.localeCompare(b.name,'it'),km:(a,b)=>(b.dist||0)-(a.dist||0),pend:(a,b)=>(b.grade||0)-(a.grade||0),cat:(a,b)=>(b.cat||0)-(a.cat||0)}[A.sort]||((a,b)=>0);list.sort(so);
  const ro=A.sort==='mio'&&A.reord&&!q&&!A.f&&!PL.on.sg;
  h+=`<div class="ctl"><input class="search" type="search" id="saq" data-inp="saq" value="${esc(A.q)}" placeholder="Cerca un segmento per nome…" style="flex:1;min-width:200px">
    <select class="sel" data-chg="saf"><option value="">Tutti</option><option value="star" ${A.f==='star'?'selected':''}>⭐ Preferiti</option><option value="climb" ${A.f==='climb'?'selected':''}>Solo salite categorizzate</option></select>
    <select class="sel" data-chg="sasort">${[['mio','Il mio ordine'],['nome','Nome A–Z'],['km','Più lunghi'],['pend','Più ripidi'],['cat','Categoria']].map(([k,l])=>`<option value="${k}" ${A.sort===k?'selected':''}>${l}</option>`).join('')}</select>
    ${A.sort==='mio'?`<button class="btn ${A.reord?'primary':'ghost'}" data-act="sareord">${A.reord?'✓ Fatto':'✎ Riordina'}</button>`:''}${plBtn('sg','Per città')}</div>
    ${A.sort==='mio'&&A.reord&&(q||A.f)?'<p class="small">Per riordinare togli ricerca e filtro.</p>':''}${ro?'<p class="small">Trascina le righe (Mac) o usa ↑ ↓.</p>':''}
    <p class="small">${list.length} di ${all.length} segmenti</p>`+mmMap('seg',list.filter(x=>x.pts?.length).map(x=>({id:x.id,name:x.name,pts:x.pts,color:x.star?'#eab308':'#fc4c02',title:`${x.name}${x.dist?' · '+nf2.format(x.dist/1000)+' km':''}${x.grade!=null?' · '+nf1.format(x.grade)+'%':''}`})),'saopen','Trascina per spostarti, rotellina o due dita per lo zoom · tocca un segmento per aprirlo'+(list.some(x=>x.star)?' · in giallo i preferiti':''));
  const tab=list=>`<div class="tscroll"><table class="t sgtab"><tr><th>Segmento</th><th>Lunghezza</th><th>Pendenza</th><th>Dislivello</th><th></th></tr>${list.map((x,i)=>A.edit===x.id?`<tr><td colspan="5"><div class="aredit" style="border:0;margin:0;padding:0"><div class="f"><label>Nome</label><input data-saf="name" data-id="${esc(x.id)}" value="${esc(x.name)}"></div><div class="f"><label>Nota</label><input data-saf="note" data-id="${esc(x.id)}" value="${esc(x.note||'')}"></div><div class="mfoot" style="grid-column:1/-1"><button class="btn ghost" data-act="saedit" data-id="${esc(x.id)}">Annulla</button><button class="btn primary" data-act="sastore" data-id="${esc(x.id)}">Salva</button></div></div></td></tr>`:`<tr ${ro?`draggable="true" data-drag="sa" data-id="${esc(x.id)}" class="drg"`:''}><td>${ro?`<span class="mvb"><button class="btn ghost" data-act="samv" data-id="${esc(x.id)}" data-v="-1" ${i?'':'disabled'} aria-label="Su">↑</button><button class="btn ghost" data-act="samv" data-id="${esc(x.id)}" data-v="1" ${i<list.length-1?'':'disabled'} aria-label="Giù">↓</button></span>`:''}${x.star?'⭐ ':''}<button class="linkbtn" ${x.mine?`data-act="dc-open" data-k="m" data-v="${esc(x.id)}"`:`data-ss="${esc(x.id)}"`}><b>${esc(x.name)}</b></button>${x.pts?.length>1?' '+ctBtn((x.mine?'m:':'s:')+x.id):''}${komTxt(x.id)?`<div class="small">${esc(komTxt(x.id))}</div>`:''}${x.note?`<div class="small">${esc(x.note)}</div>`:''}${x.cat?` <span class="ccat">${x.cat===5?'HC':'Cat '+(5-x.cat)}</span>`:''}</td><td class="mono">${x.dist?nf2.format(x.dist/1000)+' km':'—'}</td><td class="mono">${x.grade!=null?nf1.format(x.grade)+'%':'—'}</td><td class="mono">${x.elev!=null?nf0.format(x.elev)+' m':'—'}</td>
    <td style="white-space:nowrap"><button class="btn ghost" data-act="sgfav" data-id="${esc(x.id)}" title="${x.star?'Togli dai preferiti':'Aggiungi ai preferiti'}">${x.star?'⭐':'☆'}</button><button class="btn ghost" data-act="saedit" data-id="${esc(x.id)}" title="Cambia nome e nota">✎</button><button class="btn ghost" data-act="saopen" data-id="${esc(x.id)}">Apri e analizza ›</button>${x.mine?`<button class="btn ghost ${MS.open===x.id?'on':''}" data-act="dc-open" data-k="m" data-v="${esc(x.id)}">Tempi (${dsPasses(MS.map.get(x.id)).length})</button>`:`<button class="btn ghost ${SS.open===x.id?'on':''}" data-ss="${esc(x.id)}">Tempi</button><a class="btn ghost" href="https://www.strava.com/segments/${esc(x.id)}" target="_blank" rel="noopener" title="Apri su Strava">↗</a>`}${A.del===x.id?`<button class="btn danger" data-act="sadelok" data-id="${esc(x.id)}">Elimina</button><button class="btn ghost" data-act="sadelno">No</button>`:`<button class="btn ghost danger" data-act="sadel" data-id="${esc(x.id)}" title="Togli dall’archivio">🗑</button>`}</td></tr>${x.mine&&MS.open===x.id?`<tr><td colspan="5" class="attcell">${dsPassTable(MS.map.get(x.id),null,null,MS)||'<p class="small">Nessun passaggio.</p>'}</td></tr>`:''}${!x.mine&&SS.open===x.id?`<tr><td colspan="5" class="attcell">${ssTable(x)}</td></tr>`:''}`).join('')}</table></div>`;
  h+=PL.on.sg?plHtml(list,all,x=>x.start?.length===2?x.start:x.pts?.[0]||null,'town',tab,'s',q):tab(list);
  return h;
}
/* ---------- percorsi salvati su Strava -> archivio percorsi ---------- */
async function arStravaImport(quiet){
  if(S.AR.imp)return;S.AR.imp='Leggo i tuoi percorsi da Strava…';render();
  try{const me=await sgApi('/athlete');const list=[];for(let pg=1;pg<=5;pg++){const j=await sgApi(`/athletes/${me.id}/routes?per_page=100&page=${pg}`);if(!Array.isArray(j)||!j.length)break;list.push(...j);if(j.length<100)break;}
    let n=0;for(const r of list){const rid=r.id_str||String(r.id),link='https://www.strava.com/routes/'+rid,key=arKey({link});
      const poly=r.map?.summary_polyline||r.map?.polyline||null;
      if(S.AR.map.has(key)){const o=S.AR.map.get(key);if(poly&&!o.poly)await S.db.doc('routes/'+key).set({...o,poly});continue;}
      await S.db.doc('routes/'+key).set({id:key,name:r.name||'Percorso Strava',note:r.description||'',cat:'',src:'strava',link,copy:false,at:new Date().toISOString(),km:Math.round((r.distance||0)/100)/10,gain:Math.round(r.elevation_gain||0),climbs:null,unp:null,strava:true,poly});n++;}
    try{localStorage.setItem('ck_rtsync',String(Date.now()));}catch(e){}
    if(!quiet||n) flash(n?`${n} percorsi Strava aggiunti all’archivio.`:'Nessun percorso Strava nuovo.');
  }catch(e){if(!quiet)flash('Percorsi Strava: '+(e.message||'errore'));}
  S.AR.imp=null;render();
}
async function arRwImport(){
  if(S.AR.imp)return;S.AR.imp='Leggo i tuoi percorsi da RideWithGPS…';render();
  try{const list=[];for(let pg=1;pg<=10;pg++){const r=await fetch('/api/rwgps/routes?page='+pg,{credentials:'same-origin'});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||'errore '+r.status);list.push(...(j.routes||[]));if(!j.next)break;}
    let n=0;for(const r of list){const link='https://ridewithgps.com/routes/'+r.id,key=arKey({link});if(S.AR.map.has(key))continue;
      await S.db.doc('routes/'+key).set({id:key,name:r.name||'Percorso RideWithGPS',note:'',cat:'',src:'rwgps',link,copy:false,at:new Date().toISOString(),km:Math.round((r.distance||0)/100)/10,gain:Math.round(r.elevation_gain||0),climbs:null,unp:null,poly:null});n++;}
    flash(n?`${n} percorsi RideWithGPS aggiunti all’archivio.`:list.length?'Nessun percorso RideWithGPS nuovo.':'Nel tuo account RideWithGPS non ho trovato percorsi.');
  }catch(e){flash('RideWithGPS: '+(e.message||'errore'));}
  S.AR.imp=null;render();
}
/* ---------- piano di gara ---------- */
const RTYPE={gruppo:['Granfondo / in gruppo',.65],solo:['Da solo (crono)',null],mtb:['MTB XC / marathon',null]};
const idxAtTime=(tm,t)=>{let lo=0,hi=tm.length-1;while(lo<hi){const m=(lo+hi)>>1;if(tm[m]<t)lo=m+1;else hi=m;}return lo;};
