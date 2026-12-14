function bearing(a,b,c,d){const r=Math.PI/180,y=Math.sin((d-b)*r)*Math.cos(c*r),x=Math.cos(a*r)*Math.sin(c*r)-Math.sin(a*r)*Math.cos(c*r)*Math.cos((d-b)*r);return (Math.atan2(y,x)/r+360)%360;}
function anApplyWx(D){
  const W=S.AN.wx;if(!W?.rows?.length) return;const s=D._s,n=s.time.length,rows=W.rows,head=new Float32Array(n);
  let q=0;for(let i=0;i<n;i++){while(q<rows.length-1&&Math.abs(rows[q+1].i-i)<Math.abs(rows[q].i-i))q++;
    const a=Math.max(0,i-3),b=Math.min(n-1,i+3);const br=bearing(s.location[a][0],s.location[a][1],s.location[b][0],s.location[b][1]);
    head[i]=rows[q].ws*Math.cos((rows[q].wd-br)*Math.PI/180);}
  D.windArr=head;D.windPts=rows;D.wxStep=rows.length>1?(rows[rows.length-1].km-rows[0].km)*1000/(rows.length-1):3000;
  const rain=new Float32Array(n);q=0;for(let i=0;i<n;i++){while(q<rows.length-1&&Math.abs(rows[q+1].i-i)<Math.abs(rows[q].i-i))q++;rain[i]=rows[q].pp??(rows[q].pr>0?60:0);}D.rainArr=rain;
  let hd=0,tl=0,cr=0;for(let i=1;i<n;i++){const dd=s.distance[i]-s.distance[i-1];if(head[i]>5)hd+=dd;else if(head[i]<-5)tl+=dd;else cr+=dd;}
  const tot=hd+tl+cr||1;D.windSum={hd:hd/tot,tl:tl/tot,cr:cr/tot};
}
const WCODE=c=>c==null?'':c===0?'☀️':c<=2?'🌤️':c===3?'☁️':c<=48?'🌫️':c<=57?'🌦️':c<=67?'🌧️':c<=77?'🌨️':c<=82?'🌧️':c<=86?'🌨️':'⛈️';
const windArrow=(deg,sz=18)=>`<span class="warr" style="transform:rotate(${(deg+180)%360}deg);width:${sz}px;height:${sz}px">↑</span>`;
/* ---------- vista ---------- */
/* barre fondo / tipo di strada: tocca per colorare il percorso sulla mappa, tocca una voce per farla risaltare */
function catBars(arr,cats,D,k){
  if(!arr) return '';const s=D._s,n=s.time.length,tot=new Array(cats.length).fill(0);
  for(let i=1;i<n;i++){const c=arr[i];if(c<0)continue;tot[c]+=s.distance[i]-s.distance[i-1];}
  const all=tot.reduce((a,b)=>a+b,0)||1,hl=k&&S.D.mhl?.k===k?S.D.mhl:null,sel=hl?.c??null;
  const st=c=>sel==null?'':sel===c?'on':'dim';
  return `${k?`<div class="cathd"><button class="btn ghost ${hl?'on':''}" data-act="anhl" data-k="${k}" data-v="all">🗺 ${hl?'Colorato sulla mappa':'Colora il percorso sulla mappa'}</button>${S.D.mhl?'<button class="btn ghost" data-act="anhl" data-v="off">↺ Torna alla mappa di prima</button>':''}</div>`:''}
  <div class="sbar">${tot.map((v,c)=>v>0?`<i class="${st(c)}" style="flex:${v};background:${cats[c][1]}" title="${cats[c][0]}" ${k?`data-act="anhl" data-k="${k}" data-v="${c}"`:''}></i>`:'').join('')}</div>
  <div class="slegend ${k?'clk':''}">${tot.map((v,c)=>v>0?(k?`<button class="slg ${st(c)}" data-act="anhl" data-k="${k}" data-v="${c}" style="--sc:${cats[c][1]}">`:'<span>')+`<i style="background:${cats[c][1]}"></i>${cats[c][0]} <b>${nf1.format(v/1000)} km</b> · ${Math.round(v/all*100)}%`+(k?'</button>':'</span>'):'').join('')}</div>`;
}
/* ================= ARCHIVIO PERCORSI ================= */
try{{const v=localStorage.getItem('ck_cmini');S.cmini=v===null||v==='1';}S.cbCol=new Set(JSON.parse(localStorage.getItem('ck_cbcol')||'[]'));}catch(e){}
S.AR={map:new Map(),ver:0,q:'',cat:'',src:'',sort:'data',edit:null,del:null};
const AR_CATS=['Strada','Gravel','MTB','Enduro','E-bike'];
function arKey(R){return R.link?'l_'+[...R.link].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7).toString(36):null;}
function arFind(R){if(!R)return null;const k=arKey(R);if(k&&S.AR.map.has(k))return S.AR.map.get(k);if(R.arId&&S.AR.map.has(R.arId))return S.AR.map.get(R.arId);return null;}
function arSummary(D){
  const out={km:Math.round(D.dist/100)/10,gain:Math.round(D.gain||0),climbs:D.climbs.length,altMax:D.alt?Math.round(D.alt.max):null,unp:null};
  if(D.catSurf&&D.cum){let un=0,kn=0;for(let i=1;i<D.cum.length;i++){const c=D.catSurf[i],d=D.cum[i]-D.cum[i-1];if(c<0||c===5)continue;kn+=d;if(c>=1&&c<=3)un+=d;}if(kn>0)out.unp=Math.round(un/kn*100);}
  return out;
}
function arSimplify(R){/* copia leggera: un punto ogni ~25 m, coordinate a 5 decimali */
  const P=R.pts,keep=[0];let acc=0;for(let i=1;i<P.length;i++){acc+=hav(P[i-1][0],P[i-1][1],P[i][0],P[i][1]);if(acc>=25||i===P.length-1){keep.push(i);acc=0;}}
  const idx=new Map(keep.map((v,j)=>[v,j]));const remap=segs=>segs?segs.map(([f,t,c])=>{let a=0,b=0;for(let j=0;j<keep.length;j++){if(keep[j]<=f)a=j;if(keep[j]<=t)b=j;}return [a,b,c];}):undefined;
  return {name:R.name,src:R.src,link:R.link,pts:keep.map(i=>[+P[i][0].toFixed(5),+P[i][1].toFixed(5),P[i][2]!=null?Math.round(P[i][2]):null]),ksurf:remap(R.ksurf),kway:remap(R.kway),osurf:R.osurf?keep.map(i=>R.osurf[i]):undefined,oguess:R.oguess?keep.map(i=>R.oguess[i]):undefined,ocond:R.ocond?keep.map(i=>R.ocond[i]):undefined,oway:R.oway?keep.map(i=>R.oway[i]):undefined};
}
function arSaveBtns(){
  const R=S.AN.route,f=arFind(R);
  if(f) return `<span class="small">✓ Nell’archivio come “${esc(f.name)}”</span>${!f.copy&&R.link?' <button class="btn ghost" data-act="arcopy" data-id="'+esc(f.id)+'">Salva anche una copia</button>':''}`;
  return R?.link?`<button class="btn" data-act="arsave">☆ Salva nell’archivio</button><button class="btn ghost" data-act="arsave" data-v="copy" title="Oltre al link salva una copia leggera del percorso">+ con copia</button>`:`<button class="btn" data-act="arsave" data-v="copy">☆ Salva nell’archivio</button>`;
}
async function arSave(copy){
  const R=S.AN.route,D=S.D.cache.get('analisi');if(!R||!D)return;
  const id=arKey(R)||('f_'+Date.now().toString(36));copy=copy||!R.link;
  try{
    if(copy) await blobPut('route:'+id,arSimplify(R));
    await S.db.doc('routes/'+id).set({id,name:R.name||'Percorso',note:'',cat:'',src:R.src||'file',link:R.link||null,copy:!!copy,at:new Date().toISOString(),poly:polyEnc(routePoly(R.pts)),pv:2,...arSummary(D)});
    R.arId=id;flash('Salvato nell’archivio.');
  }catch(e){flash('Non sono riuscito a salvare: '+(e.message||'errore'));}
}
async function arAddCopy(id){const R=S.AN.route,r=S.AR.map.get(id);if(!R||!r)return;try{await blobPut('route:'+id,arSimplify(R));await S.db.doc('routes/'+id).set({...r,copy:true});flash('Copia salvata.');}catch(e){flash('Non sono riuscito a salvare la copia.');}}
async function arOpen(id){
  anRecAdd('r:'+id);
  const r=S.AR.map.get(id);if(!r)return;S.AN.tab='analizza';location.hash='#analisi';
  if(r.copy) await anLoad(blobGet('route:'+id).then(x=>({...x,arId:id,link:r.link||x.link})).catch(()=>r.link?anFromLink(r.link).then(x=>({...x,arId:id,link:r.link})):Promise.reject(new Error('Copia del percorso non trovata'))));
  else if(r.link) await anLoad(anFromLink(r.link).then(x=>({...x,arId:id,link:r.link})));
  setTimeout(()=>{const R2=S.AN.route,cur=S.AR.map.get(id);if(R2?.pts&&R2.arId===id&&cur&&(!cur.poly||cur.pv!==2))S.db.doc('routes/'+id).set({...cur,poly:polyEnc(routePoly(R2.pts)),pv:2}).catch(()=>{});},3000);
  /* aggiorna il riassunto (es. % sterrato arrivata dopo) */
  const D=S.D.cache.get('analisi');if(D&&S.AR.map.get(id))setTimeout(()=>{const D2=S.D.cache.get('analisi');if(D2){const sm=arSummary(D2);const cur=S.AR.map.get(id);if(cur&&(cur.unp==null&&sm.unp!=null))S.db.doc('routes/'+id).set({...cur,...sm}).catch(()=>{});}},8000);
}
/* ordine personalizzato: sposto un elemento e riscrivo l'ordine */
function newOrder(ids,id,to){const a=ids.filter(x=>x!==id);const k=typeof to==='number'?Math.max(0,Math.min(a.length,to)):Math.max(0,a.indexOf(to));a.splice(k,0,id);return a;}
async function saReorder(id,to){const ids=saAll().sort((a,b)=>(a.ord??1e9)-(b.ord??1e9)||String(a.at).localeCompare(String(b.at))).map(x=>x.id);
  const ord=newOrder(ids,id,typeof to==='number'?ids.indexOf(id)+to:to);const cur=(await S.db.doc('segarch/all').get()).data()?.items||{};ord.forEach((k,i)=>{if(cur[k])cur[k].ord=i;const x=S.SA.map.get(k);if(x)x.ord=i;});
  await S.db.doc('segarch/all').set({items:cur});if(MS.map.size)await dsMod(c=>{ord.forEach((k,i)=>{if(c[k])c[k].ord=i;});},MS);render();}
async function arReorder(id,to){const ids=[...S.AR.map.values()].sort((a,b)=>(a.ord??1e9)-(b.ord??1e9)||(a.at<b.at?1:-1)).map(x=>x.id);
  const ord=newOrder(ids,id,typeof to==='number'?ids.indexOf(id)+to:to);const ch=[];ord.forEach((k,i)=>{const r=S.AR.map.get(k);if(r&&r.ord!==i){r.ord=i;ch.push(r);}});render();
  for(const r of ch) await S.db.doc('routes/'+r.id).set({...r}).catch(()=>{});}
let dragSrc=null;
$main.addEventListener('dragstart',e=>{const el=e.target.closest?.('[data-drag]');if(!el)return;dragSrc={k:el.dataset.drag,id:el.dataset.id};e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',el.dataset.id);}catch(x){}el.classList.add('dragging');});
$main.addEventListener('dragover',e=>{const el=e.target.closest?.('[data-drag]');if(!el||!dragSrc||el.dataset.drag!==dragSrc.k)return;e.preventDefault();document.querySelectorAll('.dragover').forEach(x=>x.classList.remove('dragover'));el.classList.add('dragover');});
$main.addEventListener('drop',e=>{const el=e.target.closest?.('[data-drag]');if(!el||!dragSrc||el.dataset.drag!==dragSrc.k)return;e.preventDefault();const a=dragSrc.id,b=el.dataset.id;dragSrc=null;if(a===b)return;
  if(el.dataset.drag==='sa')saReorder(a,b).catch(()=>flash('Non sono riuscito a salvare l’ordine.'));else if(el.dataset.drag==='ar')arReorder(a,b).catch(()=>flash('Non sono riuscito a salvare l’ordine.'));else if(el.dataset.drag==='an')anTileMove(a,b);});
$main.addEventListener('dragend',()=>{dragSrc=null;document.querySelectorAll('.dragover,.dragging').forEach(x=>x.classList.remove('dragover','dragging'));});
async function arFillPolys(){/* tracce per la mappa: dalle copie salvate */
  for(const r of S.AR.map.values()){if(r.pv===2||!r.copy)continue;try{const x=await blobGet('route:'+r.id);if(x?.pts?.length)await S.db.doc('routes/'+r.id).set({...r,poly:polyEnc(routePoly(x.pts)),pv:2});}catch(e){}}
}
function viewRouteArchive(){
  const A=S.AR,all=[...A.map.values()];
  const imp=`<div class="bar" style="margin:0 0 8px"><span style="flex:1"></span>${S.AR.imp?`<span class="small">${esc(S.AR.imp)}</span>`:'<button class="btn ghost" data-act="arstrava">⤓ Importa i miei percorsi Strava</button><button class="btn ghost" data-act="arrwgps">⤓ Importa da RideWithGPS</button>'}</div>`;
  if(!all.length) return imp+'<div class="empty"><h3>Archivio vuoto</h3><p>Analizza un percorso (link Komoot/Strava o file) e premi “☆ Salva nell’archivio”, oppure importa i tuoi percorsi salvati su Strava.</p></div>';
  const cats=[...new Set([...AR_CATS,...all.map(r=>r.cat).filter(Boolean)])];
  const q=A.q.trim().toLowerCase();
  let list=all.filter(r=>(!A.cat||(A.cat==='*'?r.fav:A.cat==='-'?!r.cat:r.cat===A.cat))&&(!A.src||r.src===A.src)&&(!q||(r.name+' '+(r.note||'')+' '+(r.cat||'')).toLowerCase().includes(q)));
  const so={mio:(a,b)=>(a.ord??1e9)-(b.ord??1e9)||(a.at<b.at?1:-1),data:(a,b)=>a.at<b.at?1:-1,nome:(a,b)=>a.name.localeCompare(b.name,'it'),km:(a,b)=>b.km-a.km,kmu:(a,b)=>a.km-b.km,disl:(a,b)=>b.gain-a.gain,sterr:(a,b)=>(b.unp??-1)-(a.unp??-1)}[A.sort]||((a,b)=>0);list.sort(so);
  const SRC={komoot:'Komoot',strava:'Strava',rwgps:'RideWithGPS',file:'File',link:'Link'};
  let h=imp+`<div class="panel"><div class="ctl artools"><input class="search" type="search" id="arq" data-inp="arq" value="${esc(A.q)}" placeholder="Cerca per nome, nota, categoria…" style="flex:1;min-width:200px">
    <select class="sel" data-chg="arcat"><option value="">Tutte le categorie</option><option value="*" ${A.cat==='*'?'selected':''}>⭐ Solo preferiti</option>${cats.map(c=>`<option ${A.cat===c?'selected':''}>${esc(c)}</option>`).join('')}<option value="-" ${A.cat==='-'?'selected':''}>Senza categoria</option></select>
    <select class="sel" data-chg="arsrc"><option value="">Tutte le fonti</option>${Object.entries(SRC).map(([k,l])=>`<option value="${k}" ${A.src===k?'selected':''}>${l}</option>`).join('')}</select>
    <select class="sel" data-chg="arsort">${[['mio','Il mio ordine'],['data','Più recenti'],['nome','Nome A–Z'],['km','Più lunghi'],['kmu','Più corti'],['disl','Più dislivello'],['sterr','Più sterrato']].map(([k,l])=>`<option value="${k}" ${A.sort===k?'selected':''}>${l}</option>`).join('')}</select>${plBtn('rt','Per città')}</div>
    ${A.sort==='mio'?`<button class="btn ${A.reord?'primary':'ghost'}" data-act="arreord">${A.reord?'✓ Fatto':'✎ Riordina'}</button>`:''}</div>
    <p class="small" style="margin:6px 0 0">${list.length} di ${all.length} percorsi${A.sort==='mio'&&A.reord?(q||A.cat||A.src?' · per riordinare togli ricerca e filtri':' · trascina (Mac) o usa ↑ ↓'):''}</p></div>`;
  const rro=A.sort==='mio'&&A.reord&&!q&&!A.cat&&!A.src&&!PL.on.rt;
  {const CC={Strada:'#2563eb',Gravel:'#a16207',MTB:'#16a34a',Enduro:'#dc2626','E-bike':'#7c3aed'};const withP=list.filter(r=>r.poly);
   h+=mmMap('rt',withP.map(r=>({id:r.id,name:r.name,pts:polyDec(r.poly),color:CC[r.cat]||'#fc4c02',title:`${r.name} · ${fmtKm(r.km)} km · ${nf0.format(r.gain||0)} m D+`})),'aropen',`${withP.length<list.length?`${list.length-withP.length} percorsi non hanno ancora la traccia: si aggiunge quando li apri (o reimportando quelli Strava) · `:''}tocca un percorso per aprirlo · colori per categoria`);
   if(!S.AR.polyTried&&all.some(r=>r.copy&&r.pv!==2)){S.AR.polyTried=true;setTimeout(arFillPolys,0);}}
  h+=`<datalist id="arcats">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>`;
  const cards=list=>list.map((r,i)=>{
    const ed=A.edit===r.id,del=A.del===r.id;
    return `<div class="arcard ${rro?'drg':''}" ${rro?`draggable="true" data-drag="ar" data-id="${esc(r.id)}"`:''}><div class="arhead">${rro?`<span class="mvb col"><button class="btn ghost" data-act="armv" data-id="${esc(r.id)}" data-v="-1" ${i?'':'disabled'} aria-label="Su">↑</button><button class="btn ghost" data-act="armv" data-id="${esc(r.id)}" data-v="1" ${i<list.length-1?'':'disabled'} aria-label="Giù">↓</button></span>`:''}<div class="armain"><div class="arname">${esc(r.name)}${r.cat?` <span class="arcat">${esc(r.cat)}</span>`:''}</div>
      <div class="arnums"><span><b>${fmtKm(r.km)}</b> km</span><span><b>${nf0.format(r.gain||0)}</b> m D+</span>${r.poly?`<span>${ctBtn('r:'+r.id)}</span>`:''}<span><b>${r.climbs??0}</b> salite</span><span><b>${r.unp!=null?r.unp+'%':'—'}</b> sterrato</span></div>
      <div class="small">${esc(SRC[r.src]||r.src||'')}${r.link?` · <a href="${esc(r.link)}" target="_blank" rel="noopener" class="alink" style="font-weight:500">link</a>`:''}${r.copy?' · copia salvata':''} · salvato il ${itDate(String(r.at).slice(0,10))}</div>
      ${r.note&&!ed?`<div class="arnote">${esc(r.note)}</div>`:''}</div>
      <div class="aract"><button class="btn ghost" data-act="arfav" data-id="${esc(r.id)}" title="${r.fav?'Togli dai preferiti':'Aggiungi ai preferiti'}">${r.fav?'⭐':'☆'}</button><button class="btn primary" data-act="aropen" data-id="${esc(r.id)}">Apri</button><button class="btn ghost" data-act="aredit" data-id="${esc(r.id)}" title="Modifica nome, nota e categoria">✎</button>${del?'':`<button class="btn ghost danger" data-act="ardel" data-id="${esc(r.id)}" title="Elimina">🗑</button>`}</div></div>
      ${del?`<div class="confirm" style="margin-top:8px">Eliminare “${esc(r.name)}” dall’archivio? <button class="btn danger" data-act="ardelok" data-id="${esc(r.id)}">Elimina</button><button class="btn ghost" data-act="ardelno">Annulla</button></div>`:''}
      ${ed?`<div class="aredit"><div class="f"><label>Nome</label><input data-arf="name" data-id="${esc(r.id)}" value="${esc(r.name)}"></div>
        <div class="f"><label>Categoria</label><input data-arf="cat" data-id="${esc(r.id)}" list="arcats" value="${esc(r.cat||'')}" placeholder="es. Gravel"></div>
        <div class="f" style="grid-column:1/-1"><label>Nota</label><textarea data-arf="note" data-id="${esc(r.id)}" rows="2">${esc(r.note||'')}</textarea></div>
        <div class="mfoot" style="grid-column:1/-1"><button class="btn ghost" data-act="aredit" data-id="${esc(r.id)}">Annulla</button><button class="btn primary" data-act="arstore" data-id="${esc(r.id)}">Salva</button></div></div>`:''}</div>`;}).join('');
  h+=PL.on.rt?plHtml(list,all,r=>r.poly?polyDec(r.poly)[0]||null:null,'town',cards,'r',q):cards(list);
  return h;
}
/* ---------- Analisi a riquadri e preset ---------- */
const ANT_T={ftp:'📈 FTP e peso',percorso:'📍 Percorso',riepilogo:'📋 Riepilogo',mappa:'🗺 Mappa',profilo:'📈 Profilo',salite:'⛰ Salite',fondo:'🛣 Fondo e strade',meteo:'🌦 Meteo e vento',segmenti:'🟧 Segmenti',stima:'⏱ Stima del tempo',gara:'🏁 Piano di gara'};
