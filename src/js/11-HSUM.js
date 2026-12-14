/* ================= SALUTE (Apple Salute via Health Auto Export, solo versione Cloudflare) ================= */
S.H={opts:{},skipped:0,goals:{},docs:{},manual:{weight:{}},meta:null,works:new Map(),proc:null,err:null,info:null,day:null,range:30,ver:0};
const HSUM=new Set(['step_count','walking_running_distance','cycling_distance','swimming_distance','active_energy','basal_energy_burned','apple_exercise_time','apple_stand_time','apple_stand_hour','flights_climbed','time_in_daylight','apple_move_time','distance_downhill_snow_sports','number_of_times_fallen','dietary_energy','dietary_water','mindful_minutes']);
const HLBL={apple_sleeping_wrist_temperature:'Temperatura polso nel sonno',step_count:'Passi',walking_running_distance:'Km a piedi',apple_stand_hour:'Ore in piedi',apple_stand_time:'Minuti in piedi',sleep_analysis:'Sonno',resting_heart_rate:'FC a riposo',heart_rate_variability:'HRV',vo2_max:'VO2 max',weight_body_mass:'Peso',active_energy:'Calorie attive',basal_energy_burned:'Calorie a riposo',apple_exercise_time:'Minuti di esercizio',respiratory_rate:'Frequenza respiratoria',blood_oxygen_saturation:'Ossigeno nel sangue',heart_rate:'Frequenza cardiaca',walking_heart_rate_average:'FC media camminando',flights_climbed:'Piani saliti',time_in_daylight:'Minuti alla luce del sole',cycling_distance:'Km in bici (Salute)',body_fat_percentage:'Massa grassa',body_mass_index:'IMC',lean_body_mass:'Massa magra',walking_speed:'Velocità camminata',apple_sleeping_wrist_temperature:'Temperatura polso nel sonno',environmental_audio_exposure:'Rumore ambientale',headphone_audio_exposure:'Volume cuffie',cardio_recovery:'Recupero cardio',six_minute_walking_test_distance:'Test 6 minuti',walking_step_length:'Lunghezza passo',walking_asymmetry_percentage:'Asimmetria camminata',walking_double_support_percentage:'Doppio appoggio',stair_speed_up:'Velocità scale (su)',stair_speed_down:'Velocità scale (giù)'};
const HUNIT={apple_sleeping_wrist_temperature:'°C',step_count:'',walking_running_distance:'km',cycling_distance:'km',apple_stand_hour:'h',apple_stand_time:'min',resting_heart_rate:'bpm',heart_rate_variability:'ms',vo2_max:'ml/kg/min',weight_body_mass:'kg',active_energy:'kcal',basal_energy_burned:'kcal',apple_exercise_time:'min',respiratory_rate:'resp/min',blood_oxygen_saturation:'%',heart_rate:'bpm',walking_heart_rate_average:'bpm',lean_body_mass:'kg',body_fat_percentage:'%'};
const WATCH_CUTOFF='2026-11-19';
const BIKE_SPORTS=new Set(['Ride','VirtualRide','MountainBikeRide','GravelRide','EBikeRide','EMountainBikeRide']);
const GOALDEF={step_count:10000,sleep_analysis:7,apple_stand_hour:12,apple_exercise_time:30,walking_running_distance:8,active_energy:500};
const GOALLBL={step_count:['Passi',''],sleep_analysis:['Sonno','ore'],apple_stand_hour:['Ore in piedi','ore'],apple_exercise_time:['Minuti di esercizio','min'],walking_running_distance:['Km a piedi','km'],active_energy:['Calorie attive','kcal']};
const goal=k=>Number(S.H.goals?.[k])||GOALDEF[k]||null;
const hDay=d=>String(d||'').slice(0,10);
const hLocal=d=>{const m=String(d||'').match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(:\d{2})?)/);return m?m[1]+'T'+(m[2].length===5?m[2]+':00':m[2]):null;};
const hTs=d=>{const m=String(d||'').match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)?\s*([+-]\d{2}):?(\d{2})$/);if(m)return Date.parse(`${m[1]}T${m[2]}${m[3]}:${m[4]}`);const t=Date.parse(d);return isFinite(t)?t:null;};
function hConv(name,units,v){
  if(v==null||!isFinite(v)) return null;const u=String(units||'').toLowerCase();
  if(name==='apple_sleeping_wrist_temperature'&&/f$/.test(u)) return (v-32)*5/9;
  if(/^mi$/.test(u)) return v*1.609344;
  if(/^lb/.test(u)) return v*0.45359237;
  if(/^kj$/.test(u)) return v/4.184;
  if(/^m$/.test(u)&&/distance/.test(name)) return v/1000;
  if(name==='blood_oxygen_saturation'&&v<=1) return v*100;
  if(name==='body_fat_percentage'&&v<=1) return v*100;
  return v;
}
/* ---------- elaborazione dei dati arrivati (grezzi) ---------- */
async function hFetch(url,opt){const r=await fetch(url,{credentials:'same-origin',...opt});if(!r.ok)throw {code:'http_'+r.status,message:'Errore '+r.status};return r;}
async function processHealth(){
  if(!window.__ck||!S.db||S.H.proc) return;
  S.H.proc={n:0,tot:0};S.H.err=null;S.H.skipped=0;S.H.foreign=0;S.H.bad=0;render();
  const failed=new Set();
  try{
    for(let round=0;round<200;round++){
      const j=await (await hFetch('/api/rawin?limit=300')).json();S.H.info=j;
      const items=(j.items||[]).filter(it=>!failed.has(it.id));
      if(!S.H.proc.tot) S.H.proc.tot=j.total||items.length;
      if(!items.length) break;
      /* a gruppi: scarico in parallelo, unisco tutto e salvo una volta sola */
      for(let g=0;g<items.length;g+=60){
        const grp=items.slice(g,g+60),datas=[],done=[];
        for(let i=0;i<grp.length;i+=8){
          await Promise.all(grp.slice(i,i+8).map(async it=>{
            try{let txt='';for(let q=0;q<it.n;q++) txt+=await (await hFetch(`/api/rawin/part?id=${encodeURIComponent(it.id)}&part=${q}`)).text();
              let data=null;try{data=JSON.parse(txt);}catch(e){S.H.bad++;}
              if(data) datas.push([it.id,data]);done.push(it.id);
            }catch(e){failed.add(it.id);}
          }));
        }
        datas.sort((x,y)=>x[0]<y[0]?-1:1);
        const metrics=[],works=[];for(const [,d] of datas){const dd=d.data||d;if(Array.isArray(dd.metrics))metrics.push(...dd.metrics);if(Array.isArray(dd.workouts))works.push(...dd.workouts);}
        if(metrics.length||works.length) await applyHealth({data:{metrics,workouts:works}});
        for(let i=0;i<done.length;i+=80) await hFetch('/api/rawin?ids='+done.slice(i,i+80).map(encodeURIComponent).join(','),{method:'DELETE'});
        S.H.proc.n+=grp.length;render();
      }
    }
    S.H.info=await (await hFetch('/api/rawin')).json();
    if(failed.size) S.H.err={code:failed.size+' invii non letti, riprova'};
  }catch(e){S.H.err=e;}
  S.H.proc=null;render();
}
async function applyHealth(raw){
  const d=raw.data||raw;const metrics=d.metrics||[],works=d.workouts||[];
  const upd={},units={},intra={};
  for(const m of metrics){
    const name=m.name;if(!name||!Array.isArray(m.data)) continue;
    if(name==='sleep_analysis'){
      const by={};
      for(const x of m.data){
        if(x.value&&(x.startDate||x.start)){/* segmenti non raggruppati */
          const en=x.endDate||x.end,day=hDay(en),h=((hTs(en)||0)-(hTs(x.startDate||x.start)||0))/3600000;if(!(h>0))continue;
          const o=by[day]=by[day]||{core:0,deep:0,rem:0,awake:0,inBed:0,asleep:0};const v=String(x.value).toLowerCase();
          if(/deep|profond/.test(v))o.deep+=h;else if(/rem/.test(v))o.rem+=h;else if(/core|leggero|light/.test(v))o.core+=h;else if(/awake|svegl/.test(v))o.awake+=h;else if(/in ?bed|a letto/.test(v))o.inBed+=h;else o.asleep+=h;
          const st=hLocal(x.startDate||x.start),enl=hLocal(en);if(!o.sleepStart||st<o.sleepStart)o.sleepStart=st;if(!o.sleepEnd||enl>o.sleepEnd)o.sleepEnd=enl;continue;}
        const day=hDay(x.date||x.sleepEnd);if(!day)continue;
        by[day]={total:Number(x.totalSleep??x.asleep)||((Number(x.core)||0)+(Number(x.deep)||0)+(Number(x.rem)||0))||null,core:+x.core||0,deep:+x.deep||0,rem:+x.rem||0,awake:+x.awake||0,inBed:+x.inBed||0,
          sleepStart:hLocal(x.sleepStart||x.inBedStart),sleepEnd:hLocal(x.sleepEnd||x.inBedEnd)};
      }
      for(const [day,o] of Object.entries(by)){if(o.total==null)o.total=(o.asleep||0)+o.core+o.deep+o.rem||null;delete o.asleep;(upd[day]=upd[day]||{}).sleep_analysis=o;}
      continue;
    }
    units[name]=HUNIT[name]??m.units;
    const acc={},res=HDAYRES[name];
    for(const x of m.data){
      const day=hDay(x.date);if(!day)continue;
      if(res){const tm=String(x.date).match(/^\d{4}-\d{2}-\d{2}[ T](\d{2}):(\d{2})/);const iv=name==='heart_rate'?+(x.Avg??x.avg??x.qty):hConv(name,m.units,Number(x.qty));
        if(tm&&isFinite(iv)&&iv!=null){const b=Math.floor((+tm[1]*60+ +tm[2])/res)*res,o=((intra[day]=intra[day]||{})[name]=intra[day][name]||{});const q=o[b]=o[b]||{s:0,c:0};q.s+=iv;q.c++;}}
      if(name==='heart_rate'){const a=acc[day]=acc[day]||{min:Infinity,max:-Infinity,s:0,c:0};const mn=+(x.Min??x.min),mx=+(x.Max??x.max),av=+(x.Avg??x.avg??x.qty);if(isFinite(mn))a.min=Math.min(a.min,mn);if(isFinite(mx))a.max=Math.max(a.max,mx);if(isFinite(av)){a.s+=av;a.c++;}continue;}
      const v=hConv(name,m.units,Number(x.qty));if(v==null)continue;
      const a=acc[day]=acc[day]||{s:0,c:0};a.s+=v;a.c++;
    }
    for(const [day,a] of Object.entries(acc)){
      let v;if(name==='heart_rate')v={min:isFinite(a.min)?a.min:null,avg:a.c?a.s/a.c:null,max:isFinite(a.max)?a.max:null};else v=HSUM.has(name)?a.s:a.s/a.c;
      (upd[day]=upd[day]||{})[name]=typeof v==='number'?Math.round(v*100)/100:v;
    }
  }
  /* scrittura per anno: ogni giorno arrivato sostituisce il valore di quel giorno */
  const years={};for(const day of Object.keys(upd))(years[day.slice(0,4)]=years[day.slice(0,4)]||[]).push(day);
  for(const [y,days] of Object.entries(years)){
    const key='health/y_'+y,cur=(await S.db.doc(key).get()).data()?.items||{};
    /* battito: ogni invio porta solo una parte del giorno, quindi minimo e massimo non si sostituiscono ma si uniscono
       (la media giusta la ricalcola hHrFix dal dettaglio minuto per minuto, che tiene anche la notte) */
    for(const day of days){const o=cur[day]?.heart_rate,n=upd[day].heart_rate;cur[day]={...(cur[day]||{}),...upd[day]};
      if(o&&n)cur[day].heart_rate={min:hMin(o.min,n.min),avg:n.avg,max:hMax(o.max,n.max)};}
    await S.db.doc(key).set({year:y,items:cur});
  }
  if(Object.keys(units).length||Object.keys(upd).length){
    const mm=(await S.db.doc('health/meta').get()).data()||{};
    await S.db.doc('health/meta').set({...mm,units:{...(mm.units||{}),...units},last:new Date().toISOString()});
  }
  await hIntraSave(intra);
  for(const w of works) await saveWatchWorkout(w);
}
/* dettaglio durante il giorno: salvato a parte (un blocco per giorno), letto solo quando serve */
const HDAYRES={heart_rate:1,heart_rate_variability:1,blood_oxygen_saturation:1,respiratory_rate:1,walking_heart_rate_average:1,step_count:5,active_energy:5,walking_running_distance:5,cycling_distance:5,apple_exercise_time:5,flights_climbed:5,apple_stand_time:5,basal_energy_burned:15,time_in_daylight:5};
const hMin=(a,b)=>a==null?b:b==null?a:Math.min(a,b),hMax=(a,b)=>a==null?b:b==null?a:Math.max(a,b);
/* battito del giorno (min, media, max) ricalcolato da tutti i minuti salvati per quel giorno (notte compresa) */
async function hHrFix(fix){
  const ys={};for(const [day,mins] of Object.entries(fix)){const v=Object.values(mins).filter(x=>x>0);if(v.length)(ys[day.slice(0,4)]=ys[day.slice(0,4)]||{})[day]=v;}
  for(const [y,days] of Object.entries(ys)){
    const key='health/y_'+y,cur=(await S.db.doc(key).get()).data()?.items||{};
    for(const [day,v] of Object.entries(days)){const h=cur[day]?.heart_rate||{},r=x=>Math.round(x*100)/100;
      cur[day]={...(cur[day]||{}),heart_rate:{min:r(hMin(h.min,Math.min(...v))),avg:r(v.reduce((a,b)=>a+b,0)/v.length),max:r(hMax(h.max,Math.max(...v)))}};}
    await S.db.doc(key).set({year:y,items:cur});
  }
}
/* una volta sola: ripara i giorni già salvati leggendo il loro dettaglio minuto per minuto */
async function hHrRepair(){
  try{if(localStorage.getItem('ck_hrfix1'))return;}catch(e){return;}
  try{const r=await fetch('/api/blobkeys?p=hday:',{credentials:'same-origin'});if(!r.ok)return;const days=((await r.json()).keys||[]).map(k=>k.slice(5)).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d));
    const fix={};for(let i=0;i<days.length;i+=6)await Promise.all(days.slice(i,i+6).map(async d=>{try{const q=await fetch('/api/blob?k='+encodeURIComponent('hday:'+d),{credentials:'same-origin'});if(q.ok){const m=(await q.json()).m;if(m?.heart_rate)fix[d]=m.heart_rate;}}catch(e){}}));
    await hHrFix(fix);localStorage.setItem('ck_hrfix1','1');
  }catch(e){}
}
async function hIntraSave(intra){
  const jobs=[];
  for(const [day,ms] of Object.entries(intra)){
    const add={};
    for(const [k,o] of Object.entries(ms)){const ks=Object.keys(o);if(ks.length<2)continue;const v={};for(const b of ks){const q=o[b];v[b]=Math.round((HSUM.has(k)?q.s:q.s/q.c)*100)/100;}add[k]=v;}
    if(Object.keys(add).length) jobs.push([day,add]);
  }
  const one=async([day,add])=>{
    const url='/api/blob?k='+encodeURIComponent('hday:'+day);let cur={};
    try{const r=await fetch(url,{credentials:'same-origin'});if(r.ok)cur=await r.json();}catch(e){}
    const m=cur.m||{};for(const [k,v] of Object.entries(add))m[k]={...(m[k]||{}),...v};
    try{await hFetch(url,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({m})});}catch(e){}
    S.HM.dayc?.delete(day);if(m.heart_rate)fix[day]=m.heart_rate;
  };
  const fix={};
  for(let i=0;i<jobs.length;i+=6) await Promise.all(jobs.slice(i,i+6).map(one));
  await hHrFix(fix);
  if(jobs.length)S.HM.hkeys=null;/* giorni nuovi col dettaglio: rileggi l'elenco */
}
function hIntraGet(day){
  const c=(S.HM.dayc=S.HM.dayc||new Map());if(c.has(day))return c.get(day);
  c.set(day,'loading');
  fetch('/api/blob?k='+encodeURIComponent('hday:'+day),{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(j=>{c.set(day,j?.m||{});render();}).catch(()=>{c.set(day,{});render();});
  return 'loading';
}
/* ---------- allenamenti dal Watch ---------- */
const hav=(a,b,c,d)=>{const R=6371000,r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 2*R*Math.asin(Math.sqrt(x));};
function watchSport(n){n=String(n||'').toLowerCase();
  if(/indoor.*(cycl|bike)|(cicl|bici).*(chiuso|interno|indoor)|spinning/.test(n))return 'VirtualRide';
  if(/cycl|cicl|bike|bici/.test(n))return 'Ride';if(/hik|escurs/.test(n))return 'Hike';if(/run|corsa/.test(n))return 'Run';
  if(/walk|cammin/.test(n))return 'Walk';if(/swim|nuot/.test(n))return 'Swim';if(/strength|forza|pesi/.test(n))return 'WeightTraining';if(/yoga/.test(n))return 'Yoga';return 'Workout';}
const qv=x=>x==null?null:typeof x==='object'?(x.qty!=null?Number(x.qty):null):Number(x);
async function saveWatchWorkout(w){
  const startS=w.start||w.startDate,endS=w.end||w.endDate;const st=hLocal(startS),t0=hTs(startS);if(!st||t0==null) return;
  /* copie scritte in Apple Salute da altre app (Strava, Garmin, Karoo…): si scartano, vale solo quella del Watch */
  const srcN=String(w.source?.name||w.sourceName||'').toLowerCase(),srcI=String(w.source?.identifier||'').toLowerCase();
  if((srcI&&!srcI.startsWith('com.apple'))||/strava|garmin|karoo|hammerhead|wahoo|komoot|zwift|intervals|polar|suunto|coros/.test(srcN)){S.H.foreign=(S.H.foreign||0)+1;return;}
  /* regola: le uscite in bici di prima del 19/11/2026 non si importano (tranne in modalità prova) */
  const old0=st.slice(0,10)<WATCH_CUTOFF,bike0=BIKE_SPORTS.has(watchSport(w.name));
  if(old0&&bike0&&!S.H.opts?.acceptOldBike){S.H.skipped++;return;}
  const id='w_'+st.replace(/\D/g,'').slice(0,14);
  if(S.H.wdel?.[id]) return;
  const dur=Number(w.duration)||(((hTs(endS)||t0)-t0)/1000);
  let dist=qv(w.distance);const du=String(w.distance?.units||'km').toLowerCase();if(dist!=null)dist=du==='mi'?dist*1609.344:du==='m'?dist:dist*1000;
  const elev=qv(w.elevationUp??w.elevation?.ascent);const eObj=w.activeEnergyBurned??(w.activeEnergy&&!Array.isArray(w.activeEnergy)?w.activeEnergy:null);
  let kcal=qv(eObj);if(kcal!=null&&/kj/i.test(String(eObj?.units||'')))kcal=kcal/4.184;
  const elapsed=endS&&hTs(endS)!=null?Math.round((hTs(endS)-t0)/1000):null;
  /* stream */
  const route=(w.route||w.locations||[]).map(p=>({t:(hTs(p.timestamp||p.date)??null),la:+(p.latitude??p.lat),lo:+(p.longitude??p.lon),al:p.altitude!=null?+p.altitude:null,sp:p.speed!=null?+p.speed:null})).filter(p=>p.t!=null&&isFinite(p.la)&&isFinite(p.lo));
  const hrd=(w.heartRateData||w.heartRate?.data||[]).map(x=>({t:hTs(x.date),v:+(x.Avg??x.avg??x.qty)})).filter(x=>x.t!=null&&x.v>0).sort((a,b)=>a.t-b.t);
  /* potenza (es. misuratore collegato al Watch): qualsiasi serie con "power" nel nome */
  const pk=Object.keys(w).find(k=>/power/i.test(k)&&Array.isArray(w[k]?.data??w[k]));
  const pwd=pk?(w[pk].data??w[pk]).map(x=>({t:hTs(x.date||x.startDate||x.timestamp),v:+(x.Avg??x.avg??x.qty??x.value)})).filter(x=>x.t!=null&&isFinite(x.v)&&x.v>=0).sort((a,b)=>a.t-b.t):[];
  const pwAt=t=>{if(!pwd.length)return null;let lo=0,hi=pwd.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(pwd[m].t<=t)lo=m;else hi=m-1;}const a=pwd[lo];return a.t<=t&&t-a.t<15000?Math.round(a.v):null;};
  const cdk=Object.keys(w).find(k=>/^cyclingCadence$/i.test(k)&&Array.isArray(w[k]));
  const cdd=cdk?w[cdk].map(x=>({t:hTs(x.date),v:+(x.qty??x.Avg)})).filter(x=>x.t!=null&&isFinite(x.v)&&x.v>=0).sort((a,b)=>a.t-b.t):[];
  const cdAt=t=>{if(!cdd.length)return null;let lo=0,hi=cdd.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(cdd[m].t<=t)lo=m;else hi=m-1;}const a=cdd[lo];return a.t<=t&&t-a.t<15000?Math.round(a.v):null;};
  const s={time:[],heart_rate:[]};if(pwd.length)s.watts=[];if(cdd.length)s.cadence=[];
  const hrAt=t=>{if(!hrd.length)return null;let lo=0,hi=hrd.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(hrd[m].t<=t)lo=m;else hi=m-1;}const a=hrd[lo];return Math.abs(a.t-t)<180000?Math.round(a.v):null;};
  if(route.length>1){
    route.sort((a,b)=>a.t-b.t);const step=Math.max(1,Math.ceil(route.length/6000));
    s.location=[];s.altitude=[];s.distance=[];s.velocity_smooth=[];let d=0,prev=null;
    for(let i=0;i<route.length;i++){const p=route[i];if(prev)d+=hav(prev.la,prev.lo,p.la,p.lo);prev=p;if(i%step)continue;
      s.time.push(Math.round((p.t-t0)/1000));s.location.push([+p.la.toFixed(6),+p.lo.toFixed(6)]);s.altitude.push(p.al);s.distance.push(Math.round(d*10)/10);s.velocity_smooth.push(p.sp!=null&&p.sp>=0?p.sp:null);s.heart_rate.push(hrAt(p.t));if(s.watts)s.watts.push(pwAt(p.t));if(s.cadence)s.cadence.push(cdAt(p.t));}
    if(dist==null) dist=d;
  } else {for(const x of hrd){s.time.push(Math.round((x.t-t0)/1000));s.heart_rate.push(Math.round(x.v));if(s.watts)s.watts.push(pwAt(x.t));if(s.cadence)s.cadence.push(cdAt(x.t));}}
  const hrs=hrd.map(x=>x.v);
  const item={id,name:w.name||'Allenamento',sport:watchSport(w.name),start:st,dur:Math.round(dur),dist:dist!=null?Math.round(dist):null,elev:elev!=null?Math.round(elev):null,kcal:kcal!=null?Math.round(kcal):null,
    hrAvg:qv(w.heartRate?.avg??w.avgHeartRate)??(hrs.length?Math.round(hrs.reduce((a,b)=>a+b,0)/hrs.length):null),hrMax:qv(w.heartRate?.max??w.maxHeartRate)??(hrs.length?Math.max(...hrs):null),src:'Apple Watch',s};
  if(elapsed&&elapsed>dur+30) item.elapsed=elapsed;
  item.raw={route:route.length,hr:hrd.length,routeSec:route.length>1?Math.round((route[route.length-1].t-route[0].t)/1000/(route.length-1)*10)/10:null,pw:pwd.length,keys:Object.keys(w).join(','),hrSec:hrd.length>1?Math.round((hrd[hrd.length-1].t-hrd[0].t)/1000/(hrd.length-1)):null};
  if(old0&&bike0) item.test=true;
  const old=(await S.db.doc('hwork/'+id).get()).data();
  if(old&&old.raw?.route>1&&!(route.length>1)) return;
  item.dup=old?.dup??null;item.match=findDup(item)?.[0]??null;
  if(item.match&&!item.dup&&isKarooAct(item.match)) item.dup='strava';
  /* prima del 19/11/2026, attività non in bici doppie: vince Apple */
  else if(item.match&&!item.dup&&old0&&!bike0) item.dup='watch';
  else if(item.match&&!item.dup&&item.test) item.dup='both';
  await S.db.doc('hwork/'+id).set(item);
}
