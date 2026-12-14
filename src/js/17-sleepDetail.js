  if(k==='sleep_analysis')h+=sbPeriod(lo,hi,pts.length<len,labels,xlab,V==='tutto'?null:pLo,yLo,cut,V==='tutto'?null:'rispetto '+(pw||'ai '+HMLONG[V]+' anni prima')+(inProg?' (allo stesso giorno)':''),V==='settimana'||V==='mese'||(cp&&cpn<=92),color);
  if(k==='sleep_analysis'&&cur){
    const ph=['deep','core','rem','awake'].map(x=>{const v=hRange('sleep_analysis',lo,hi).map(([d])=>hGet(d,'sleep_analysis')?.[x]).filter(v=>v>0);return [x,v.length?v.reduce((a,b)=>a+b,0)/v.length:0];});
    h+=`<div class="hcard"><div class="hct">Fasi del sonno (media)</div>${sleepDetail(Object.fromEntries(ph))}</div>`;
  }
  return fitP?h.slice(0,p0)+`<div class="hmper hmper-${k}">${h.slice(p0)}</div>`:h;
}
function sleepDetail(sl){
  const ph=[['deep','Profondo','#5b4bdb'],['core','Leggero (core)','#8b7cf6'],['rem','REM','#38bdf8'],['awake','Sveglio','#f59e0b']];const tot=ph.reduce((a,[k])=>a+(sl[k]||0),0)||1;
  return `<div class="sbar">${ph.map(([k,l,c])=>sl[k]?`<i style="flex:${sl[k]};background:${c}"></i>`:'').join('')}</div><div class="slegend">${ph.map(([k,l,c])=>sl[k]?`<span><i style="background:${c}"></i>${l} <b>${fmtSleep(sl[k])}</b> · ${Math.round(sl[k]/tot*100)}%</span>`:'').join('')}</div>`;
}

/* ================= ANALISI PERCORSO (solo versione Cloudflare) ================= */
S.AN={bike:(()=>{try{return localStorage.getItem('ck_anbike')||'litening';}catch(e){return 'litening';}})(),busy:null,err:null,route:null,loaded:false,start:null,speed:null,wx:null,wxErr:null,wxBusy:false,osmBusy:false,osmErr:null};
const SURF=[['Asfalto','#4b5563'],['Sterrato compatto','#c08a3e'],['Ghiaia','#a16207'],['Terra / sentiero','#65a30d'],['Pavé / porfido','#9333ea'],['Sconosciuto','#cbd5e1']];
const WAYT=[['Strada principale','#dc2626'],['Strada secondaria','#f59e0b'],['Strada locale','#64748b'],['Ciclabile','#0ea5e9'],['Strada bianca','#a16207'],['Sentiero','#16a34a'],['Sconosciuto','#cbd5e1']];
function surfCat(t){const s=String(t.surface||'').toLowerCase(),h=String(t.highway||'').toLowerCase(),tt=String(t.tracktype||'');
  if(/^(asphalt|paved|concrete|concrete:plates|concrete:lanes|chipseal|metal|wood)$/.test(s))return 0;
  if(/^(compacted|fine_gravel)$/.test(s))return 1;if(/^(gravel|pebblestone|unpaved|rock)$/.test(s))return 2;
  if(/^(dirt|ground|earth|grass|mud|sand|woodchips|grass_paver)$/.test(s))return 3;if(/^(sett|cobblestone|paving_stones|unhewn_cobblestone|bricks)$/.test(s))return 4;
  if(h==='track')return tt==='grade1'?1:tt==='grade2'?2:3;if(/^(path|footway|bridleway|steps)$/.test(h))return 3;if(h)return 0;return 5;}
/* condizione del fondo da OpenStreetMap: 0 liscio, 1 mosso, 2 tecnico, -1 nessun dettaglio. Vince il dato peggiore. */
function condCat(t){const s=String(t.smoothness||'').toLowerCase(),tt=String(t.tracktype||''),m=String(t['mtb:scale']||'').match(/^\d/);
  let c=/^(excellent|good)$/.test(s)?0:/^(intermediate|bad)$/.test(s)?1:/^(very_bad|horrible|very_horrible|impassable)$/.test(s)?2:-1;
  if(tt==='grade1')c=Math.max(c,0);else if(/^grade[23]$/.test(tt))c=Math.max(c,1);else if(/^grade[45]$/.test(tt))c=2;
  if(m&&+m[0]>=2)c=2;return c;}
function wayCat(t){const h=String(t.highway||'').toLowerCase();
  if(/^(motorway|trunk|primary)(_link)?$/.test(h))return 0;if(/^(secondary|tertiary)(_link)?$/.test(h))return 1;if(/^(unclassified|residential|service|living_street|road)$/.test(h))return 2;
  if(h==='cycleway'||t.bicycle==='designated')return 3;if(h==='track')return 4;if(/^(path|footway|bridleway|steps|pedestrian)$/.test(h))return 5;return 6;}
function komootSurf(e){e=String(e||'').toLowerCase();if(/asphalt|paved|sb#paved|concrete/.test(e)&&!/unpaved/.test(e))return 0;if(/compacted|fine/.test(e))return 1;if(/gravel|unpaved|sf#unpaved/.test(e))return 2;if(/ground|nature|dirt|grass|sand|trail|alpin/.test(e))return 3;if(/cobble|sett|paving/.test(e))return 4;return 5;}
function komootWay(e){e=String(e||'').toLowerCase();if(/primary|state|motorway|trunk/.test(e))return 0;if(/secondary|tertiary|street/.test(e))return 1;if(/minor|service|residential/.test(e))return 2;if(/cycle|bike/.test(e))return 3;if(/track|way$|wt#way/.test(e))return 4;if(/path|trail|hiking|footway|alpine/.test(e))return 5;return 6;}
/* ---------- caricamento ---------- */
function anPoints(pts,name,src,extra){
  /* pts: [[lat,lng,alt],...] -> percorso pronto */
  pts=pts.filter(p=>isFinite(p[0])&&isFinite(p[1]));if(pts.length<2) throw new Error('Il percorso ha troppi pochi punti');
  return {name:name||'Percorso',src,pts:pts.map(p=>[+(+p[0]).toFixed(6),+(+p[1]).toFixed(6),p[2]!=null&&isFinite(p[2])?Math.round(p[2]*10)/10:null]),...(extra||{})};
}
async function anFromLink(link){
  link=String(link||'').trim();let m;
  if(m=link.match(/komoot\.[a-z.]+\/(?:[a-z-]+\/)?(?:smart)?tour\/(\w+)/i)){
    const tk=(link.match(/share_token=([\w-]+)/)||[])[1]||'';
    const r=await fetch(`/api/komoot?id=${m[1]}&token=${tk}`,{credentials:'same-origin'});const j=await r.json().catch(()=>null);
    if(!r.ok) throw new Error(j?.message||'Komoot ha risposto '+r.status);
    const c=j?._embedded?.coordinates?.items||[];if(!c.length) throw new Error('Komoot non ha dato le coordinate del tour');
    const segs=(arr,fn)=>(arr||[]).map(x=>[x.from,x.to,fn(x.element||x.type)]);
    return anPoints(c.map(p=>[p.lat,p.lng,p.alt]),j.name,'komoot',{ksurf:segs(j._embedded?.surfaces?.items,komootSurf),kway:segs(j._embedded?.way_types?.items,komootWay)});
  }
  if(m=link.match(/strava\.com\/routes\/(\d+)/i)){
    const r=await fetch('/api/strava?path='+encodeURIComponent(`/routes/${m[1]}/streams`),{credentials:'same-origin'});
    if(!r.ok) throw new Error(r.status===404?'Percorso Strava non trovato o privato':'Strava ha risposto '+r.status);
    const arr=await r.json();const st={};(Array.isArray(arr)?arr:Object.values(arr)).forEach(x=>{st[x.type]=x.data;});
    if(!st.latlng) throw new Error('Strava non ha dato le coordinate del percorso');
    let name='Percorso Strava',segs=null;try{const rr=await fetch('/api/strava?path='+encodeURIComponent(`/routes/${m[1]}`),{credentials:'same-origin'});if(rr.ok){const jj=await rr.json();name=jj.name||name;if(Array.isArray(jj.segments))segs=jj.segments.map(x=>({id:x.id,name:x.name,distance:x.distance,avg_grade:x.average_grade??x.avg_grade,elev_difference:x.elevation_high!=null&&x.elevation_low!=null?x.elevation_high-x.elevation_low:x.elev_difference,climb_category:x.climb_category,start_latlng:x.start_latlng,end_latlng:x.end_latlng}));}}catch(e){}
    return anPoints(st.latlng.map((p,i)=>[p[0],p[1],st.altitude?.[i]]),name,'strava',{routeId:m[1],sgRoute:segs});
  }
  if(/garmin\.com/i.test(link)) throw new Error('Garmin Connect non permette di leggere i percorsi da fuori: esporta il GPX da Garmin e caricalo con “Carica file”.');
  /* qualsiasi altro link: il server cerca un GPX (file diretto o link di download nella pagina) */
  if(!/^https?:\/\//i.test(link)) throw new Error('Incolla un link completo (che inizia con https://).');
  const r=await fetch('/api/gpxfetch?url='+encodeURIComponent(link),{credentials:'same-origin'});const j=await r.json().catch(()=>null);
  if(!r.ok||!j?.gpx) throw new Error(j?.message||'In questa pagina non ho trovato un GPX scaricabile. Scarica il file dal sito e caricalo con “Carica file”.');
  const nm=(j.name||link.replace(/^https?:\/\/(www\.)?/,'').split(/[/?#]/)[0])+(j.name?'':'');
  const f=new File([j.gpx],(j.file||'percorso')+(j.kind==='tcx'?'.tcx':'.gpx'),{type:'application/gpx+xml'});
  const R=await anFromFile(f);if(j.name)R.name=j.name;else if(!R.name||/^percorso/i.test(R.name))R.name=nm;R.src=/ridewithgps\.com/i.test(link)?'rwgps':'link';return R;
}
async function anFromFile(file){
  const name=file.name.toLowerCase().replace(/\.gz$/,'');const buf=await readMaybeGz(file);let r;
  if(name.endsWith('.fit')) r=parseFIT(buf);
  else{const txt=new TextDecoder().decode(buf);
    if(/<rte/i.test(txt)&&!/<trkpt/i.test(txt)){const doc=new DOMParser().parseFromString(txt,'application/xml');
      return anPoints([...doc.getElementsByTagNameNS('*','rtept')].map(p=>[+p.getAttribute('lat'),+p.getAttribute('lon'),Number(p.getElementsByTagNameNS('*','ele')[0]?.textContent)]),doc.getElementsByTagNameNS('*','name')[0]?.textContent||file.name,'file');}
    r=parseXML(txt,name.endsWith('.tcx')?'tcx':'gpx');
    if(!r.pts.length){const doc=new DOMParser().parseFromString(txt,'application/xml');return anPoints([...doc.getElementsByTagNameNS('*','trkpt')].map(p=>[+p.getAttribute('lat'),+p.getAttribute('lon'),Number(p.getElementsByTagNameNS('*','ele')[0]?.textContent)]),r.name||file.name,'file');}
  }
  return anPoints(r.pts.map(p=>[p.la,p.lo,p.al]),r.name||file.name.replace(/\.(gpx|fit|tcx)(\.gz)?$/i,''),'file');
}
/* ---------- costruzione: distanza, tempo stimato, dettaglio come le uscite ---------- */
function anSpeed(){if(S.AN.speed)return S.AN.speed;const l=S.A.map?[...S.A.map.values()].filter(it=>it[2]!=='VirtualRide'&&CYC.has(it[2])&&it[7]>2).sort((a,b)=>a[1]<b[1]?1:-1).slice(0,20):[];
  return l.length?Math.round(l.reduce((a,it)=>a+it[7]*3.6,0)/l.length*10)/10:22;}
/* ---------- stima del tempo: modello fisico (potenza, peso, aria, rotolamento, pendenza, fondo) ---------- */
const ANBIKES=[{k:'litening',n:'Cube Litening (corsa)',kg:8,t:'road'},{k:'nuroad',n:'Cube Nuroad (gravel)',kg:9,t:'gravel'},{k:'oiz_l',n:'Oiz XC · ruote leggere',kg:11,t:'xc'},{k:'oiz_h',n:'Oiz XC · ruote lente',kg:12,t:'xc'},{k:'stumpjumper',n:'Stumpjumper (enduro)',kg:16,t:'enduro'},{k:'wild',n:'Wild (e-MTB Bosch CX)',kg:26,t:'emtb'}];
const ANT={road:{cda:.32,gear:1.9,crr:[.004,.010,.018,.030,.012,.005],cap:[60,30,20,12,30,55]},gravel:{cda:.36,gear:1.9,crr:[.005,.008,.012,.020,.010,.007],cap:[55,40,32,20,30,50]},
  xc:{cda:.40,gear:1.9,crr:[.007,.009,.012,.016,.012,.009],cap:[50,40,35,25,30,45]},enduro:{cda:.45,gear:5.5,crr:[.010,.012,.015,.020,.015,.012],cap:[50,40,35,28,30,45]},emtb:{cda:.48,gear:5.5,crr:[.010,.012,.015,.020,.015,.012],cap:[50,40,35,28,30,45]}};
/* rotolamento fuori asfalto per bici: righe = sterrato compatto, ghiaia, terra/sentiero; colonne = liscio, mosso, tecnico */
const ANOFF={road:[[.012,.018,.028],[.018,.027,.038],[.025,.035,.050]],gravel:[[.0102,.018,.027],[.017,.025,.035],[.021,.030,.042]],
  xc:[[.012,.017,.025],[.016,.022,.030],[.018,.025,.035]],enduro:[[.014,.020,.028],[.018,.025,.033],[.020,.028,.038]],emtb:[[.014,.020,.028],[.018,.025,.033],[.020,.028,.038]]};
/* quarta colonna «Poco mosso» (aggiunta dopo: in fondo, così le scelte già salvate restano uguali), tra liscio e mosso, più vicina al liscio */
Object.values(ANOFF).forEach(t=>t.forEach(r=>r.push(+(r[0]+.4*(r[1]-r[0])).toFixed(4))));
ANOFF.xc[0][3]=.0142;
/* asfalto: moltiplicatore del rotolamento per Liscio, Ruvido, Rovinato */
const ANASF=[1,1.25,1.6],ANASFN=['Liscio','Ruvido','Rovinato'];
const ANCOND=['Liscio','Mosso','Tecnico','Poco mosso'],ANCORD=[0,3,1,2];
const ANINT={easy:['Tranquillo',.60],mid:['Medio',.72],max:['A tutta',null],watt:['Watt fissi',null],target:['⏱ Tempo obiettivo',null]};
const parseHM=v=>{const m=String(v||'').trim().match(/^(\d{1,2})(?:[:.,h ]+(\d{1,2}))?(?:[:.,m ]+(\d{1,2}))?$/);if(!m)return null;const t=(+m[1])*3600+(+(m[2]||0))*60+(+(m[3]||0));return t>0?t:null;};
function hmsInputs(key,val,def){const mm=String(val||'').trim().match(/^(\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2}))?$/);const t=mm?(+mm[1])*3600+(+(mm[2]||0))*60+(+(mm[3]||0)):def;const h=Math.floor(t/3600),m=Math.floor(t%3600/60),sx=t%60;const f=(p,v,l)=>`<input type="text" inputmode="numeric" class="sel hms" data-chg="${key}" data-p="${p}" value="${v}" aria-label="${l}">`;
  return `<span class="hmsbox">${f('h',h,'ore')}<i>h</i>${f('m',m,'minuti')}<i>min</i>${f('s',sx,'secondi')}<i>s</i></span>`;}
function hmsRead(key){const g=p=>+(document.querySelector(`[data-chg="${key}"][data-p="${p}"]`)?.value||0)||0;return `${g('h')}:${g('m')}:${g('s')}`;}
/* curva potenza-durata: dai tuoi migliori sforzi (CP e W′) fino a 30 min, poi calo graduale oltre l'ora */
function pdModel(c){
  const ftp=c.ftp;let cp=ftp*1.03,wp=ftp*60,src='generica';
  if(!S.AN.ftpO&&S.P.map){const e=eFTP(90);if(e?.ok&&e.wp){const k=ftp/e.ftp;cp=e.ftp*k;wp=e.wp*1000*k;src='tua';}}
  const f=T=>{const t=Math.max(60,T),sh=cp+wp/t,lg=ftp*Math.pow(t/3600,-.07);if(t<=1800)return sh;if(t>=3600)return lg;const a=(t-1800)/1800;return sh*(1-a)+lg*a;};
  f.src=src;f.wp=wp;return f;
}
const sustP=(ftp,T,c)=>pdModel(c||{ftp})(T);
function solveForTime(run,T,ftp){let lo=5,hi=Math.max(ftp*4,800),r=null;for(let k=0;k<26;k++){const P=(lo+hi)/2;r=run(P);if(r.T>T)lo=P;else hi=P;}const P=(lo+hi)/2;r=run(P);r.P=P;return r;}
const WEXPS={esposto:['Zona esposta',1],normale:['Normale',.7],riparato:['Riparata (alberi, case)',.45]};const WEXP=()=>WEXPS[S.AN.wxExp||'normale'][1];
/* vento scelto a mano: quanto spinge (−) o frena (+), e forza in km/h come lo senti sulla strada */
const WDIRS={fav:['A favore',-1],favl:['Favore di lato',-.7],conl:['Contro di lato',.7],con:['Contro',1]};
const WSTRS={leg:['Leggero',5],mod:['Moderato',10],for:['Forte',20],mfor:['Molto forte',30]};
const wMan=()=>S.AN.wxSrc==='mano';
const wDir=()=>WDIRS[S.AN.wDir]||WDIRS.fav,wStr=()=>WSTRS[S.AN.wStr]||WSTRS.mod;
/* quota del vento che conto: quello a mano è già al livello della strada */
const WK=()=>wMan()?1:WEXP();
function anWindUI(){const A=S.AN;if(!A.useWx)return '';
  const sel=(c,o,cur)=>`<select class="sel" data-chg="${c}">${Object.entries(o).map(([k,v])=>`<option value="${k}" ${cur===k?'selected':''}>${Array.isArray(v)?v[0]:v}</option>`).join('')}</select>`;
  return `<label class="small">Vento ${sel('anwxsrc',{meteo:'Meteo',mano:'A mano'},wMan()?'mano':'meteo')}</label>`+(wMan()
    ?sel('anwdir',WDIRS,A.wDir||'fav')+sel('anwstr',Object.fromEntries(Object.entries(WSTRS).map(([k,[l,v]])=>[k,`${l} · ${v} km/h`])),A.wStr||'mod')
    :sel('anwxexp',WEXPS,A.wxExp||'normale')+anWxLine());}
/* dati del meteo accanto alla scelta della zona: vento medio sul percorso e quanto ne conta la stima */
function anWxLine(){const R=S.AN.wx?.rows,D=S.D.cache.get('analisi'),run=D?._run;if(!R?.length)return '';
  const m=f=>R.reduce((a,r)=>a+(f(r)||0),0)/R.length,r=Math.PI/180;
  const dir=(Math.atan2(m(x=>x.ws*Math.sin(x.wd*r)),m(x=>x.ws*Math.cos(x.wd*r)))/r+360)%360;
  const da='N NNE NE ENE E ESE SE SSE S SSO SO OSO O ONO NO NNO'.split(' ')[Math.round(dir/22.5)%16];
  let h=0,t=0;if(run?.env)for(let i=1;i<run.dist.length;i++){const d=run.dist[i]-run.dist[i-1];h+=run.env.head[i]*d;t+=d;}
  const k=t?h/t*3.6:null;
  return `<span class="small" style="white-space:nowrap">da ${da} ${nf0.format(m(x=>x.ws))} km/h · raffiche ${nf0.format(Math.max(...R.map(x=>x.wg??x.ws)))} · ${nf0.format(m(x=>x.temp))}°C${k==null?'':` · ${k>0?'contro':'a favore'} ${nf1.format(Math.abs(k))} km/h`}</span>`;}
const ANASS={eco:['Eco',.6],tour:['Tour',1.4],turbo:['Turbo',3.4]};
function anCfg(){
  const A=S.AN,b=ANBIKES.find(x=>x.k===A.bike)||ANBIKES[0],T=ANT[b.t];
  const wr=weightAt()||75,ftp=+A.ftpO||ftpAt(today())||150;
  const tot=+A.kgO||Math.round((wr+b.kg+T.gear)*10)/10;
  return {b,T,wr,ftp,tot,eff:A.mud?.95:.98,int:A.int||'mid',watt:+A.wattO||Math.round(ftp*.65),ass:A.ass||'tour',grp:!!A.grp,noW:!weightAt()&&!A.kgO,noF:!ftpAt(today())&&!A.ftpO,target:parseHM(A.tgt)||7200};
}
function anSim(dist,g,surf,cfg,P,ass,env,pmul,draft){
  const n=dist.length,G=9.81,m=cfg.tot,T=cfg.T,time=[0],vel=[0],pw=new Float32Array(n);let tt=0,work=0,mot=0,ws=0,rho=1.2,vw=0,p4=0;
  const eff=cfg.eff||.98;/* trasmissione: 2% di perdita pulita, 5% col fango */
  const drag=(v,cda)=>{const a=v+vw;return .5*rho*cda*a*Math.abs(a);};
  const solve=(Pw,Fc,cda)=>{/* Pw = (Fc + resistenza aria con vento) * v */let lo=.3,hi=30;for(let k=0;k<40;k++){const v=(lo+hi)/2,f=(Fc+drag(v,cda))*v-Pw;if(f>0)hi=v;else lo=v;}return (lo+hi)/2;};
  const coast=(Fc,cda)=>{if(Fc+drag(.3,cda)>=0)return 1;let lo=.3,hi=40;for(let k=0;k<40;k++){const v=(lo+hi)/2;if(Fc+drag(v,cda)>0)hi=v;else lo=v;}return (lo+hi)/2;};
  for(let i=1;i<n;i++){
    const ds=dist[i]-dist[i-1];if(!(ds>0)){time.push(tt);vel.push(vel[i-1]);continue;}
    if(env){vw=env.head[i]||0;rho=env.rho[i]||1.2;}
    const gr=isNaN(g[i])?0:Math.max(-35,Math.min(35,g[i])),th=Math.atan(gr/100),c=surf&&surf[i]>=0?surf[i]:5;
    const k=surf?.cond?surf.cond[i]:-1,crr=surf&&c>=1&&c<=3?ANOFF[cfg.b.t][c-1][k>=0?k:1]:T.crr[c]*(surf&&c===0&&surf.acond?ANASF[surf.acond[i]]||1:1);
    const Fc=m*G*(Math.sin(th)+crr*Math.cos(th));
    let Pr=pmul?P*pmul[i]:gr>2?P*(1+.25*Math.min(1,(gr-2)/6)):gr<-3?0:P;
    const cda=draft&&gr<3?T.cda*draft:T.cda;
    let v,pm=0;
    if(Pr>0&&pmul&&gr<-2){const vc=coast(Fc,cda),spin=(c0=>c0>=2&&c0<=3?11:15.3)(surf&&surf[i]>=0?surf[i]:0);if(vc>spin)Pr=0;}
    if(Pr<=0){v=coast(Fc,cda);}
    else{v=solve(Pr*eff,Fc,cda);
      if(Pr>0&&v>=.31&&(Fc+drag(v,cda))<0){v=coast(Fc,cda);Pr=0;}
      if(ass){pm=Math.min(ass*Pr,400);const v2=solve(Pr*eff+pm,Fc,cda);if(v2<=25/3.6)v=v2;else if(v<25/3.6){v=25/3.6;pm=Math.max(0,(Fc+drag(v,cda))*v-Pr*eff);}else pm=0;}}
    const capv=(gr<-2?T.cap[c]*(gr<-10&&c>=2?.75:1):70)/3.6;v=Math.max(1,Math.min(v,capv));
    const dt=ds/v;tt+=dt;time.push(tt);vel.push(v);pw[i]=Pr;if(Pr>0){work+=Pr*dt;ws+=dt;}p4+=Pr**4*dt;mot+=pm*dt;
  }
  vel[0]=vel[1]||0;pw[0]=pw[1]||0;
  return {time,vel,pw,T:tt,avgP:tt?work/tt:0,np:tt?Math.pow(p4/tt,.25):0,kJ:work/1000,wh:mot/3600/.8};
}
function anRun(dist,g,surf,env){
  const c=anCfg(),assF=c.b.t==='emtb'?ANASS[c.ass][1]:0;
  const runP=(P,a)=>anSim(dist,g,surf,c,P,a,env,null,c.grp?RTYPE.gruppo[1]:null);let r,P;
  if(c.int==='target'){r=solveForTime(x=>runP(x,assF),c.target,c.ftp);P=r.P;}
  else if(c.int==='watt'){/* i watt scritti sono la media vera: cerco la potenza di base che la dà */let lo=5,hi=Math.max(c.watt*3,600);for(let k=0;k<24;k++){P=(lo+hi)/2;if(runP(P,assF).avgP>c.watt)hi=P;else lo=P;}r=runP(P,assF);}
  else if(c.int==='max'){const pd=pdModel(c);P=c.ftp*.9;for(let k=0;k<5;k++){r=runP(P,assF);P=pd(r.T)*.97;}r=runP(P,assF);}
  else{P=c.ftp*ANINT[c.int][1];r=runP(P,assF);}
  r.P=r.avgP;r.cfg=c;/* mostro sempre la media vera (in salita il modello spinge di più della base) */
  if(c.b.t==='emtb') r.modes=Object.entries(ANASS).map(([k,[l,f]])=>{const x=c.int==='target'?solveForTime(y=>runP(y,f),c.target,c.ftp):runP(P,f);return {k,l,T:x.T,wh:x.wh,v:dist[dist.length-1]/x.T,P:x.avgP};});
  return r;
}
/* FTP stimato dalle uscite (come l'eFTP di intervals.icu): modello della potenza critica sui migliori sforzi da 3 a 30 minuti */
function cpFit(mmp){
  const pts=DUR.map((d,i)=>[d,mmp[i]]).filter(([d,p])=>d>=180&&d<=1800&&p>0);if(pts.length<3)return null;
  const X=pts.map(p=>p[0]),Y=pts.map(p=>p[0]*p[1]),k=X.length,mx=X.reduce((a,b)=>a+b,0)/k,my=Y.reduce((a,b)=>a+b,0)/k;
  let sxy=0,sxx=0;for(let i=0;i<k;i++){sxy+=(X[i]-mx)*(Y[i]-my);sxx+=(X[i]-mx)**2;}
  let cp=sxy/sxx,wp=my-cp*mx;const p20=mmp[DUR.indexOf(1200)];if(!(cp>0)||wp<0){cp=p20?p20*.95:null;wp=null;}
  return cp?{ftp:Math.round(cp),wp:wp>0?Math.round(wp/100)/10:null,p20}:null;
}
function eFTP(days){
  if(!S.P.map||!S.A.map) return null;const from=addDays(today(),-days);const mmp=DUR.map(()=>0);let n=0;
  for(const [id,cv] of S.P.map){if(!cv||xcl(id,'p','s'))continue;const a=S.A.map.get(id);if(!a||a[1].slice(0,10)<from)continue;n++;cv.forEach((v,i)=>{if(v!=null&&v>mmp[i])mmp[i]=v;});}
  const pts=DUR.map((d,i)=>[d,mmp[i]]).filter(([d,p])=>d>=180&&d<=1800&&p>0);
  if(pts.length<3) return {n,days,ok:false};
  const X=pts.map(p=>p[0]),Y=pts.map(p=>p[0]*p[1]),k=X.length,mx=X.reduce((a,b)=>a+b,0)/k,my=Y.reduce((a,b)=>a+b,0)/k;
  let sxy=0,sxx=0;for(let i=0;i<k;i++){sxy+=(X[i]-mx)*(Y[i]-my);sxx+=(X[i]-mx)**2;}
  let cp=sxy/sxx,wp=my-cp*mx;const p20=mmp[DUR.indexOf(1200)];
  if(!(cp>0)||wp<0) cp=p20?p20*.95:null;
  return cp?{ok:true,ftp:Math.round(cp),wp:wp>0?Math.round(wp/100)/10:null,n,days,p20}:{n,days,ok:false};
}
