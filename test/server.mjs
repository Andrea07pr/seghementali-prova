import fs from 'node:fs';
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {fakeHealth} from './fake-health.mjs';
// run 'node build.js' first; after each new build the page reloads the new dist/worker.js by itself (no restart)
const WURL=new URL('../dist/worker.js',import.meta.url);let wT=fs.statSync(WURL).mtimeMs,worker=(await import(WURL.href+'?v='+wT)).default;
async function freshWorker(){try{const t=fs.statSync(WURL).mtimeMs;if(t!==wT){wT=t;worker=(await import(WURL.href+'?v='+t)).default;console.log('New build loaded',new Date().toLocaleTimeString());}}catch(e){console.log('Reload failed:',e.message);}return worker;}
const sq=new DatabaseSync(':memory:');
function stmt(sql,args=[]){return {
  bind:(...a)=>stmt(sql,a),
  first:async()=>sq.prepare(sql).get(...args)??null,
  all:async()=>({results:sq.prepare(sql).all(...args)}),
  run:async()=>{sq.prepare(sql).run(...args);return {success:true};},
  _exec(){sq.prepare(sql).run(...args);} };}
const DB={prepare:s=>stmt(s),batch:async l=>{sq.exec('BEGIN');try{for(const s of l)s._exec();sq.exec('COMMIT');}catch(e){sq.exec('ROLLBACK');throw e;}return [];}};
const env={DB,APP_PASSWORD:'prova123',HEALTH_TOKEN:'tok123',INTERVALS_API_KEY:'k',INTERVALS_ATHLETE_ID:'i1',STRAVA_CLIENT_ID:'1',STRAVA_CLIENT_SECRET:'x',RWGPS_API_KEY:'rk',RWGPS_AUTH_TOKEN:'rt'};
// fake strava
/* stream finti: 1 punto al secondo, verso nord; ogni uscita ha la sua velocità (così i tempi sui segmenti cambiano) */
const fakeN=a=>Math.min(3600,a.moving_time);
const FS=new Map();
function fakeStream(a){if(FS.has(a.id))return FS.get(a.id);const n=fakeN(a),sp=5+0.45*(a.id%9),ph=a.id%17;const t=[],d=[],v=[],w=[],al=[],hr=[];let x=0,h=200;
  for(let i=0;i<n;i++){const vi=sp*(1+0.22*Math.sin(i/40+ph));if(i)x+=vi;t.push(i);d.push(Math.round(x*10)/10);v.push(vi);w.push(Math.round(120+sp*14+80*Math.abs(Math.sin(i/50+ph))));h+=i<n/2?0.3:-0.29;al.push(h);hr.push(125+Math.round(sp*3)+(i%50));}
  const o={n,t,d,v,w,al,hr};FS.set(a.id,o);return o;}
/* 3 segmenti finti: lunghezza fissa, partono a una certa frazione dell'uscita */
const FSEG=[[9001,'Salita del Castello',.05,1500,6.2,1],[9002,'Strappo della chiesa',.3,600,9.5,0],[9003,'Rettilineo del fiume',.55,4000,0.4,0]];
function fakeEff(a,sg){const S=fakeStream(a),[id,name,f0,len,g,c]=sg,i0=Math.floor(S.n*f0);let i1=i0;while(i1<S.n-1&&S.d[i1]-S.d[i0]<len)i1++;if(S.d[i1]-S.d[i0]<len)return null;
  const ll=i=>[44.69+i/1e5,10.08],avg=(arr)=>Math.round(arr.slice(i0,i1+1).reduce((p,q)=>p+q,0)/(i1-i0+1));
  return {id:id*100000+a.id,name,elapsed_time:i1-i0,moving_time:i1-i0,start_date:new Date(Date.parse(a.start_date)+i0*1000).toISOString(),start_date_local:new Date(Date.parse(a.start_date_local)+i0*1000).toISOString().slice(0,19)+'Z',start_index:i0,end_index:i1,distance:len,
    average_watts:a.sport_type==='MountainBikeRide'?null:avg(S.w),device_watts:a.sport_type!=='MountainBikeRide',average_heartrate:avg(S.hr),average_cadence:84,activity:{id:a.id},
    segment:{id,name,distance:len,average_grade:g,maximum_grade:g*2,elevation_high:300,elevation_low:300-len*g/100,climb_category:c,start_latlng:ll(i0),end_latlng:ll(i1)}};}
/* storico dei passaggi (come /segment_efforts di Strava per chi ha l'abbonamento) */
const fakeHist=id=>{const sg=FSEG.find(x=>x[0]==id);if(!sg)return [];return acts.filter((a,i)=>(i%22===0||i>=acts.length-30)&&a.sport_type!=='VirtualRide').map(a=>fakeEff(a,sg)).filter(Boolean);};
function fakeEfforts(a){if(a.sport_type==='VirtualRide')return [];return FSEG.map(sg=>{const e=fakeEff(a,sg);if(!e)return null;const H=fakeHist(sg[0]).filter(x=>x.activity.id!==a.id),all=[...H,e].sort((p,q)=>p.elapsed_time-q.elapsed_time),best=all[0],rk=all.indexOf(e)+1;
  /* il terzo segmento non porta il record: l'app lo chiede a /segments/9003 */
  return {...e,pr_rank:rk<=3?rk:null,segment:{...e.segment,...(sg[0]!==9003?{athlete_pr_effort:{pr_elapsed_time:best.elapsed_time,pr_date:best.start_date,effort_count:all.length,pr_activity_id:best.activity.id}}:{})}};}).filter(Boolean);}
const acts=[];let id=1000;let rnd=1;const R=()=>{rnd=(rnd*9301+49297)%233280;return rnd/233280;};
for(let d=new Date('2024-01-01T08:00:00Z');d<new Date('2026-11-19T12:00:00Z');d.setUTCDate(d.getUTCDate()+1)){
  if(R()>0.6){const virt=d.getUTCMonth()>9||d.getUTCMonth()<2;const dist=virt?8000+R()*15000:25000+R()*70000;
    const loc=d.toISOString().slice(0,10)+'T08:15:00';
    acts.push({id:id++,name:virt?'MyWhoosh':'Uscita',sport_type:virt?'VirtualRide':(R()>.7?'MountainBikeRide':(R()>.9?'Hike':'Ride')),start_date:loc+'Z',start_date_local:loc+'Z',
      gear_id:virt?null:(R()>.5?'b8950572':'b16984292'),distance:dist,moving_time:Math.round(dist/7),total_elevation_gain:Math.round(dist/80),average_speed:7,start_latlng:virt?[]:[44.69,10.08],location_city:null,location_country:'Italy'});}}
acts.at(-1).description='Bella uscita, ho forato il posteriore';acts.at(-1).sport_type='Ride';acts.at(-1).gear_id='b16984292';
globalThis.__calls=[];
const realFetch=globalThis.fetch;
globalThis.fetch=async(u,o)=>{u=String(u);
  if(u.startsWith('https://api.komoot.de/v007/tours/')){const items=[];for(let i=0;i<800;i++)items.push({lat:44.6+i*1e-4,lng:10+0.002*Math.sin(i/50),alt:200+(i>300&&i<600?(i-300)*0.6:i>=600?180:0),t:i*1000});
    return new Response(JSON.stringify({name:'Tour Komoot prova',_embedded:{coordinates:{items},surfaces:{items:[{from:0,to:400,element:'sb#asphalt'},{from:400,to:799,element:'sf#unpaved'}]},way_types:{items:[{from:0,to:300,element:'wt#street'},{from:300,to:799,element:'wt#way'}]}}}),{headers:{'content-type':'application/hal+json'}});}
  if(u.startsWith('https://intervals.icu/api/v1')){const url=new URL(u),p=url.pathname.replace('/api/v1','');__calls.push('IV '+p+url.search);
    const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
    if(o?.headers?.authorization!=='Basic '+btoa('API_KEY:k')) return J({},403);
    if(p==='/athlete/i1/activities'){const rides=acts.filter(a=>a.sport_type==='Ride'&&a.start_date>='2026-10');
      const l=rides.map((a,i)=>({id:'i9'+a.id,start_date_local:a.start_date_local.replace('Z',''),type:'Ride',name:a.name+' K',distance:a.distance,moving_time:a.moving_time,total_elevation_gain:a.total_elevation_gain,source:i%2?'HAMMERHEAD':'UPLOAD',device_name:i%2?'Karoo 3':'Karoo'}));
      l.push({id:'i777',start_date_local:'2026-11-18T18:00:00',type:'Ride',name:'Solo Karoo',distance:20000,moving_time:3600,total_elevation_gain:100,source:'HAMMERHEAD',device_name:'Karoo 3'});
      l.push({id:'i888',start_date_local:'2026-11-18T07:00:00',type:'Run',name:'Garmin run',distance:5000,moving_time:1800,source:'GARMIN_CONNECT',device_name:'Forerunner'});
      return J(l);}
    let m;
    /* calendario: il 19/11 c'è l'allenamento vero "Tallac -4" (test/fixtures/workouts-all.json), abbinato all'uscita i91428 */
    if(/^\/athlete\/\w+\/events$/.test(p)){const fs=await import('node:fs'),f=new URL('./fixtures/workouts-all.json',import.meta.url);if(!fs.existsSync(f))return J([]);
      const d=url.searchParams.get('oldest');const E=JSON.parse(fs.readFileSync(f,'utf8'));const ev=d==='2026-11-19'?E.find(e=>e.name==='Tallac -4'):null;
      return J(ev?[{...ev,start_date_local:d+'T00:00:00',paired_activity_id:'i91428'}]:[]);}
    /* l'uscita i91428 usa gli stream veri di Tallac -4 */
    if(p==='/activity/i91428/streams.json'){const fs=await import('node:fs'),f=new URL('./fixtures/tallac-streams.json',import.meta.url);if(fs.existsSync(f)){const o=JSON.parse(fs.readFileSync(f,'utf8'));
      return J([{type:'time',data:o.time},{type:'watts',data:o.watts},{type:'heartrate',data:o.heartrate},{type:'cadence',data:o.cadence},{type:'distance',data:o.distance},{type:'altitude',data:o.altitude},{type:'latlng',data:o.latlng.map(x=>x?x[0]:null),data2:o.latlng.map(x=>x?x[1]:null)}]);}}
    if(m=p.match(/^\/activity\/(i\d+)\/streams\.json$/)){const n=3000,t=[...Array(n).keys()];return J([{type:'time',data:t},{type:'watts',data:t.map(i=>200+50*Math.sin(i/60))},{type:'heartrate',data:t.map(i=>140)},{type:'latlng',data:t.map(i=>44.7+i*1e-5),data2:t.map(i=>10.1)},{type:'altitude',data:t.map(i=>300+i*0.02)},{type:'left_right_balance',data:t.map(i=>51+Math.sin(i/30))},{type:'distance',data:t.map(i=>i*7)},{type:'velocity_smooth',data:t.map(()=>7)}]);}
    if(m=p.match(/^\/activity\/(i\d+)\/file$/)){/* FIT vero del Karoo con i dati AXS (test/fixtures/karoo-axs.fit), compresso come fa intervals.icu */
      const fs=await import('node:fs'),zlib=await import('node:zlib'),f=new URL('./fixtures/karoo-axs.fit',import.meta.url);if(!fs.existsSync(f))return J({},404);
      return new Response(zlib.gzipSync(fs.readFileSync(f)),{headers:{'content-type':'application/octet-stream'}});}
    if(m=p.match(/^\/activity\/(i\d+)$/)) return J({id:m[1],calories:600,icu_average_watts:200});
    return J({},404);}
  if(u.startsWith('https://ridewithgps.com/api/v1/')){const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
    if(o?.headers?.['x-rwgps-auth-token']!=='rt')return J({},401);
    if(u.includes('/routes.json'))return J({routes:[{id:555,name:'Giro RWGPS lago',distance:42000,elevation_gain:610},{id:556,name:'Salita RWGPS',distance:18000,elevation_gain:900}],meta:{pagination:{next_page_url:null}}});
    const m=u.match(/\/(routes|trips)\/(\d+)\.json/);if(m){const tp=[];for(let i=0;i<600;i++)tp.push({x:10+i*1e-4,y:44.6+0.001*Math.sin(i/40),e:300+i*0.5,d:i*9});return J({[m[1]==='routes'?'route':'trip']:{id:+m[2],name:'Giro RWGPS lago',track_points:tp}});}
    return J({},404);}
  if(u==='https://www.strava.com/api/v3/uploads'&&o?.method==='POST'){globalThis.__up=1;return new Response(JSON.stringify({id:77,status:'Your activity is still being processed.'}),{status:201,headers:{'content-type':'application/json'}});}
  if(u.startsWith('https://www.strava.com/api/v3/uploads/'))return new Response(JSON.stringify({id:77,activity_id:9999,status:'Your activity is ready.'}),{headers:{'content-type':'application/json'}});
  if(!u.startsWith('https://www.strava.com/api/v3')) return realFetch(u,o);
  const url=new URL(u);const p=url.pathname.replace('/api/v3','');__calls.push(p+url.search);
  const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'content-type':'application/json'}});
  if(globalThis.__rate) return J({message:'Rate Limit Exceeded'},429);
  if(/^\/routes\/\d+\/streams$/.test(p)){const n=500;return J([{type:'latlng',data:[...Array(n).keys()].map(i=>[45+i*1e-4,9])},{type:'altitude',data:[...Array(n).keys()].map(i=>100+i*0.3)},{type:'distance',data:[...Array(n).keys()].map(i=>i*11)}]);}
  if(/^\/routes\/\d+$/.test(p)) return J({name:'Mio percorso Strava',segments:[{id:111,name:'Salita del test',distance:2224,average_grade:3.1,elevation_high:169,elevation_low:100,climb_category:1,start_latlng:[45.01,9],end_latlng:[45.03,9]}]});
  if(p==='/segments/explore') return J({message:'Authorization Error',errors:[]},401);
  if(p==='/segments/explore_old') return J({segments:[{id:111,name:'Salita del test',distance:2224,avg_grade:3.1,elev_difference:69,climb_category:1,start_latlng:[45.01,9],end_latlng:[45.03,9]},{id:222,name:'Altrove',distance:1000,avg_grade:1,elev_difference:5,climb_category:0,start_latlng:[46,9],end_latlng:[46.01,9]},{id:333,name:'Al contrario',distance:2224,avg_grade:-3,elev_difference:-60,climb_category:0,start_latlng:[45.03,9],end_latlng:[45.01,9]}]});
  if(p==='/athletes/1/routes') return J(url.searchParams.get('page')==='1'?[{id:3145678901234567000,id_str:'3145678901234567123',name:'Giro del lago',distance:42000,elevation_gain:350,type:1,map:{summary_polyline:'_p~iF~ps|U_ulLnnqC_mqNvxq`@'}},{id:5,id_str:'5',name:'Colli',distance:61000,elevation_gain:900,type:1}]:[]);
  if(p==='/segments/starred') return J(url.searchParams.get('page')==='1'?[{id:777,name:'Muro preferito',distance:800,average_grade:12,elevation_high:300,elevation_low:204,climb_category:2,start_latlng:[44.6,10],end_latlng:[44.607,10]}]:[]);
  if(p==='/segments/777/streams') return J({latlng:{data:[...Array(60).keys()].map(i=>[44.6+i*1.2e-4,10])},altitude:{data:[...Array(60).keys()].map(i=>204+i*1.6)},distance:{data:[...Array(60).keys()].map(i=>i*13.4)}});
  if(p==='/segments/777') return J({id:777,map:{polyline:'_p~iF~ps|U_ulLnnqC_mqNvxq`@'},athlete_segment_stats:{pr_elapsed_time:240,effort_count:2},xoms:{kom:'2:01'}});
  {const ms=p.match(/^\/segments\/(900\d)$/);if(ms){const m=ms;const H=fakeHist(+m[1]).sort((p,q)=>p.elapsed_time-q.elapsed_time),b=H[0];return J({id:+m[1],athlete_segment_stats:{pr_elapsed_time:b?.elapsed_time,pr_date:b?.start_date,effort_count:H.length},athlete_pr_effort:{activity_id:b?.activity.id,elapsed_time:b?.elapsed_time},xoms:{kom:'2:41',qom:'3:22'}});}}
  if(p==='/segment_efforts'){const pg=+url.searchParams.get('page')||1,pp=+url.searchParams.get('per_page')||30,H=fakeHist(+url.searchParams.get('segment_id'));return J(H.slice((pg-1)*pp,pg*pp));}
  if(/^\/segments\/\d+$/.test(p)) return J({id:111,athlete_segment_stats:{pr_elapsed_time:612,pr_date:'2025-06-01',effort_count:4},xoms:{kom:'4:51',qom:'6:02'}});
  if(p==='/athlete/zones') return J({heart_rate:{custom_zones:false,zones:[{min:0,max:127},{min:128,max:159},{min:160,max:174},{min:175,max:190},{min:191,max:-1}]},power:{zones:[]}});
  if(p==='/athlete') return J({id:1,firstname:'Test',weight:72,ftp:211,bikes:[{id:'b8950572',name:'Cube Litening',retired:false,distance:9432181},{id:'b16984292',name:'Cube Nuroad Exc ',retired:false,distance:3049921}]});
  if(p==='/athlete/activities'){const after=+url.searchParams.get('after')||0,pg=+url.searchParams.get('page'),pp=+url.searchParams.get('per_page');
    const l=acts.filter(a=>Date.parse(a.start_date)/1000>after);return J(l.slice((pg-1)*pp,pg*pp).map(({description,...a})=>a));}
  let m;
  if(m=p.match(/^\/gear\/(b\d+)$/)) return J({id:m[1],name:m[1]==='b8950572'?'Cube Litening':'Cube Nuroad Exc ',retired:false,distance:1,frame_type:m[1]==='b8950572'?3:5});
  if(m=p.match(/^\/activities\/(\d+)\/streams$/)){const a=acts.find(x=>x.id==m[1]);if(!a)return J({},404);const F=fakeStream(a),t=F.t;
    const keys=url.searchParams.get('keys').split(',');const o={time:{data:t},distance:{data:F.d}};if(keys.includes('watts')&&a.sport_type!=='MountainBikeRide')o.watts={data:F.w};if(keys.includes('altitude'))o.altitude={data:F.al};if(keys.includes('heartrate'))o.heartrate={data:F.hr};if(keys.includes('cadence'))o.cadence={data:t.map(i=>82+(i%9))};if(keys.includes('latlng'))o.latlng={data:t.map(i=>[44.69+i/1e5,10.08])};if(keys.includes('velocity_smooth'))o.velocity_smooth={data:F.v};return J(o);}
  if(m=p.match(/^\/activities\/(\d+)$/)){const a=acts.find(x=>x.id==m[1]);if(!a)return J({},404);return J({...a,segment_efforts:fakeEfforts(a),description:a.description||null,has_heartrate:true,average_heartrate:140.2,average_watts:180.4,device_watts:true,device_name:'Garmin Edge 840',calories:500,laps:[{elapsed_time:600,moving_time:600,start_index:0,end_index:599,distance:4000,total_elevation_gain:20,average_watts:180,average_speed:6.6,average_heartrate:130,max_heartrate:150,average_cadence:86}]});}
  return J({message:'nope'},404);
};
await worker.fetch(new Request('http://x/login'),env);
await worker.fetch(new Request('http://x/api/health/ingest',{method:'POST',headers:{'x-token':'tok123'},body:JSON.stringify(fakeHealth())}),env);
await DB.prepare("INSERT INTO kv(k,v) VALUES('strava',?)").bind(JSON.stringify({access_token:'a',refresh_token:'r',expires_at:Date.now()/1000+99999,scope:'read,activity:read_all,activity:write'})).run();
http.createServer(async(req,res)=>{
  const chunks=[];for await(const c of req)chunks.push(c);
  const body=chunks.length?Buffer.concat(chunks):undefined;
  if(req.url==='/__t/page'){res.setHeader('content-type','text/html');res.end('<html><head><title>Giro test link</title></head><body><a href="/__t/dl?f=1">Scarica GPX</a> <a href="/login">Accedi</a></body></html>');return;}
  if(req.url==='/__t/nolink'){res.setHeader('content-type','text/html');res.end('<html><body>Effettua il login per scaricare</body></html>');return;}
  if(req.url.startsWith('/__t/dl')){res.setHeader('content-type','application/octet-stream');res.end(fs.readFileSync('files/salite.gpx'));return;}
  /* icona del sito di prova (laboratorio), diversa da quella vera: favicon Safari e icona Home iPhone */
  {const u=req.url.split('?')[0];
    if(u==='/favicon.svg'){res.setHeader('content-type','image/svg+xml');res.setHeader('cache-control','no-cache');res.end(fs.readFileSync(new URL('./lab-icon.svg',import.meta.url)));return;}
    if(u==='/apple-touch-icon.png'||u==='/favicon.ico'||/^\/icon-[\w-]*\.png$/.test(u)){res.setHeader('content-type','image/png');res.setHeader('cache-control','no-cache');res.end(fs.readFileSync(new URL('./lab-icon.png',import.meta.url)));return;}}
  if(req.url==='/__calls'){res.end(JSON.stringify(__calls));return;}
  if(req.url==='/__rate'){globalThis.__rate=!globalThis.__rate;res.end(String(__rate));return;}
  await freshWorker();
  const r=await worker.fetch(new Request('http://'+(req.headers.host||'localhost:8787')+req.url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:body,redirect:'manual'}),env);
  const h={};r.headers.forEach((v,k)=>{h[k]=v;});
  // Secure cookie su http locale: togli Secure
  if(h['set-cookie'])h['set-cookie']=h['set-cookie'].replace('; Secure','');
  res.writeHead(r.status,h);res.end(Buffer.from(await r.arrayBuffer()));
}).listen(8787,()=>console.log('Test server ready: open http://localhost:8787  (password: prova123, fake Strava + Salute data)'));
