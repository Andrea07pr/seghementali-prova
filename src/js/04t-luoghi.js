/* ================= LUOGHI: raggruppa discese (Bike Park), percorsi e segmenti per città; nomi da OpenStreetMap, modificabili (settings/places) ================= */
const PL={geo:{},names:{bp:{},town:{}},ready:false,busy:false,err:false,on:{ds:true,sl:true,rt:true,sg:true}};
const plK=p=>(+p[0]).toFixed(2)+','+(+p[1]).toFixed(2);
async function plSave(){const cur=(await S.db.doc('settings/places').get()).data()||{};
  PL.geo={...(cur.geo||{}),...PL.geo};await S.db.doc('settings/places').set({geo:PL.geo,names:PL.names});}
function plLoad(d){PL.geo={...PL.geo,...(d?.geo||{})};PL.names={bp:d?.names?.bp||{},town:d?.names?.town||{}};PL.ready=true;DS.ver++;S.D.html='';render();}
/* città mancanti: una richiesta al secondo a OpenStreetMap, poi restano salvate */
function plNeed(points){
  if(!PL.ready||PL.busy||PL.err)return;const todo=new Map();for(const p of points)if(p&&PL.geo[plK(p)]==null)todo.set(plK(p),p);
  if(!todo.size)return;PL.busy=true;
  setTimeout(async()=>{let n=0;
    try{for(const [k,p] of todo){const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=it&lat=${p[0]}&lon=${p[1]}`);
        if(!r.ok)throw new Error('geo');const a=(await r.json()).address||{};PL.geo[k]=a.city||a.town||a.village||a.municipality||a.county||'';
        if(++n%10===0){await plSave();plRedraw();}
        await new Promise(z=>setTimeout(z,1100));}
    }catch(e){PL.err=true;}
    if(n)await plSave().catch(()=>{});PL.busy=false;plRedraw();},0);
}
/* non ridisegno mentre scrivi in un campo */
function plRedraw(){const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.type!=='search')return;const id=a?.id,pos=a?.selectionStart;S.D.html='';render();
  if(id){const el=document.getElementById(id);if(el){el.focus();try{el.setSelectionRange(pos,pos);}catch(x){}}}}
const plTown=p=>!p?'Senza posizione':PL.geo[plK(p)]==null?'Città da trovare':PL.geo[plK(p)]||'Località sconosciuta';
const plReal=t=>!['Senza posizione','Città da trovare','Località sconosciuta'].includes(t);
const plShown=(scope,t)=>PL.names[scope][t]||t;
/* gruppi: stessa città; due città si uniscono solo se TUTTE quelle del gruppo hanno il centro delle partenze a meno di 5 km
   fra loro (niente catene: Varano–Medesano–Fidenza restano separate). all = tutti gli elementi (i gruppi non cambiano con la ricerca) */
/* scelte del proprietario: queste città stanno sempre insieme; quelle in PL_ALONE hanno ognuna il suo gruppo */
const PL_TOGETHER=[["Varano de' Melegari",'Pellegrino Parmense','Fornovo di Taro']];
const PL_ALONE=['Salsomaggiore Terme','Noceto','Collecchio'];
function plGroups(all,pt,scope){
  const N=all.map(x=>{const p=pt(x);return {x,p,t:plTown(p)};}),up=N.map((_,i)=>i),f=i=>up[i]===i?i:(up[i]=f(up[i])),join=(a,b)=>{up[f(a)]=f(b);};
  /* unità: una per città; chi non ha ancora il nome ma ha la posizione sta da solo */
  const first={};N.forEach((n,i)=>{const key=plReal(n.t)||!n.p?n.t:'#'+i;if(first[key]!=null)join(i,first[key]);else first[key]=i;});
  for(const set of PL_TOGETHER){const I=set.map(t=>first[t]).filter(i=>i!=null);for(const i of I)join(i,I[0]);}
  const fixed=new Set([...PL_TOGETHER.flat(),...PL_ALONE]);
  const C=Object.entries(first).filter(([t])=>!fixed.has(t)).map(([,i])=>{const m=N.filter((n,j)=>n.p&&f(j)===f(i));return m.length?{i:[i],c:[[0,1].map(q=>m.reduce((s,n)=>s+ +n.p[q],0)/m.length)]}:null;}).filter(Boolean);
  const far=(a,b)=>Math.max(...a.c.flatMap(p=>b.c.map(q=>dsM(p,q))));
  for(;;){let best=null,bd=5000;for(let a=0;a<C.length;a++)for(let b=a+1;b<C.length;b++){const d=far(C[a],C[b]);if(d<bd){bd=d;best=[a,b];}}
    if(!best)break;const [a,b]=best;join(C[a].i[0],C[b].i[0]);C[a].i.push(...C[b].i);C[a].c.push(...C[b].c);C.splice(b,1);}
  const G=new Map();N.forEach((n,i)=>{const k=f(i);if(!G.has(k))G.set(k,{ids:new Set(),towns:new Map()});const g=G.get(k);g.ids.add(n.x);g.towns.set(n.t,(g.towns.get(n.t)||0)+1);});
  return [...G.values()].map(g=>{const towns=[...g.towns].sort((a,b)=>b[1]-a[1]).map(e=>e[0]),real=towns.filter(plReal),use=real.length?real:towns.slice(0,1);
    return {ids:g.ids,towns:real,name:[...new Set(use.map(t=>plShown(scope,t)))].join(' · ')};}).sort((a,b)=>(!a.towns.length)-(!b.towns.length)||a.name.localeCompare(b.name,'it'));
}
/* list è già filtrata e ordinata; rows(sottoElenco) restituisce l'HTML */
/* città aperte: solo in memoria; uscendo dalla pagina tornano tutte chiuse (tornando «indietro» restano) */
PL.open=new Set();
window.addEventListener('hashchange',()=>{if(!history.state?.n)PL.open.clear();});
function plHtml(list,all,pt,scope,rows,kind,q){
  plNeed(all.map(pt));
  const note=PL.busy?'<p class="small">Cerco i nomi delle città su OpenStreetMap…</p>':PL.err?'<p class="small">Non riesco a leggere alcune città. <button class="linkbtn" data-act="pl-retry">Riprova</button></p>':'';
  return note+plGroups(all,pt,scope).map(g=>{const L=list.filter(x=>g.ids.has(x));if(!L.length)return '';
    const k=kind+'|'+g.name,op=!!q||PL.open.has(k),tg=`data-act="pl-open" data-v="${esc(k)}" aria-expanded="${op}"`;/* con una ricerca i risultati si vedono subito */
    return `<div class="plhead"><button class="btn ghost plarr" ${tg} aria-label="${op?'Chiudi':'Apri'}">${op?'▾':'▸'}</button><h3 ${tg}>${esc(g.name)}</h3><span class="small">${L.length}</span>${ctTownBtn(kind,g)}${g.towns.length?`<button class="btn ghost" data-act="pl-ren" data-k="${scope}" data-v="${esc(JSON.stringify(g.towns))}" title="Cambia nome" aria-label="Cambia nome">✎</button>`:''}</div>`+(op?rows(L):'');}).join('');
}
const plBtn=(k,label)=>`<button class="btn ${PL.on[k]?'primary':'ghost'}" data-act="pl-tog" data-v="${k}" aria-pressed="${PL.on[k]}">${label}</button>`;
/* nome personale di un segmento (solo nell'app): un nuovo import da Strava non lo cambia */
const sgNm=(id,name)=>{const o=S.SA.map.get(String(id));return o?.own?o.name:name;};
async function sgRename(id,name){if(MS.map.has(id)){await dsMod(c=>{if(c[id])c[id].name=name;},MS);S.D.html='';render();return;}const cur=(await S.db.doc('segarch/all').get()).data()?.items||{};if(!cur[id])return;cur[id]={...cur[id],name,own:true};
  await S.db.doc('segarch/all').set({items:cur});S.SA.map=new Map(Object.entries(cur));
  const R=S.AN.route;if(R?.seg&&String(R.seg.id)===String(id)){R.name=name;R.seg.name=name;anRefresh();}else{S.D.html='';render();}}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-act^="pl-"]');if(!t)return;const a=t.dataset.act,v=t.dataset.v,fail=()=>flash('Non sono riuscito a salvare.');
  if(a==='pl-tog'){PL.on[v]=!PL.on[v];PL.err=false;S.D.html='';render();return;}
  if(a==='pl-open'){if(!PL.open.delete(v))PL.open.add(v);S.D.html='';render();return;}
  if(a==='pl-retry'){PL.err=false;S.D.html='';render();return;}
  if(a==='pl-ren'){const scope=t.dataset.k,towns=JSON.parse(v),cur=[...new Set(towns.map(x=>plShown(scope,x)))].join(' · ');
    const nm=prompt('Nome da mostrare (vuoto = nome della città)',cur);if(nm==null||nm===cur)return;
    for(const x of towns){if(nm.trim()&&nm.trim()!==towns.join(' · '))PL.names[scope][x]=nm.trim();else delete PL.names[scope][x];}
    DS.ver++;plSave().catch(fail);S.D.html='';render();return;}
  if(a==='pl-seg'){const id=String(t.dataset.id),D=S.D.cache.get(actIdFromHash()),g=t.dataset.i!=null?D?.segs?.[+t.dataset.i]:null;
    const old=sgNm(id,saGet(id)?.name||g?.name||''),nm=prompt('Nuovo nome del segmento (solo nell’app, Strava non cambia)',old)?.trim();if(!nm||nm===old)return;
    (async()=>{if(!saGet(id)&&g)await actSegSave(D,g,null);await sgRename(id,nm);})().catch(fail);return;}
});
