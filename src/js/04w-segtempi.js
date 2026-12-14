/* ================= TEMPI SUI SEGMENTI STRAVA DELL'ARCHIVIO: dai tuoi dati, come salite e discese.
   Se lo stesso tratto è già tra le salite o le discese uso quei tempi; le altre uscite trovate dal conteggio si leggono
   una volta sola, quando apri il segmento, e il riassunto resta in segruns/<id>. ================= */
const SS={open:null,runs:new Map(),busy:false,tried:new Set(),msg:'',err:null};
/* la salita o discesa salvata che è lo stesso tratto */
function ssTwins(x){
  const out=[],a=x.pts?.[0],b=x.pts?.[x.pts.length-1];
  for(const K of [SL,DS])for(const it of K.map.values()){const p=it.pts?.[0],q=it.pts?.[it.pts.length-1];
    if(String(it.seg||'')===String(x.id)||(a&&p&&Math.abs(x.dist-it.len)<=it.len*.1&&dsM(a,p)<50&&dsM(b,q)<50))out.push({K,it});}
  return out;
}
function ssItem(x){
  const T=ssTwins(x),runs={...(SS.runs.get(x.id)||{})};
  for(const t of T)for(const [a,r] of Object.entries(t.it.runs||{}))runs[a]=t.K.up?r:{...r,sport:r.sport||actItem(a)?.[2]};
  return {id:x.id,name:x.name,len:x.dist,drop:Math.abs(x.elev||0),pts:x.pts,runs,twins:T};
}
function ssLoad(x){
  if(SS.busy||SS.err===x.id||!S.db)return;
  if(!S.A.map){loadActs().then(dsRedraw).catch(()=>{});return;}
  if(!S.K.ver||!S.U.ver||!S.H.ver||!CT.ready||!DS.ready||!SL.ready)return;
  const todo=()=>{const have=ssItem(x).runs;return [...ctIds('s:'+x.id)].filter(a=>!have[a]&&!SS.tried.has(x.id+'|'+a)&&actItem(a));};
  if(SS.runs.has(x.id)&&(!x.pts?.length||!todo().length))return;
  SS.busy=true;setTimeout(async()=>{
    try{
      if(!SS.runs.has(x.id))SS.runs.set(x.id,(await S.db.doc('segruns/'+x.id).get()).data()?.runs||{});
      const L=x.pts?.length>1?todo():[],R=SS.runs.get(x.id);let n=0,nw=0;
      if(L.length)await pmcLoad();
      const save=async()=>{if(nw){await S.db.doc('segruns/'+x.id).set({runs:R});nw=0;}};
      try{for(const a of L){
        if(SS.open!==x.id)break;
        SS.msg=`Calcolo i tuoi tempi: ${++n}/${L.length}`;dsRedraw();
        const it=actItem(a);let D;
        try{D=await ctRead(it);}catch(e){if(isRate(e)||needsOk(e)||e?.code==='no_mcp'||e?.code==='offline')throw e;SS.tried.add(x.id+'|'+a);continue;}
        R[a]={d:it[1].slice(0,10),sport:it[2],p:D?dsFind(D,{pts:x.pts,len:x.dist}).map(p=>dsRun(D,p.i0,p.i1)):[]};
        if(++nw>=20)await save();
      }}finally{await save();}
    }catch(e){SS.err=x.id;flash('Tempi non letti: '+errMsg(e));}
    SS.busy=false;SS.msg='';dsRedraw();
  },0);
}
function ssTable(x){
  const it=ssItem(x),down=it.twins.length?!it.twins.some(t=>t.K.up):x.grade<=-2,K={kind:'s',up:!down,seg:!(x.grade>=2)};
  ssLoad(x);
  const t=dsPassTable(it,null,null,K),none=!dsPasses(it).length;
  return (SS.busy?`<p class="small">${esc(SS.msg||'Leggo i tuoi tempi…')}</p>`:'')+t+(none&&!SS.busy?`<p class="small">${x.pts?.length>1?'Nessun passaggio trovato nelle tue uscite.':'Di questo segmento non ho la traccia GPS: usa “Apri e analizza” una volta.'}</p>`:'');
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-ss]');if(!t)return;const id=t.dataset.ss;
  SS.open=SS.open===id?null:id;SS.err=null;SS.tried.clear();if(SS.open)komRefresh(id);dsRedraw();
});
