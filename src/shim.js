/* SegheMentali.cc su Cloudflare: sostituisce window.claude (db, Strava, download) con il Worker */
(function(){
'use strict';
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
async function api(method,url,body){
  const r=await fetch(url,{method,credentials:'same-origin',headers:body!==undefined?{'content-type':'application/json'}:{},body:body!==undefined?JSON.stringify(body):undefined});
  if(r.status===401){location.href='/login';throw {code:'auth',message:'Accesso scaduto'};}
  const j=await r.json().catch(()=>null);
  if(!r.ok) throw {code:(j&&j.code)||'http_'+r.status,message:(j&&j.message)||('HTTP '+r.status)};
  return j;
}

/* ---------- Database (stile Firestore, cache locale + server D1) ---------- */
const cache=new Map();let loaded=null,lastTs=0;const subs=new Set();
function load(){
  if(!loaded) loaded=api('GET','/api/docs').then(j=>{for(const d of j.docs)cache.set(d.path,d.data);lastTs=j.now;}).catch(e=>{loaded=null;throw e;});
  return loaded;
}
let nq=false;
function notify(){if(nq)return;nq=true;setTimeout(()=>{nq=false;subs.forEach(f=>{try{f();}catch(e){}});},0);}
const rid=()=>{const c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';let s='';const a=crypto.getRandomValues(new Uint8Array(20));for(const x of a)s+=c[x%62];return s;};
const okPath=p=>/^[A-Za-z0-9_\-]+(\/[A-Za-z0-9_\-]+)+$/.test(p);
function snapOf(path){const ex=cache.has(path);const v=cache.get(path);return {id:path.split('/').pop(),ref:mkDoc(path),exists:ex,data:()=>ex?clone(v):undefined,metadata:{fromCache:false,hasPendingWrites:false}};}
async function write(path,data){
  if(!okPath(path)) throw {code:'bad_path',message:'Percorso non valido: '+path};
  await load();
  const had=cache.has(path),prev=cache.get(path);
  if(data===null) cache.delete(path); else cache.set(path,clone(data));
  notify();
  try{
    if(data===null) await api('DELETE','/api/doc?p='+encodeURIComponent(path));
    else await api('PUT','/api/doc?p='+encodeURIComponent(path),data);
  }catch(e){if(had)cache.set(path,prev);else cache.delete(path);notify();throw e;}
}
function mkDoc(path){
  return {id:path.split('/').pop(),path,
    get:async()=>{await load();return snapOf(path);},
    set:async(d,opt)=>{await load();const base=opt&&opt.merge&&cache.has(path)?cache.get(path):{};return write(path,{...base,...clone(d)});},
    update:async d=>{await load();if(!cache.has(path))throw {code:'not_found',message:'Documento inesistente'};return write(path,{...cache.get(path),...clone(d)});},
    delete:async()=>write(path,null),
    onSnapshot:(next,err)=>{let last;const f=()=>{const s=snapOf(path);const k=JSON.stringify([s.exists,cache.get(path)]);if(k===last)return;last=k;next(s);};
      subs.add(f);load().then(f,e=>err&&err(e));return ()=>subs.delete(f);},
    collection:c=>mkCol(path+'/'+c)};
}
function mkCol(cp,filters){
  filters=filters||[];
  const depth=cp.split('/').length+1;
  const list=()=>[...cache.keys()].filter(k=>k.startsWith(cp+'/')&&k.split('/').length===depth)
    .filter(k=>filters.every(([f,op,v])=>{const x=cache.get(k)[f];return op==='=='?x===v:op==='!='?x!==v:op==='in'?v.includes(x):op==='array-contains'?Array.isArray(x)&&x.includes(v):op==='>'?x>v:op==='>='?x>=v:op==='<'?x<v:op==='<='?x<=v:true;}))
    .sort();
  const qs=()=>{const docs=list().map(snapOf);return {docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f),metadata:{fromCache:false,hasPendingWrites:false}};};
  const q={path:cp,id:cp.split('/').pop(),
    doc:id=>mkDoc(cp+'/'+(id||rid())),
    add:async d=>{const ref=mkDoc(cp+'/'+rid());await ref.set(d);return ref;},
    where:(f,op,v)=>mkCol(cp,[...filters,[f,op,v]]),
    get:async()=>{await load();return qs();},
    onSnapshot:(next,err)=>{let last;const f=()=>{const l=list();const k=JSON.stringify(l.map(p=>[p,cache.get(p)]));if(k===last)return;last=k;next(qs());};
      subs.add(f);load().then(f,e=>err&&err(e));return ()=>subs.delete(f);}};
  return q;
}
const db={doc:mkDoc,collection:c=>mkCol(c)};
/* modifiche fatte da un altro dispositivo */
async function poll(){
  if(!loaded||document.hidden) return;
  try{const j=await api('GET','/api/docs?since='+(lastTs-3000));let ch=false;
    for(const d of j.docs){const cur=cache.has(d.path)?JSON.stringify(cache.get(d.path)):null;const nw=d.data===null?null:JSON.stringify(d.data);
      if(cur!==nw){ch=true;if(d.data===null)cache.delete(d.path);else cache.set(d.path,d.data);}}
    lastTs=j.now;if(ch)notify();}catch(e){}
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
setInterval(poll,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});

/* ---------- Strava (API ufficiale tramite il Worker) ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function raw(path,extra){
  const r=await fetch('/api/strava?path='+encodeURIComponent(path)+(extra||''),{credentials:'same-origin'});
  if(r.status===401&&r.headers.get('x-ck')==='login'){location.href='/login';throw {code:'auth'};}
  if(r.status===429) throw {code:'rate',message:'Rate limit exceeded'};
  if(r.status===409||r.status===401) {showBanner(true);throw {code:'needs_reauth',message:'Strava non collegato'};}
  if(r.status===404) throw {code:'tool_error',message:'Non trovato'};
  if(r.status===400||r.status===403) throw {code:'tool_error',message:'Richiesta rifiutata da Strava ('+r.status+')'};
  if(!r.ok) throw {code:'upstream_error',message:'Strava ha risposto '+r.status,retryable:true,retryAfterMs:1500};
  return r.json();
}
const LS='ck_idx_v1';
let IX=null,ixSync=null;
function ixLoad(){if(IX)return IX;try{IX=JSON.parse(localStorage.getItem(LS)||'null');}catch(e){IX=null;}
  if(!IX||IX.v!==1) IX={v:1,last:0,syncedAt:0,items:{},descr:{},loc:{},gear:{}};return IX;}
function ixSave(){try{localStorage.setItem(LS,JSON.stringify(IX));}catch(e){}}
const stripZ=s=>String(s||'').replace(/Z$/,'');
/* item: [id,start_local,start_ts,sport,gear,dist,mov,elev,speed,name,lat,lng,city,country,pr_count] */
function toItem(a){const ll=Array.isArray(a.start_latlng)&&a.start_latlng.length===2?a.start_latlng:[null,null];
  return [String(a.id),stripZ(a.start_date_local),Math.round(Date.parse(a.start_date)/1000)||0,a.sport_type||a.type||'',a.gear_id||null,
    Number(a.distance)||0,Number(a.moving_time)||0,Number(a.total_elevation_gain)||0,a.average_speed!=null?Number(a.average_speed):null,String(a.name||''),ll[0],ll[1],a.location_city||'',a.location_country||'',Number(a.pr_count)||0];}
async function syncIndex(force){
  ixLoad();
  if(ixSync) return ixSync;
  if(!force&&Date.now()-IX.syncedAt<180000) return;
  ixSync=(async()=>{
    const after=IX.last?IX.last-30*86400:0;const seen=new Set();let page=1,maxTs=IX.last;
    while(true){
      const l=await raw(`/athlete/activities?per_page=200&page=${page}&after=${after}`);
      if(!Array.isArray(l)||!l.length) break;
      for(const a of l){const it=toItem(a);IX.items[it[0]]=it;seen.add(it[0]);if(it[2]>maxTs)maxTs=it[2];}
      if(l.length<200) break; page++;
    }
    for(const id of Object.keys(IX.items)) if(IX.items[id][2]>after&&!seen.has(id)) delete IX.items[id];
    IX.last=maxTs;IX.syncedAt=Date.now();ixSave();
  })().finally(()=>{ixSync=null;});
  return ixSync;
}
const CYC=new Set(['Ride','VirtualRide','MountainBikeRide','GravelRide','EBikeRide','EMountainBikeRide','Velomobile','Handcycle']);
const DESCR_FROM='2026-11-19T00:00:00';
const detail=new Map();
async function getDetail(id){if(detail.has(id))return detail.get(id);const d=await raw('/activities/'+id+'?include_all_efforts=true');detail.set(id,d);return d;}
let lastGeo=0;
async function geocode(lat,lng){
  const w=lastGeo+1100-Date.now();if(w>0)await sleep(w);lastGeo=Date.now();
  try{const r=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${lat}&lon=${lng}`);
    if(!r.ok)return null;const j=await r.json();const a=j.address||{};
    const city=a.city||a.town||a.village||a.municipality||a.county||'';
    return [city,a.country||''].filter(Boolean).join(', ');}catch(e){return null;}
}
async function locOf(it){
  if(IX.loc[it[0]]!=null) return IX.loc[it[0]];
  if(it[12]){const s=[it[12],it[13]].filter(Boolean).join(', ');IX.loc[it[0]]=s;return s;}
  if(it[10]==null) return '';
  const k=it[10].toFixed(2)+','+it[11].toFixed(2);
  IX.geo=IX.geo||{};
  if(IX.geo[k]==null){const g=await geocode(it[10],it[11]);if(g==null)return '';IX.geo[k]=g;}
  IX.loc[it[0]]=IX.geo[k];return IX.geo[k];
}
function toAct(it){return {id:it[0],name:it[9],sport_type:it[3],start_local:it[1],location_summary:IX.loc[it[0]]||'',description:IX.descr[it[0]],
  pr_count:it[14]||0,summary:{distance:it[5],moving_time:it[6],elevation_gain:it[7],avg_speed:it[8]}};}
const FRAME={1:'Mtb',2:'Cross',3:'Road',4:'TimeTrial',5:'Gravel'};
const tools={
  async get_athlete_profile(){const a=await raw('/athlete');return {weight:a.weight,firstname:a.firstname,lastname:a.lastname,measurement_preference:a.measurement_preference};},
  async get_gear(){
    const a=await raw('/athlete');await syncIndex();
    const ids=new Set((a.bikes||[]).map(b=>b.id));
    for(const it of Object.values(IX.items)) if(it[4]&&/^b/.test(it[4])) ids.add(it[4]);
    const out=[];
    for(const id of ids){
      let g=IX.gear[id];
      if(!g||Date.now()-g.t>86400000){try{const d=await raw('/gear/'+id);g=IX.gear[id]={t:Date.now(),name:d.name,retired:!!d.retired,dist:d.distance,frame:FRAME[d.frame_type]||''};}
        catch(e){if(e.code==='rate'||e.code==='needs_reauth')throw e;const s=(a.bikes||[]).find(b=>b.id===id);if(!s)continue;g={t:0,name:s.name,retired:!!s.retired,dist:s.distance,frame:''};}}
      const s=(a.bikes||[]).find(b=>b.id===id);
      out.push({gear_id:{id:id.replace(/^b/,''),gear_type:'Bike'},name:g.name,retired:s?!!s.retired:g.retired,total_distance:s?s.distance:g.dist,frame_type:g.frame});
    }
    ixSave();return {gear:out};
  },
  async list_activities(inp){
    await syncIndex();
    let l=Object.values(IX.items);
    if(inp.range_start) l=l.filter(it=>it[1]>=inp.range_start);
    if(inp.range_end) l=l.filter(it=>it[1]<=inp.range_end);
    const desc=/Desc$/.test(inp.ordering||'');
    l.sort((x,y)=>x[1]<y[1]?(desc?1:-1):x[1]>y[1]?(desc?-1:1):0);
    const off=+inp.after||0,n=inp.first||50,page=l.slice(off,off+n);
    for(const it of page){
      if(CYC.has(it[3])&&it[3]!=='VirtualRide'&&it[1]>=DESCR_FROM&&IX.descr[it[0]]===undefined){
        try{const d=await getDetail(it[0]);IX.descr[it[0]]=d.description||'';}catch(e){if(e.code==='rate')throw e;}
      }
      if(IX.loc[it[0]]==null&&it[3]!=='VirtualRide') await locOf(it);
    }
    ixSave();
    return {activities:page.map(toAct),has_next_page:off+page.length<l.length,end_cursor:String(off+page.length)};
  },
  async search_activities(inp){
    await syncIndex();
    let l=Object.values(IX.items);
    if(inp.bike_id) {const g='b'+String(inp.bike_id).replace(/^b/,'');l=l.filter(it=>it[4]===g);}
    if(inp.start_date_min) l=l.filter(it=>it[1]>=inp.start_date_min);
    if(inp.start_date_max) l=l.filter(it=>it[1]<=inp.start_date_max);
    if(inp.sport_type) l=l.filter(it=>it[3]===inp.sport_type);
    if(inp.query){const q=String(inp.query).toLowerCase();l=l.filter(it=>it[9].toLowerCase().includes(q));}
    const desc=!!inp.sort_descending;
    l.sort((x,y)=>x[1]<y[1]?(desc?1:-1):x[1]>y[1]?(desc?-1:1):0);
    const off=+inp.offset||0,n=inp.first||50,page=l.slice(off,off+n);
    return {activities:page.map(toAct),has_next_page:off+page.length<l.length,next_offset:off+page.length};
  },
  async get_activity_streams(inp){
    const M={heart_rate:'heartrate',location:'latlng'},R={heartrate:'heart_rate',latlng:'location'};
    const keys=(inp.streams||['time']).map(k=>M[k]||k).join(',');
    const s=await raw(`/activities/${inp.activity_id}/streams?keys=${keys}&key_by_type=true`);
    const out={};
    for(const k of Object.keys(s||{})) out[R[k]||k]=s[k]&&s[k].data;
    if(inp.resolution&&out.time&&out.time.length>inp.resolution){
      const N=inp.resolution,n=out.time.length,idx=[];for(let i=0;i<N;i++)idx.push(Math.round(i*(n-1)/(N-1)));
      for(const k of Object.keys(out)) if(Array.isArray(out[k])&&out[k].length===n) out[k]=idx.map(i=>out[k][i]);
    }
    return out;
  },
  /* rilegge da Strava lap e segmenti di un'uscita e butta le copie vecchie (server e questo dispositivo) */
  async refresh_activity_performance(inp){
    const id=String(inp.activity_id),path='/activities/'+id+'?include_all_efforts=true';
    detail.set(id,await raw(path,'&fresh='+Date.now()));
    try{await (await caches.open('sm-v1')).delete('/api/strava?path='+encodeURIComponent(path));}catch(e){}
    return {ok:true};
  },
  async get_activity_performance(inp){
    const d=await getDetail(String(inp.activity_id));
    return {has_heartrate:!!d.has_heartrate,average_heartrate:d.average_heartrate,max_heartrate:d.max_heartrate,
      average_watts:d.average_watts,weighted_average_watts:d.weighted_average_watts,has_device_watts:!!d.device_watts,kilojoules:d.kilojoules,
      average_cadence:d.average_cadence,calories:d.calories,device_name:d.device_name,start:d.start_date,
      segs:(d.segment_efforts||[]).map(e=>{const g=e.segment||{},pe=g.athlete_pr_effort||g.athlete_segment_stats||{};return {id:g.id,name:e.name||g.name,dist:g.distance||e.distance,grade:g.average_grade,maxg:g.maximum_grade,
        elev:g.elevation_high!=null&&g.elevation_low!=null?g.elevation_high-g.elevation_low:null,cat:g.climb_category||0,el:e.elapsed_time,mv:e.moving_time,start:e.start_date,si:e.start_index,ei:e.end_index,
        w:e.average_watts,wEst:e.device_watts===false,hr:e.average_heartrate,cad:e.average_cadence,pr:e.pr_rank||null,kom:e.kom_rank||null,prT:pe.pr_elapsed_time||null,prAct:pe.pr_activity_id||null,prD:pe.pr_date||null,cnt:pe.effort_count||null,start_ll:g.start_latlng,end_ll:g.end_latlng};}),
      laps:(d.laps||[]).map(l=>({start_date:l.start_date,elapsed_time:l.elapsed_time,moving_time:l.moving_time,start_index:l.start_index,end_index:l.end_index,distance:l.distance,
        elevation_gain:l.total_elevation_gain,avg_watts:l.average_watts,avg_speed:l.average_speed,max_speed:l.max_speed,avg_hr:l.average_heartrate,max_hr:l.max_heartrate,avg_cadence:l.average_cadence}))};
  },
  async get_athlete_zones(){
    /* zone e FTP: tenute sul dispositivo per 1 giorno (non si chiede a Strava a ogni uscita aperta) */
    try{const c=JSON.parse(localStorage.getItem('ck_zones')||'null');if(c&&Date.now()-c.at<864e5)return c.v;}catch(e){}
    const v=await tools.get_athlete_zones0();try{localStorage.setItem('ck_zones',JSON.stringify({at:Date.now(),v}));}catch(e){}return v;
  },
  async get_athlete_zones0(){
    const [z,a]=await Promise.all([raw('/athlete/zones').catch(e=>{if(e.code==='rate')throw e;return {};}),raw('/athlete')]);
    return {heart_rate_zones:z?.heart_rate?.zones||null,power_zones:z?.power?.zones||null,ftp:a.ftp||null};
  }
};
const mcp={callTool:async(server,tool,input)=>{
  const f=tools[tool];if(!f) throw {code:'not_in_manifest',message:'Strumento non disponibile: '+tool};
  return {payload:await f(input||{})};
}};

/* ---------- Download ---------- */
const downloads={save:async({filename,data,mimeType})=>{
  const b=data instanceof Blob?data:new Blob([data],{type:mimeType||(/\.gpx$/i.test(filename)?'application/gpx+xml':/\.json$/i.test(filename)?'application/json':/\.csv$/i.test(filename)?'text/csv;charset=utf-8':'text/plain;charset=utf-8')});
  const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename||'file';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
  return {status:'saved'};
}};

/* ---------- Banner "Collega Strava" ---------- */
let banner=null;
function showBanner(on){
  if(on&&!banner){banner=document.createElement('div');
    banner.style.cssText='position:sticky;top:0;z-index:999;background:#fc4c02;color:#fff;padding:10px 14px;font:600 14px system-ui;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
    banner.innerHTML='<span>Strava non è collegato a questa app.</span><a href="/auth/start" style="color:#fff;background:rgba(0,0,0,.25);padding:6px 12px;border-radius:8px;text-decoration:none">Collega Strava</a>';
    (document.body?Promise.resolve():new Promise(r=>document.addEventListener('DOMContentLoaded',r))).then(()=>document.body.prepend(banner));}
  if(!on&&banner){banner.remove();banner=null;}
}
api('GET','/api/status').then(s=>showBanner(!s.strava)).catch(()=>{});

window.claude={use:async n=>({db,mcp,downloads}[n]||null)};
window.__ck={syncNow:()=>{ixLoad();IX.syncedAt=0;},startLL:id=>{ixLoad();const it=IX.items[String(id)];return it&&it[10]!=null&&it[11]!=null?[it[10],it[11]]:null;},reindex:()=>{ixLoad();IX.last=0;IX.syncedAt=0;return syncIndex(true);}};
})();
