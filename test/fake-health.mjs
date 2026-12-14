// Dati Salute finti (formato Health Auto Export), ultimi N giorni fino a oggi
export function fakeHealth(days=120){
  let s=7;const R=()=>{s=(s*9301+49297)%233280;return s/233280;};
  const D=[];const t=new Date();t.setUTCHours(0,0,0,0);
  for(let i=days-1;i>=0;i--){const d=new Date(t-i*864e5);D.push(d.toISOString().slice(0,10));}
  const ts=d=>d+' 00:00:00 +0100';
  const M=(name,units,f)=>({name,units,data:D.map((d,i)=>({date:ts(d),qty:Math.round(f(i)*10)/10}))});
  const M2=(name,units,f)=>({name,units,data:D.map((d,i)=>({date:ts(d),qty:Math.round(f(i)*100)/100}))});
  /* misure ogni 5 minuti durante la notte, ultimi 120 giorni */
  const night=f=>D.flatMap((d,i)=>{const o=[];for(let m=60;m<=360;m+=5)o.push({date:d+' '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+':00 +0100',...f(i)});return o;});
  const hot=i=>i>=days-2?1:0;
  return {data:{metrics:[
    {name:'heart_rate',units:'count/min',data:night(i=>{const a=Math.round(51+Math.sin(i/9)*1.5+R()*4+hot(i)*3);return {Min:a-3,Avg:a,Max:a+5};})},
    {name:'blood_oxygen_saturation',units:'%',data:night(()=>({qty:Math.round((95+R()*3)*10)/10}))},
    {name:'respiratory_rate',units:'count/min',data:night(i=>({qty:Math.round((13.5+R()*1.5+hot(i))*10)/10}))},
    /* giorno (ultimi 14 giorni): battito ogni 5 min dalle 7 a mezzanotte, uscita in bici 17-18:30 un giorno su due; passi ogni 5 min */
    {name:'heart_rate',units:'count/min',data:D.slice(-14).flatMap((d,j)=>{const o=[];for(let m=420;m<1440;m+=5){const ride=j%2===0&&m>=1020&&m<1110,a=Math.round(ride?130+R()*25:m>=600&&m<660?95+R()*15:66+R()*12);o.push({date:d+' '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+':00 +0100',Min:a-4,Avg:a,Max:a+6});}return o;})},
    {name:'step_count',units:'count',data:D.slice(-14).flatMap(d=>{const o=[];for(let m=420;m<1380;m+=5)o.push({date:d+' '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+':00 +0100',qty:R()<.3?Math.round(R()*400):0});return o;})},
    M('step_count','count',()=>4000+R()*9000),
    M('walking_running_distance','km',()=>3+R()*6),
    M('active_energy','kcal',()=>300+R()*500),
    M('basal_energy_burned','kcal',()=>1650+R()*80),
    M('apple_exercise_time','min',()=>10+R()*70),
    M('apple_stand_hour','count',()=>7+Math.floor(R()*7)),
    M('resting_heart_rate','count/min',i=>52+Math.sin(i/9)*3+R()*3),
    M('heart_rate_variability','ms',i=>55+Math.sin(i/11)*10+R()*12),
    M('weight_body_mass','kg',i=>73-i*0.01+R()*0.6),
    M('vo2_max','ml/(kg·min)',i=>48+i*0.01+R()*0.5),
    M('respiratory_rate','count/min',()=>13+R()*3),
    M('blood_oxygen_saturation','%',()=>95+R()*4),
    M2('apple_sleeping_wrist_temperature','degC',i=>35.4+Math.sin(i/8)*0.12+(R()-0.5)*0.3+(i>=days-2?0.75:0)),
    {name:'heart_rate',units:'count/min',data:D.map(d=>({date:ts(d),Min:48+Math.round(R()*6),Avg:68+Math.round(R()*10),Max:140+Math.round(R()*40)}))},
    {name:'sleep_analysis',units:'hr',data:D.map(d=>{const deep=0.8+R()*0.7,rem=1.2+R()*0.8,core=3.5+R()*1.5,awake=0.2+R()*0.5,tot=deep+rem+core;
      return {date:ts(d),totalSleep:tot,deep,rem,core,awake,inBed:tot+awake,sleepStart:d+' 00:'+String(10+Math.floor(R()*40))+':00 +0100',sleepEnd:d+' 0'+(6+Math.floor(R()*2))+':30:00 +0100'};})}
  ],workouts:[]}};
}

// uso diretto: node test/fake-health.mjs [giorni] [url]  -> invia al server locale già acceso
if(import.meta.url===`file://${process.argv[1]}`){
  const days=+process.argv[2]||120,url=process.argv[3]||'http://localhost:8787';
  const r=await fetch(url+'/api/health/ingest',{method:'POST',headers:{'x-token':'tok123','content-type':'application/json'},body:JSON.stringify(fakeHealth(days))});
  console.log(r.status,await r.text());
}
