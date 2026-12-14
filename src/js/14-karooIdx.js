function karooIdx(){
  const key=S.K.ver+'|'+(S.A.map?.size||0);if(S.K.ixKey===key) return S.K.ix;
  const byStrava=new Map(),byKid=new Map(),only=[];
  const items=Object.values(S.K.doc?.items||{});
  const strava=S.A.map?[...S.A.map.values()].map(it=>[Date.parse(it[1]),it[0]]).sort((a,b)=>a[0]-b[0]):[];
  const rest=[];
  for(const k of items){
    const t=Date.parse(k[1]);let best=null,bd=5*60000+1;
    let lo=0,hi=strava.length;while(lo<hi){const m=(lo+hi)>>1;if(strava[m][0]<t-5*60000)lo=m+1;else hi=m;}
    for(let i=lo;i<strava.length&&strava[i][0]<=t+5*60000;i++){const d=Math.abs(strava[i][0]-t);if(d<bd){bd=d;best=strava[i][1];}}
    if(best){byStrava.set(best,k[0]);byKid.set(k[0],best);} else rest.push(k);
  }
  /* partenze più distanti di 5 minuti: stessa uscita se si sovrappongono nel tempo e la distanza è simile (entro il 10%) */
  for(const k of rest){
    const t=Date.parse(k[1]),e=t+(k[4]||0)*1000;let best=null,bo=0;
    for(const [a,id] of strava){if(a>=e)break;if(byStrava.has(id))continue;const x=S.A.map.get(id),o=Math.min(e,a+(x[4]||0)*1000)-Math.max(t,a);
      if(o>bo&&k[3]>0&&Math.abs(x[3]-k[3])<=k[3]*.1){bo=o;best=id;}}
    if(best){byStrava.set(best,k[0]);byKid.set(k[0],best);} else only.push(k);
  }
  S.K.ix={byStrava,byKid,only,items};S.K.ixKey=key;return S.K.ix;
}
isKarooAct=id=>karooIdx().byStrava.has(String(id));
function karooItem(id){const kid=String(id).replace(/^k_/,'');const k=S.K.doc?.items?.[kid];if(!k)return null;return ['k_'+kid,k[1],spName('k_'+kid)||k[2],k[3],k[4],k[5],'📟 '+(rnName('k_'+kid)||k[6]),k[3]&&k[4]?k[3]/k[4]:null,''];}
function karooOverlap(startIso,dur){
  const t=Date.parse(startIso),e=t+(dur||0)*1000;
  for(const k of Object.values(S.K.doc?.items||{})){const a=Date.parse(k[1]),b=a+(k[4]||0)*1000;if(Math.min(e,b)-Math.max(t,a)>0||Math.abs(a-t)<10*60000)return k[0];}
  return null;
}
function karooLine(it){
  const kid=String(it[0]).replace(/^k_/,''),k=S.K.doc?.items?.[kid];
  return `<div class="dl2"><span>📟 ${esc(k?.[7]||'Karoo')}</span><span class="muted">da intervals.icu · non trovata su Strava</span></div>`;
}
/* stream dal Karoo, nello stesso formato degli altri */
async function karooStreams(kid){
  const types='time,distance,latlng,altitude,velocity_smooth,heartrate,cadence,watts,temp,left_right_balance';
  const arr=await iv(`/activity/${kid}/streams.json?types=${types}`);
  const out={};
  for(const st of Array.isArray(arr)?arr:[]){
    const t=st.type;if(!Array.isArray(st.data))continue;
    if(t==='latlng'){out.location=Array.isArray(st.data[0])?st.data:st.data.map((la,i)=>la==null||st.data2?.[i]==null?null:[la,st.data2[i]]);continue;}
    out[t==='heartrate'?'heart_rate':t]=st.data;
  }
  return out;
}

/* ================= FILE GPX / FIT / TCX caricati a mano (solo versione Cloudflare) ================= */
S.U={files:new Map(),ver:0,busy:false};
/* ---------- attività nascoste ed eliminate ---------- */
S.XD={items:{},ver:0,open:false};
/* «Escludi dati» (MTB ed E-bike): settings/actexcl {id:{c:salita, p:potenza (solo e-bike), w:'s' statistiche | 'r' record | 'sr' entrambi}} */
S.XC={items:{},ver:0};
const xcl=(id,what,where)=>{const x=S.XC.items[id];return !!(x&&x[what]&&String(x.w).includes(where));};
const elevS=it=>xcl(it[0],'c','s')?0:it[5];           /* dislivello per le statistiche */
const elevR=it=>xcl(it[0],'c','r')?0:it[5];           /* dislivello per i record */
const xclKind=it=>{const k=it?wcTypeIt(it):'';return k==='mtb'||k==='ebike'?k:'';};
function xclNote(id){const x=S.XC.items[id];if(!x)return '';return `<p class="small srcnote">Escluso da ${x.w==='s'?'statistiche':x.w==='r'?'record':'statistiche e record'}: <b>${[x.c?'salita':'',x.p?'potenza':''].filter(Boolean).join(' e ')}</b></p>`;}
/* ---------- nomi delle attività cambiati a mano (valgono sopra Strava, Watch, Karoo e file) ---------- */
S.RN={items:{},edit:null};
function rnName(id){return S.RN.items[String(id)]?.name||null;}
function rnApply(){const m=S.A.map;if(!m)return;for(const [id,r] of Object.entries(S.RN.items)){const it=m.get(id);if(it&&r.name)it[6]=r.name;}S.A.fkey=null;}
async function rnSave(id,name){
  id=String(id);const items={...S.RN.items},it=actItem(id),strava=!/^[wku]_/.test(id);
  if(name){items[id]={name:name.slice(0,80),orig:items[id]?.orig??(strava&&it?it[6]:null),at:new Date().toISOString()};}
  else{const r=items[id];delete items[id];const x=strava?S.A.map?.get(id):null;if(x&&r?.orig!=null)x[6]=r.orig;}
  await S.db.doc('settings/actname').set({items});S.RN.items=items;rnApply();
  if(!name&&strava&&S.A.map)await saveActs(S.A.map);
}
/* ---------- tipo di bici/sport cambiato a mano (vale sopra Strava, Watch, Karoo e file) ---------- */
S.SP={items:{}};
const SP_OPTS=['Ride','MountainBikeRide','GravelRide','EBikeRide','EMountainBikeRide','VirtualRide'];
function spName(id){return S.SP.items[String(id)]?.sport||null;}
function spApply(){const m=S.A.map;if(!m)return;for(const [id,r] of Object.entries(S.SP.items)){const it=m.get(id);if(it&&r.sport)it[2]=r.sport;}S.A.fkey=null;}
async function spSave(id,sport){
  id=String(id);const items={...S.SP.items},it=actItem(id),strava=!/^[wku]_/.test(id);
  if(sport){items[id]={sport,orig:items[id]?.orig??(strava&&it?it[2]:null),at:new Date().toISOString()};}
  else{const r=items[id];delete items[id];const x=strava?S.A.map?.get(id):null;if(x&&r?.orig!=null)x[2]=r.orig;}
  await S.db.doc('settings/actsport').set({items});S.SP.items=items;spApply();S.D.cache.delete(id);S.P.cache=null;
  if(strava&&S.A.map)await saveActs(S.A.map);
}
/* ---------- riquadri riordinabili in tutte le pagine, ordine delle pagine, pagina iniziale ---------- */
S.LY=(()=>{try{return {pages:{},tabs:[],start:'',...JSON.parse(localStorage.getItem('ck_layout')||'{}')};}catch(e){return {pages:{},tabs:[],start:''};}})();S.LYedit=false;
try{if(!location.hash&&S.LY.start)location.hash=S.LY.start;}catch(e){}
const LY_PAGES={'#attivita':'Attività','#bici':'Bici','#componenti':'Componenti','#costi':'Costi','#archivio':'Archivio','#potenza':'Record','#salute':'Salute','#profilo':'Profilo'};
/* nella pagina Record ogni scheda ha il suo ordine */
const lyPage=()=>{const h=location.hash||'#attivita';if(h==='#potenza'&&S.REC.tab!=='pot')return h+':'+S.REC.tab;return LY_PAGES[h]?h:null;};
function lySave(){try{localStorage.setItem('ck_layout',JSON.stringify(S.LY));}catch(e){}S.db?.doc('settings/layout').set(S.LY).catch(()=>flash('Non sono riuscito a salvare la disposizione.'));}
const LY_FIXED=/\b(homeadd|ctlcard|ctl|bar|tchips|chips|homebar|notice|skel|lybar|lyfoot|bike-head|cper|cfilt|pw-periods)\b/;
function lyKey(el,seen){if(el.dataset.tile)return el.dataset.tile;const a=el.getAttribute('href');if(a)return a;const c=(el.className||el.tagName).split(/\s+/)[0]||'x';const t=(el.querySelector('.hct')?.textContent||'').replace(/[\d.,:%·]+/g,'').trim().slice(0,30);const b=c+'|'+t;seen[b]=(seen[b]||0)+1;return b+'#'+seen[b];}
function lyItems(box,top){
  const out=[],seen={};let pend=[];
  for(const el of [...box.children]){
    if(el.classList.contains('lytool'))continue;
    if(top&&(el.tagName==='H3'||el.tagName==='H2')){pend.push(el);continue;}
    if(top&&LY_FIXED.test(el.className||'')){pend=[];continue;}
    out.push({key:lyKey(el,seen),els:[...pend,el]});pend=[];
  }
  return out;
}
function lyArrange(box,cid,top){
  const pg=lyPage(),P=(S.LY.pages[pg]=S.LY.pages[pg]||{}),C=P[cid]||{order:[],hid:[]};
  const items=lyItems(box,top);if(items.length<2&&!S.LYedit&&!C.hid.length)return;
  const holes=items.map(it=>{const m=document.createComment('ly');box.insertBefore(m,it.els[0]);return m;});
  const pos=k=>{const i=C.order.indexOf(k);return i<0?1e6:i;};
  const sorted=items.map((it,i)=>({...it,i})).sort((a,b)=>(pos(a.key)-pos(b.key))||(a.i-b.i));
  sorted.forEach((it,n)=>{const h=holes[n];it.els.forEach(e=>box.insertBefore(e,h));});
  holes.forEach(h=>h.remove());
  sorted.forEach((it,n)=>{const main=it.els[0];const hid=C.hid.includes(it.key);
    it.els.forEach(e=>{e.classList.toggle('lyhid',hid);});
    if(S.LYedit){it.els.forEach(e=>e.classList.add('lyitem'));const t=document.createElement('div');t.className='lytool';
      t.innerHTML=`<button data-ly="mv" data-d="-1" title="Sposta prima" ${n?'':'disabled'}>↑</button><button data-ly="mv" data-d="1" title="Sposta dopo" ${n<sorted.length-1?'':'disabled'}>↓</button><button data-ly="hid" title="${hid?'Mostra':'Nascondi'}">${hid?'👁':'🚫'}</button>`;
      t.dataset.cid=cid;t.dataset.key=it.key;t.dataset.all=JSON.stringify(sorted.map(x=>x.key));main.prepend(t);}
  });
}
function lyApply(){
  const pg=lyPage();$main.classList.toggle('lyedit',!!(pg&&S.LYedit));if(!pg)return;
  lyArrange($main,'main',true);
  $main.querySelectorAll('.hgrid,.homegrid').forEach((g,i)=>{if(g.classList.contains('homegrid'))return;const hd=g.previousElementSibling;const id='g:'+((hd&&/^H[23]$/.test(hd.tagName)?hd.textContent:'')||i).toString().replace(/[\d]+/g,'').trim();lyArrange(g,id,false);});
  $main.querySelectorAll('.rcrows').forEach(g=>lyArrange(g,'r:'+g.dataset.k,false));
  if(S.LYedit){const bar=document.createElement('div');bar.className='lybar';
    const T=lyTabList();
    bar.innerHTML=`<b>✎ Personalizzazione</b><span class="small">↑ ↓ sposta · 🚫 nasconde · i riquadri nascosti restano qui, sbiaditi</span><span style="flex:1"></span><button class="btn primary" data-ly="done">✓ Fatto</button>
      <div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span class="small">Ordine delle pagine:</span>${T.map(([h,l],i)=>`<span class="tchip">${i?`<button class="linkbtn" data-ly="tab" data-v="${h}" data-d="-1">◀</button>`:''} ${esc(l)} ${i<T.length-1?`<button class="linkbtn" data-ly="tab" data-v="${h}" data-d="1">▶</button>`:''}</span>`).join('')}
      <label class="small" style="margin-left:8px">Pagina iniziale <select data-ly="start">${T.map(([h,l])=>`<option value="${h}" ${(S.LY.start||'#attivita')===h?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
      <button class="linkbtn" data-ly="reset">Ripristina questa pagina</button></div>`;
    $main.prepend(bar);}
  else if(pg!=='#attivita'){const f=document.createElement('div');f.className='lyfoot';f.innerHTML='<button class="linkbtn" data-ly="edit">✎ Personalizza questa pagina</button>';$main.append(f);}
}
function lyTabList(){const A=[...$tabs.querySelectorAll('a')].map(a=>[a.getAttribute('href'),a.textContent]);return A;}
function lyTabs(){const O=S.LY.tabs||[];if(!O.length)return;const A=[...$tabs.children];A.sort((a,b)=>{const i=O.indexOf(a.getAttribute('href')),j=O.indexOf(b.getAttribute('href'));return (i<0?99:i)-(j<0?99:j);}).forEach(a=>$tabs.append(a));}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-ly]');if(!b||b.tagName==='SELECT')return;e.preventDefault();e.stopPropagation();
  const a=b.dataset.ly,pg=lyPage();
  if(a==='edit'){S.LYedit=true;render();scrollTo({top:0,behavior:'smooth'});return;}
  if(a==='done'){S.LYedit=false;S.homeEdit=false;render();return;}
  if(a==='reset'){if(pg){delete S.LY.pages[pg];lySave();render();}return;}
  if(a==='tab'){const T=lyTabList().map(x=>x[0]),i=T.indexOf(b.dataset.v),j=i+ +b.dataset.d;if(i<0||j<0||j>=T.length)return;[T[i],T[j]]=[T[j],T[i]];S.LY.tabs=T;lySave();render();return;}
  const t=b.closest('.lytool');if(!t||!pg)return;
  const P=(S.LY.pages[pg]=S.LY.pages[pg]||{}),C=(P[t.dataset.cid]=P[t.dataset.cid]||{order:[],hid:[]}),key=t.dataset.key;
  if(a==='mv'){const L=JSON.parse(t.dataset.all),i=L.indexOf(key),j=i+ +b.dataset.d;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];
    /* chi ora non si vede (altro periodo o filtro) tiene il suo posto */
    const O=[...L];C.order.forEach((k,n)=>{if(!O.includes(k)){const p=C.order.slice(0,n).reverse().find(x=>O.includes(x));O.splice(p?O.indexOf(p)+1:0,0,k);}});C.order=O;}
  if(a==='hid'){C.hid=C.hid.includes(key)?C.hid.filter(x=>x!==key):[...C.hid,key];}
  lySave();render();
},true);
document.addEventListener('change',e=>{const b=e.target.closest('select[data-ly="start"]');if(!b)return;S.LY.start=b.value;lySave();flash('Pagina iniziale salvata.');},true);
function actPurge(){const X=S.XD.items;for(const id in X){S.A.map?.delete(id);for(const b in S.rides)S.rides[b]?.delete?.(id);S.H?.works?.delete?.(id);S.P?.map?.delete?.(id);S.D?.cache?.delete?.(id);}}
async function xdSave(items){await S.db.doc('settings/actdel').set({items});S.XD.items=items;S.XD.ver++;S.A.fkey=null;}
async function actDelete(id){
  id=String(id);const it=actItem(id);if(!it){flash('Attività non trovata.');return;}
  if(id.startsWith('u_')){const f=S.U.files.get(id);if(!confirm('Eliminare definitivamente quest’uscita caricata da file?'))return;
    try{await S.db.doc('ufile/'+id).delete();await fetch('/api/blob?k='+encodeURIComponent('u:'+id),{method:'DELETE',credentials:'same-origin'});S.U.files.delete(id);S.D.cache.delete(id);S.A.fkey=null;location.hash='#attivita';render();flash('Uscita eliminata.');}catch(x){flash('Non sono riuscito a eliminare.');}return;}
  const strava=!/^[wk]_/.test(id);
  const msg=strava?'Nascondere quest’uscita da SegheMentali.cc?\n\nSparisce da km e ore di bici e componenti, statistiche, record ed eFTP. Strava non permette di cancellarla da qui: se vuoi toglierla anche da Strava, cancellala sul sito di Strava.\n\nPotrai ripristinarla da «Nascoste ed eliminate».'
    :'Eliminare quest’uscita'+(id.startsWith('w_')?' dell’Apple Watch':' del Karoo')+'?\n\nSparisce da km, ore, statistiche, record ed eFTP e non rientra con la sincronizzazione.\n\nPotrai ripristinarla da «Nascoste ed eliminate».';
  if(!confirm(msg))return;
  const rec={kind:strava?'nascosta':'eliminata',src:strava?'strava':id.startsWith('w_')?'watch':'karoo',at:new Date().toISOString(),date:String(it[1]||'').slice(0,16),name:String(it[6]||''),km:Math.round((it[3]||0)/100)/10};
  try{
    if(strava){rec.act=S.A.map.get(id)?[...S.A.map.get(id)]:null;rec.rides={};for(const b in S.rides){const x=S.rides[b]?.get?.(id);if(x)rec.rides[b]=[...x];}}
    if(id.startsWith('w_')){const w=S.H.works.get(id);if(w)rec.work=w;const cur=(await S.db.doc('health/wdel').get()).data()||{};await S.db.doc('health/wdel').set({...cur,ids:{...(cur.ids||{}),[id]:new Date().toISOString().slice(0,10)}});await S.db.doc('hwork/'+id).delete();}
    await xdSave({...S.XD.items,[id]:rec});actPurge();
    if(strava){if(S.A.map)await saveActs(S.A.map);for(const b of Object.keys(rec.rides))if(S.rides[b])await saveCache(b,S.rides[b]);}
    S.H.ver=(S.H.ver||0)+1;if(S.P)S.P.cache=null;location.hash='#attivita';render();flash(strava?'Uscita nascosta.':'Uscita eliminata.');
  }catch(e){flash('Non sono riuscito: '+(e.message||'errore'));}
}
async function actRestore(id){
  const rec=S.XD.items[id];if(!rec)return;
  try{
    const items={...S.XD.items};delete items[id];await xdSave(items);
    if(rec.act&&S.A.map){S.A.map.set(id,rec.act);await saveActs(S.A.map);}
    for(const [b,x] of Object.entries(rec.rides||{}))if(S.rides[b]){S.rides[b].set(id,x);await saveCache(b,S.rides[b]);}
    if(rec.work){await S.db.doc('hwork/'+id).set(rec.work);S.H.works.set(id,rec.work);const cur=(await S.db.doc('health/wdel').get()).data()||{};if(cur.ids){delete cur.ids[id];await S.db.doc('health/wdel').set(cur);}}
    S.H.ver=(S.H.ver||0)+1;S.A.fkey=null;render();flash('Uscita ripristinata.');
  }catch(e){flash('Non sono riuscito a ripristinare: '+(e.message||'errore'));}
}
async function actForget(id){
  const rec=S.XD.items[id];if(!rec)return;
  if(!confirm('Eliminare per sempre «'+(rec.name||'—')+'» dal cestino?\n\nNon potrai più ripristinarla e non rientra con la sincronizzazione.'+(rec.src==='strava'?'\nSu Strava resta: se vuoi toglierla anche da lì, cancellala sul sito di Strava.':'')))return;
  try{await xdSave({...S.XD.items,[id]:{kind:rec.kind,src:rec.src,gone:true,at:new Date().toISOString()}});render();flash('Eliminata per sempre.');}
  catch(e){flash('Non sono riuscito: '+(e.message||'errore'));}
}
function xdPanel(){
  const L=Object.entries(S.XD.items).filter(([,r])=>!r.gone).sort((a,b)=>a[1].date<b[1].date?1:-1);if(!L.length)return '';
  const SRC={strava:'Strava',watch:'⌚ Apple Watch',karoo:'📟 Karoo'};
  return `<div class="panel" style="margin-top:12px"><button class="linkbtn" data-act="xdopen">🗑 Nascoste ed eliminate (${L.length}) ${S.XD.open?'▴':'▾'}</button>${S.XD.open?`<div class="tscroll"><table class="t" style="margin-top:8px"><tr><th>Data</th><th>Uscita</th><th>Km</th><th>Fonte</th><th>Stato</th><th></th></tr>${L.map(([id,r])=>`<tr><td>${itDate(r.date.slice(0,10))}</td><td style="text-align:left">${esc(r.name||'—')}</td><td>${nf1.format(r.km||0)}</td><td>${SRC[r.src]||r.src}</td><td>${r.kind}</td><td><button class="btn ghost" data-act="xdrest" data-v="${esc(id)}">↺ Ripristina</button> <button class="btn ghost" data-act="xdkill" data-v="${esc(id)}">Elimina per sempre</button></td></tr>`).join('')}</table></div><p class="small">Le uscite Strava qui sono solo nascoste da SegheMentali.cc: su Strava ci sono ancora.</p>`:''}</div>`;
}
const FIT_EPOCH=631065600;
async function readMaybeGz(file){
  let buf=await file.arrayBuffer();const u=new Uint8Array(buf);
  if(u[0]===0x1f&&u[1]===0x8b){const ds=new DecompressionStream('gzip');buf=await new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer();}
  return buf;
}
function parseFIT(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf);
  const hs=u8[0];if(String.fromCharCode(u8[8],u8[9],u8[10],u8[11])!=='.FIT') throw new Error('Non è un file FIT valido');
  const end=Math.min(buf.byteLength,hs+dv.getUint32(4,true));
  const defs={},recs=[],lapm=[];let sport=null,lastTs=0,p=hs;
  const rd=(off,size,bt,le)=>{const b=bt&0x1f;
    switch(b){case 0:case 2:case 10:case 13:return size===1?u8[off]:null;case 1:return size===1?dv.getInt8(off):null;
      case 3:return size===2?dv.getInt16(off,le):null;case 4:case 11:return size===2?dv.getUint16(off,le):null;
      case 5:return size===4?dv.getInt32(off,le):null;case 6:case 12:return size===4?dv.getUint32(off,le):null;
      case 8:return size===4?dv.getFloat32(off,le):null;default:return null;}};
  const INV={0:0xff,1:0x7f,2:0xff,3:0x7fff,4:0xffff,5:0x7fffffff,6:0xffffffff,10:0,11:0,12:0,13:0xff};
  while(p<end){
    const h=u8[p++];
    if(h&0x80){/* timestamp compresso */
      const lt=(h>>5)&3,off=h&0x1f,d=defs[lt];if(!d)throw new Error('FIT non leggibile');
      let ts=(lastTs&~0x1f)+off;if(off<(lastTs&0x1f))ts+=0x20;lastTs=ts;
      const v=readMsg(d);if(d.g===20){v[253]=ts;recs.push(v);}continue;}
    const lt=h&0x0f;
    if(h&0x40){/* definizione */
      const arch=u8[p+1],le=arch===0,g=le?dv.getUint16(p+2,true):dv.getUint16(p+2,false),n=u8[p+4];p+=5;
      const f=[];for(let i=0;i<n;i++){f.push([u8[p],u8[p+1],u8[p+2]]);p+=3;}
      let dev=0;if(h&0x20){const nd=u8[p++];for(let i=0;i<nd;i++){dev+=u8[p+1];p+=3;}}
      defs[lt]={g,le,f,dev};continue;}
    const d=defs[lt];if(!d) throw new Error('FIT non leggibile');
    const v=readMsg(d);
    if(v[253]!=null)lastTs=v[253];
    if(d.g===19)lapm.push(v);else if(d.g===20)recs.push(v);else if((d.g===18||d.g===12)&&v[5]!=null&&sport==null)sport=v[5];
  }
  function readMsg(d){const v={};for(const [num,size,bt] of d.f){const x=rd(p,size,bt,d.le);const inv=INV[bt&0x1f];if(x!=null&&x!==inv)v[num]=x;p+=size;}p+=d.dev;return v;}
  if(!recs.length) throw new Error('Il file non contiene punti registrati');
  const t0=recs.find(r=>r[253]!=null)?.[253];if(t0==null)throw new Error('Il file non ha orari');
  const SC=180/2**31,pts=[];
  for(const r of recs){if(r[253]==null)continue;
    const lrb=r[30]!=null?((r[30]&0x80)?100-(r[30]&0x7f):(r[30]&0x7f)):null;
    pts.push({t:(r[253]+FIT_EPOCH)*1000,la:r[0]!=null?r[0]*SC:null,lo:r[1]!=null?r[1]*SC:null,
      al:r[78]!=null?r[78]/5-500:r[2]!=null?r[2]/5-500:null,hr:r[3]??null,cad:r[4]??null,d:r[5]!=null?r[5]/100:null,
      sp:r[73]!=null?r[73]/1000:r[6]!=null?r[6]/1000:null,w:r[7]??null,tmp:r[13]??null,lrb:lrb>0&&lrb<100?lrb:null});}
  const SP={1:'Run',2:'Ride',5:'Swim',11:'Walk',17:'Hike',4:'Workout'};
  return {pts,sport:SP[sport]||'Ride',lapm:lapm.map(v=>({st:v[2]!=null?(v[2]+FIT_EPOCH)*1000:null,el:(v[7]||0)/1000,dist:v[9]!=null?v[9]/100:null,w:v[19]??null,hr:v[15]??null,mhr:v[16]??null,cad:v[17]??null}))};
}
