$modal.addEventListener('click',e=>{
  const t=e.target.closest('[data-mact]'); if(!t) return;
  const a=t.dataset.mact;
  if(a==='close'){ if(S.modal?.kind==='base'&&S.modal.back){openModal({kind:'starter'});} else closeModal(); }
  else if(a==='ovclose'&&e.target===t) closeModal();
  else if(a==='editbase') openModal({kind:'base',back:true});
  else if(a==='rsReset'){const items=Object.fromEntries(S.RS||[]);delete items[S.modal.ride];S.saving=true;renderModal();
    S.db.doc('rideset/all').set({items}).then(()=>closeModal()).catch(()=>{S.saving=false;S.mErr='Non sono riuscito a salvare. Riprova.';renderModal();});}
  else if(a==='resetBike'){const id=S.modal.ride;const items=Object.fromEntries(S.GO||[]);delete items[id];S.saving=true;renderModal();
    S.db.doc('gearover/all').set({items}).then(()=>{closeModal();}).catch(()=>{S.saving=false;S.mErr='Non sono riuscito a salvare. Riprova.';renderModal();});}
  else if(a==='addrow'){const box=$modal.querySelector('#brows');box.insertAdjacentHTML('beforeend',baseRow({type:'altro',name:''}));box.lastElementChild.querySelector('input').focus();}
  else if(a==='rmrow') t.closest('.brow').remove();
  else if(a==='resetbase'){S.modal.rows=defaultBase();renderModal();}
  else if(a==='firstday'){
    const inp=t.closest('form').elements[t.dataset.field];t.disabled=true;t.textContent='Cerco la prima uscita su Strava…';
    firstRide(t.dataset.bike).then(d=>{if(d){inp.value=d;t.textContent='📅 Prima uscita della bici: '+itDate(d)+' (impostata)';}else t.textContent='Nessuna uscita trovata con questa bici';})
      .catch(e=>{t.textContent=errMsg(e).replace(/<[^>]+>/g,'');}).finally(()=>{t.disabled=false;});
  }
});
$modal.addEventListener('change',e=>{
  if(S.modal?.kind==='wheelset'){
    const f=e.target.form;
    if(e.target.dataset.wuse){const row=e.target.closest('.wsl2');row.querySelector('.wnew').hidden=e.target.value!=='new';return;}
    if(e.target.dataset.wstd){const std=e.target.value==='1';
      f.querySelectorAll('.wsl2').forEach(row=>{const sel=row.querySelector('[data-wuse]');row.querySelector('.wrep').hidden=std;
        sel.value=std&&sel.dataset.guess?sel.dataset.guess:'new';row.querySelector('.wnew').hidden=sel.value!=='new';});return;}
  }
  if(e.target.dataset.cid&&S.modal?.kind==='rideSetup'&&e.target.checked){
    const f=e.target.form,box=id=>f.elements['rc_'+id],kit=linkClosure([e.target.dataset.cid]);
    for(const id of kit){
      const c=S.comps.find(x=>x.id===id);const cb=box(id);if(!cb||!c)continue;cb.checked=true;
      if(c.pos) for(const o of S.comps) if(o.id!==id&&o.bikeId===c.bikeId&&o.pos===c.pos&&box(o.id)&&!kit.has(o.id)) box(o.id).checked=false;
    }
    return;
  }
  if(e.target.name==='type'){const w=e.target.form.querySelector('.tyreonly');if(w)w.hidden=e.target.value!=='pneumatico';}
  if(e.target.name==='type'){const f=e.target.form, n=f.elements.name;
    const isDefault=!n.value||Object.values(TYPE_LABEL).includes(n.value);
    if(isDefault) n.value=e.target.value==='altro'?'':TYPE_LABEL[e.target.value];}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.modal&&!S.saving)closeModal();});
document.addEventListener('keydown',e=>{if(e.target?.id!=='actrename')return;if(e.key==='Enter'){e.preventDefault();document.querySelector('[data-act="actrenok"]')?.click();}else if(e.key==='Escape'){document.querySelector('[data-act="actrenx"]')?.click();}});
$modal.addEventListener('submit',async e=>{
  e.preventDefault(); if(S.saving) return;
  const f=e.target, fd=Object.fromEntries(new FormData(f).entries()), m=S.modal;
  if(m.kind==='cust'){if(fd.from&&fd.to)cpApply(m.k,fd.from,fd.to);return;}
  const c=m.id?S.comps.find(x=>x.id===m.id):null;
  const fail=msg=>{S.mErr=msg;renderModal();};
  try{
    if(!S.db) return fail('Salvataggio non disponibile: apri la pagina su claude.ai con il tuo account.');
    let bikeToSync=null;
    if(m.kind==='form'){
      const name=(fd.name||'').trim(); if(!name) return fail('Dai un nome al componente.');
      if(!fd.installedAt) return fail('Serve la data di montaggio.');
      if(c&&c.retiredAt&&fd.retiredAt&&fd.retiredAt<fd.installedAt) return fail('La data di rimozione è prima di quella di montaggio.');
      const data={type:fd.type,name,installedAt:fd.installedAt,baseKm:num(fd.baseKm),baseHours:num(fd.baseHours),baseUp:num(fd.baseUp),baseDown:num(fd.baseDown),thrKm:num(fd.thrKm)||null,thrH:num(fd.thrH)||null,cost:num(fd.cost),brand:(fd.brand||'').trim(),model:(fd.model||'').trim(),width:num(fd.width),category:(fd.category||'').trim(),notes:(fd.notes||'').trim()};
      if(c&&c.retiredAt) data.retiredAt=fd.retiredAt||c.retiredAt;
      data.standard=fd.std!=='0';data.pos=(fd.pos||'').trim();
      data.links=Object.keys(fd).filter(k=>k.startsWith('lk_')).map(k=>k.slice(3));
      S.saving=true;renderModal();
      const bid=c?c.bikeId:S.sel;let myId;
      if(c){myId=c.id;await S.db.doc('components/'+c.id).update(data);}
      else{const ref=S.db.collection('components').doc();myId=ref.id;await ref.set({...data,bikeId:bid,retiredAt:null,order:STD.findIndex(s=>s.type===data.type)<0?50:STD.findIndex(s=>s.type===data.type),createdAt:new Date().toISOString()});}
      await syncLinks(myId,bid,data.links);
      bikeToSync=bid;
    } else if(m.kind==='starter'){
      if(!fd.date) return fail('Serve una data.');
      const list=baseList(),sel=list.map((s,i)=>({...s,i})).filter(s=>fd['b_'+s.i]); if(!sel.length) return fail('Scegli almeno un componente.');
      S.saving=true;renderModal();
      for(const s of sel) await S.db.collection('components').doc().set({bikeId:S.sel,type:s.type,name:s.name,installedAt:fd.date,retiredAt:null,baseKm:null,baseHours:null,thrKm:null,thrH:null,notes:'',order:s.i,createdAt:new Date().toISOString()});
      bikeToSync=S.sel;
    } else if(m.kind==='rideSetup'){
      const it=S.A.map?.get(m.ride),d=it?it[1].slice(0,10):today();
      const list=S.comps.filter(c=>c.bikeId===m.bike&&activeOn(c,d));
      const on=list.filter(c=>!isStd(c)&&fd['rc_'+c.id]).map(c=>c.id);
      const off=list.filter(c=>isStd(c)&&!fd['rc_'+c.id]).map(c=>c.id);
      const items=Object.fromEntries(S.RS||[]);
      if(!on.length&&!off.length) delete items[m.ride]; else items[m.ride]={on,off};
      S.saving=true;renderModal();
      await S.db.doc('rideset/all').set({items});
    } else if(m.kind==='setBike'){
      const v=fd.bike??'',orig=S.G.map?.get(m.ride)||'';
      const items=Object.fromEntries(S.GO||[]);
      if(v===orig) delete items[m.ride]; else items[m.ride]=v;
      S.saving=true;renderModal();
      await S.db.doc('gearover/all').set({items});
      if(v&&!S.rides[v]) loadCache(v).then(render).catch(()=>{});
    } else if(m.kind==='goals'){
      const g={};for(const k of Object.keys(GOALLBL)){const v=num(fd['g_'+k]);if(v==null||v<=0)return fail('Scrivi un numero maggiore di zero per ogni obiettivo.');g[k]=v;}
      S.saving=true;renderModal();await S.db.doc('health/goals').set(g);
    } else if(m.kind==='excl'){
      const items={...S.XC.items},c=!!fd.c,p=!!fd.p;
      if(c||p) items[m.id]={c,p,w:fd.w||'sr'}; else delete items[m.id];
      S.saving=true;renderModal();await S.db.doc('settings/actexcl').set({items});S.XC.items=items;S.XC.ver++;S.P.cache=null;
    } else if(m.kind==='asport'){
      const sp=fd.sp||'',it=actItem(m.id);S.saving=true;renderModal();
      if(!sp||sp!==it?.[2])await spSave(m.id,sp);
    } else if(m.kind==='apm'){
      const k=fd.pm||'',items={...S.PM.items};if(k)items[m.id]=k;else delete items[m.id];
      S.saving=true;renderModal();await S.db.doc('settings/actpm').set({items});S.PM.items=items;
    } else if(m.kind==='akind'){
      const k=fd.k||'',man={...S.AK.man};if(k)man[m.id]=k;else delete man[m.id];
      S.saving=true;renderModal();await S.db.doc('settings/actkind').set({man,auto:S.AK.auto});S.AK.man=man;
    } else if(m.kind==='wkskip'){
      const to=fd.to||'';if(to&&to<S.WS.from)return fail('Scegli un giorno dal '+itDate(S.WS.from)+' in poi.');
      S.saving=true;renderModal();await S.db.doc('settings/wkskip').set({from:S.WS.from,to});
    } else if(m.kind==='weight'){
      const kg=num(fd.kg);if(!kg||kg<25||kg>300) return fail('Scrivi il peso in kg, per esempio 72,5.');
      S.saving=true;renderModal();
      const w={...(S.H.manual.weight||{})};w[fd.date]=Math.round(kg*10)/10;
      await S.db.doc('health/manual').set({...S.H.manual,weight:w});
    } else if(m.kind==='ath'){
      const ftp=num(fd.ftp),z=[0,1,2,3,4].map(i=>num(fd['z'+i]));
      const hrz=z.every(v=>v!=null)?z:null;
      if(z.some(v=>v!=null)&&!hrz) return fail('Compila tutte e cinque le zone, oppure lasciale tutte vuote.');
      if(hrz&&hrz.some((v,i)=>i&&v<=hrz[i-1])) return fail('Ogni zona deve partire da più battiti della precedente.');
      S.saving=true;renderModal();
      await S.db.doc('settings/athlete').set({ftp:ftp||null,hrz});
    } else if(m.kind==='bikeInfo'){
      S.saving=true;renderModal();
      await S.db.doc('bikes/'+m.bike).set({...(S.bikeCfg[m.bike]||{}),alias:(fd.alias||'').trim(),size:(fd.size||'').trim(),year:(fd.year||'').trim(),category:(fd.category||'').trim()});
    } else if(m.kind==='punct'){
      const v=['ant','post'].filter(k=>fd[k]);
      const items=Object.fromEntries(S.PU||[]);
      if(v.length) items[m.ride]=v; else delete items[m.ride];
      S.saving=true;renderModal();
      await S.db.doc('punct/all').set({items});
    } else if(m.kind==='wheelset'){
      const set=(fd.set||'').trim(); if(!set) return fail('Dai un nome al set.');
      if(!fd.date) return fail('Serve una data.');
      const mk=WSLOTS.filter(sl=>fd['mk_'+sl.k]); if(!mk.length) return fail('Scegli almeno un componente.');
      const std=fd.std==='1';
      const ids={},reuse={};
      for(const sl of mk){const u=fd['use_'+sl.k];if(u&&u!=='new'&&S.comps.some(x=>x.id===u)){ids[sl.k]=u;reuse[sl.k]=true;}else ids[sl.k]=S.db.collection('components').doc().id;}
      const dup=Object.values(ids).filter((v,i,a)=>a.indexOf(v)!==i);
      if(dup.length) return fail('Hai scelto lo stesso componente per due posizioni.');
      S.saving=true;renderModal();
      for(const sl of mk){
        const mates=mk.filter(o=>o.side===sl.side&&o.k!==sl.k).map(o=>ids[o.k]);
        if(reuse[sl.k]){const c=S.comps.find(x=>x.id===ids[sl.k]);await S.db.doc('components/'+ids[sl.k]).update({pos:sl.pos,links:[...new Set([...(c.links||[]),...mates])]});continue;}
        const def=sl.k==='pp'?`Pacco pignoni · ${set}`:`${sl.label} ${sl.side==='post'?'post':'ant'} · ${set}`;
        await S.db.doc('components/'+ids[sl.k]).set({bikeId:S.sel,type:sl.type,name:(fd['nm_'+sl.k]||'').trim()||def,brand:(fd['br_'+sl.k]||'').trim(),model:(fd['md_'+sl.k]||'').trim(),width:num(fd['wd_'+sl.k]),
          pos:sl.pos,standard:std,links:mates,installedAt:fd.date,retiredAt:null,baseKm:null,baseHours:null,thrKm:null,thrH:null,cost:null,notes:'',order:20,createdAt:new Date().toISOString()});
      }
      if(!std) for(const sl of mk){const sid=fd['std_'+sl.k];if(sid&&sid!==ids[sl.k]){const c=S.comps.find(x=>x.id===sid);if(c&&c.pos!==sl.pos) await S.db.doc('components/'+sid).update({pos:sl.pos});}}
      bikeToSync=S.sel;
    } else if(m.kind==='sealMonths'){
      const v=Math.round(num(fd.months)||0); if(v<1) return fail('Metti almeno 1 mese.');
      S.saving=true;renderModal();
      await sealSaveCnt(m.bike,m.set,m.side,{sealMonths:v});
    } else if(m.kind==='sealReset'){
      if(!fd.date) return fail('Serve una data.');
      S.saving=true;renderModal();
      await sealSaveCnt(m.bike,m.set,m.side,{sealFrom:fd.date,sealMonths:sealCfg(sealHold(m.bike,m.set),m.side).sealMonths||DEF_SEAL});
    } else if(m.kind==='lifeMax'){
      const v=num(fd.max); if(!v) return fail('Metti un numero di ore maggiore di zero.');
      S.saving=true;renderModal();
      await S.db.doc('components/'+c.id).update({lifeMaxH:v});
    } else if(m.kind==='lifeReset'){
      if(!fd.date) return fail('Serve una data.');
      const n=new Date(),from=fd.date===today()?`${fd.date}T${pad(n.getHours())}:${pad(n.getMinutes())}:${pad(n.getSeconds())}`:fd.date+'T00:00:00';
      S.saving=true;renderModal();
      await S.db.doc('components/'+c.id).update({lifeFrom:from});
    } else if(m.kind==='base'){
      const fdm=new FormData(f),types=fdm.getAll('bt'),names=fdm.getAll('bn');
      const items=names.map((n,i)=>({type:types[i]||'altro',name:String(n).trim()})).filter(x=>x.name);
      if(!items.length) return fail('Lascia almeno una voce nella lista.');
      S.saving=true;renderModal();
      await S.db.doc('settings/base').set({items});
      S.base=items;
      if(m.back){openModal({kind:'starter'});return;}
    } else if(m.kind==='retire'){
      if(!fd.date) return fail('Serve la data.');
      if(fd.date<c.installedAt) return fail('La data è prima del montaggio ('+itDate(c.installedAt)+').');
      S.saving=true;renderModal();
      await S.db.doc('components/'+c.id).update({retiredAt:fd.date,notes:(fd.note||'').trim()});
    } else if(m.kind==='replace'){
      if(!fd.date) return fail('Serve la data.');
      if(fd.date<c.installedAt) return fail('La data è prima del montaggio ('+itDate(c.installedAt)+').');
      const name=(fd.name||'').trim(); if(!name) return fail('Dai un nome al nuovo componente.');
      S.saving=true;renderModal();
      await S.db.doc('components/'+c.id).update({retiredAt:fd.date});
      const ref=S.db.collection('components').doc(),lk=(c.links||[]).filter(id=>S.comps.some(x=>x.id===id&&!x.retiredAt));
      await ref.set({bikeId:c.bikeId,type:c.type,name,installedAt:fd.date,retiredAt:null,baseKm:null,baseHours:null,
        thrKm:fd.keep?c.thrKm??null:null,thrH:fd.keep?c.thrH??null:null,lifeMaxH:c.lifeMaxH??null,cost:num(fd.cost),brand:(fd.brand||'').trim(),model:(fd.model||'').trim(),width:num(fd.width)??c.width??null,notes:'',order:c.order??50,
        standard:c.standard!==false,pos:c.pos||'',links:lk,createdAt:new Date().toISOString()});
      await syncLinks(ref.id,c.bikeId,lk);
    }
    closeModal();
    if(bikeToSync) setTimeout(()=>syncBike(bikeToSync),300);
  }catch(err){S.saving=false;fail(err?.code==='quota_exceeded'?'Spazio esaurito nel database della pagina.':'Non sono riuscito a salvare ('+(err?.code||'errore')+'). Riprova.');}
});

/* ---------- main clicks ---------- */
$main.addEventListener('click',async e=>{
  const t=e.target.closest('[data-act]'); if(!t) return;
  const a=t.dataset.act, id=t.dataset.id;
  if(a==='toggleRet'){S.showRetired=t.checked;try{localStorage.setItem('ck_ret',S.showRetired?'1':'0')}catch(x){}render();return;}
  if(a==='sel'){S.sel=id;try{localStorage.setItem('ck_sel',id)}catch(x){}render();if(!S.rides[id]&&S.db)loadCache(id).then(render).catch(()=>{});return;}
  if(a==='grant'){loadBikes();return;}
  if(a==='add'){openModal({kind:'form'});return;}
  if(a==='starter'){openModal({kind:'starter'});return;}
  if(a==='edit'){openModal({kind:'form',id});return;}
  if(a==='retire'){openModal({kind:'retire',id});return;}
  if(a==='replace'){openModal({kind:'replace',id});return;}
  if(a==='sync'){syncBike(id);return;}
  if(a==='full'){syncBike(id,true);return;}
  if(a==='sealMonths'){openModal({kind:'sealMonths',bike:id,set:t.dataset.set||null,side:t.dataset.side||null});return;}
  if(a==='sealReset'){openModal({kind:'sealReset',bike:id,set:t.dataset.set||null,side:t.dataset.side||null});return;}
  if(a==='sealEdit'){openModal({kind:'sealReset',bike:id,set:t.dataset.set||null,side:t.dataset.side||null,edit:true});return;}
  if(a==='sealSplit'||a==='sealJoin'){const set=t.dataset.set||null,h=sealHold(id,set);let p;
    if(a==='sealSplit'){const j=h.sealFrom?{sealFrom:h.sealFrom,sealMonths:h.sealMonths||DEF_SEAL}:{};p={sealSplit:true,sealAnt:{...j},sealPost:{...j}};}
    else{if(!confirm('Unire i due contatori del lattice in uno solo? Resta quello che scade prima.'))return;
      const best=['ant','post'].map(sd=>sealCfg(h,sd)).filter(c=>sealCalc(c)).sort((x,y)=>sealCalc(x).end.localeCompare(sealCalc(y).end))[0];
      p={sealSplit:false,sealFrom:best?.sealFrom||null,sealMonths:best?.sealMonths||h.sealMonths||DEF_SEAL};}
    sealSave(id,set,p).catch(()=>alert('Non sono riuscito a salvare. Riprova.'));return;}
  if(a==='wsetRen'){const b=S.sel,cs=S.comps.filter(c=>c.bikeId===b&&!c.retiredAt),ws=wheelSets(cs),old=t.dataset.v,list=ws.get(old);if(!list)return;
    const nw=(prompt('Nuovo nome del set (es. OEM)',old.replace(/^set\s+/i,''))||'').trim();if(!nw||nw===old)return;
    if(nw.includes(' · ')||ws.has(nw)){alert('Nome non valido o già usato da un altro set.');return;}
    (async()=>{try{const cfg=S.bikeCfg[b]||{};if(cfg.seals?.[old]){const sl={...cfg.seals,[nw]:cfg.seals[old]};delete sl[old];await S.db.doc('bikes/'+b).set({...cfg,seals:sl});}
      for(const c of list){const i=c.name.lastIndexOf(' · ');await S.db.doc('components/'+c.id).update({name:c.name.slice(0,i+3)+nw});}}
      catch(e){alert('Non sono riuscito a salvare. Riprova.');}})();return;}
  if(a==='wheelset'){openModal({kind:'wheelset'});return;}
  if(a==='wsetStd'){const b=S.sel,cs=S.comps.filter(c=>c.bikeId===b&&!c.retiredAt),m=wheelSets(cs),set=m.get(t.dataset.v);if(!set)return;
    const pos=new Set(set.map(c=>c.pos)),ids=new Set(set.map(c=>c.id));
    if(!confirm(`Rendere «${t.dataset.v}» il set standard? Gli altri pezzi nelle stesse posizioni diventano alternativi. Le uscite dove hai già scelto il set con 🔧 non cambiano.`))return;
    (async()=>{try{for(const c of cs){if(ids.has(c.id)){if(!isStd(c))await S.db.doc('components/'+c.id).update({standard:true});}else if(pos.has(c.pos)&&isStd(c))await S.db.doc('components/'+c.id).update({standard:false});}}
      catch(e){alert('Non sono riuscito a salvare. Riprova.');}})();return;}
  if(a==='lifeEdit'){openModal({kind:'lifeReset',id,edit:true});return;}
  if(a==='lifeMax'){openModal({kind:'lifeMax',id});return;}
  if(a==='lifeReset'){openModal({kind:'lifeReset',id});return;}
  if(a==='del'){S.delAsk=id;render();return;}
  if(a==='delNo'){S.delAsk=null;render();return;}
  if(a==='delYes'){S.delAsk=null;try{const c=S.comps.find(x=>x.id===id);await S.db.doc('components/'+id).delete();if(c)await syncLinks(id,c.bikeId,[]);}catch(x){S.dbErr='Eliminazione non riuscita. Riprova.';render();}return;}
  if(a==='view'){S.CP.cal=null;S.cal.view=t.dataset.v;saveCal();render();return;}
  if(a==='metric'){S.cal.metric=t.dataset.v;saveCal();render();return;}
  if(a==='prev'||a==='next'){if(S.CP.cal){S.CP.cal=cpShift(S.CP.cal,a==='prev'?-1:1);S.listMax=100;render();return;}S.cal.anchor=shift(S.cal.view,S.cal.anchor,a==='prev'?-1:1);render();return;}
