  } else if(m.kind==='starter'){
    const have=new Set(S.comps.filter(x=>x.bikeId===S.sel&&!x.retiredAt).map(x=>x.name.trim().toLowerCase()));
    body=`<h3>Componenti base</h3><p class="lead">${esc(bikeName(S.sel))} · scegli cosa aggiungere. Potrai cambiare nomi, date e soglie dopo.</p>
    <div class="checks">${baseList().map((s,i)=>`<label><input type="checkbox" name="b_${i}" ${have.has(s.name.trim().toLowerCase())?'':'checked'}> ${esc(s.name)}${have.has(s.name.trim().toLowerCase())?' <span class="small">(già presente)</span>':''}</label>`).join('')}</div>
    <p style="margin:-4px 0 12px"><button type="button" class="linkbtn" data-mact="editbase">✎ Modifica la lista dei componenti base</button></p>
    <div class="f"><label>Inizia a contare dal</label><input type="date" name="date" required value="${today()}" max="${today()}"><span class="hint">Metti la data in cui li hai montati: i km da Strava partono da lì.</span></div>
    ${firstDayBtn(S.sel,'date')}
    ${err}${foot('Crea componenti')}`;
  } else if(m.kind==='retire'){
    const st=stats(c);
    body=`<h3>Manda in pensione</h3><p class="lead">${esc(c.name)} · ${esc(bikeName(c.bikeId))}<br>Finisce nell’Archivio con i suoi km e ore, e smette di contare.</p>
    <div class="f"><label>Tolto il</label><input type="date" name="date" required value="${today()}" min="${esc(c.installedAt)}"><span class="hint">Le uscite di quel giorno non contano più per questo componente.</span></div>
    <div class="f"><label>Nota (facoltativa)</label><input name="note" placeholder="es. allungata 0,75%" value="${esc(c.notes||'')}"></div>
    ${st.ready?`<p class="small" style="margin-bottom:10px">Ad oggi: ${fmtKm(st.km)} km · ${fmtH(st.s)}</p>`:''}
    ${err}${foot('Manda in pensione')}`;
  } else if(m.kind==='replace'){
    body=`<h3>Sostituisci ${esc(c.name)}</h3><p class="lead">Il vecchio va in Archivio, il nuovo riparte da zero.</p>
    <div class="f"><label>Data della sostituzione</label><input type="date" name="date" required value="${today()}" min="${esc(c.installedAt)}"><span class="hint">Le uscite da questo giorno in poi contano per il nuovo.</span></div>
    <div class="f"><label>Nome del nuovo</label><input name="name" required value="${esc(c.name)}"></div>
    <div class="row2"><div class="f"><label>Marca del nuovo</label><input name="brand" list="dl-brand" autocomplete="off" value="${esc(c.brand||'')}"></div><div class="f"><label>Modello del nuovo</label><input name="model" list="dl-model" autocomplete="off" value="${esc(c.model||'')}"></div></div>
    ${isTyre(c)?`<div class="f"><label>Larghezza del nuovo (mm)</label><input name="width" list="dl-width" inputmode="decimal" autocomplete="off" value="${esc(c.width??'')}"></div>`:''}
    <div class="f"><label>Costo del nuovo (€)</label><input name="cost" inputmode="decimal" value="${c.cost??''}" placeholder="es. 34,90"></div>
    <div class="checks"><label><input type="checkbox" name="keep" checked> Tieni le stesse soglie di avviso</label></div>
    ${err}${foot('Sostituisci')}`;
  } else if(m.kind==='rideSetup'){
    const it=S.A.map?.get(m.ride),d=it?it[1].slice(0,10):today();
    const list=S.comps.filter(c=>c.bikeId===m.bike&&activeOn(c,d));
    const sel=new Set(list.filter(c=>mountedOn(c,m.ride)).map(c=>c.id));
    const groups={};for(const c of list){const k=c.pos||TYPE_LABEL[c.type]||'Altro';(groups[k]=groups[k]||[]).push(c);}
    body=`<h3>Cosa montava la bici</h3><p class="lead">${it?esc(it[6]||'Attività')+' · '+itDate(d)+' · ':''}${esc(bikeName(m.bike))}</p>
    <div class="rsetup">${Object.entries(groups).sort((a,b2)=>a[0].localeCompare(b2[0])).map(([k,cs])=>`<div class="rsg"><div class="rsh">${esc(k)}</div>${cs.sort((a,b2)=>isStd(b2)-isStd(a)).map(c=>`<label><input type="checkbox" name="rc_${esc(c.id)}" data-cid="${esc(c.id)}" ${sel.has(c.id)?'checked':''}> ${esc(c.name)}${isStd(c)?'':' <span class="altb">alternativo</span>'}${(c.links||[]).length?' <span class="small">🔗</span>':''}</label>`).join('')}</div>`).join('')}</div>
    <p class="small" style="margin:6px 0 12px">Se scegli un componente, si selezionano anche quelli collegati 🔗 e si toglie quello nella stessa posizione. Poi puoi correggere a mano.</p>
    ${S.RS?.has(m.ride)?`<p style="margin:-4px 0 12px"><button type="button" class="linkbtn" data-mact="rsReset">↺ Torna al setup standard</button></p>`:''}
    ${err}${foot('Salva')}`;
  } else if(m.kind==='setBike'){
    const it=S.A.map?.get(m.ride),orig=S.G.map?.get(m.ride),cur=rideBike(it||[m.ride]);
    const opt=(v,l)=>`<option value="${esc(v)}" ${(cur||'')===v?'selected':''}>${esc(l)}</option>`;
    body=`<h3>Bici di questa uscita</h3><p class="lead">${it?esc(it[6]||'Attività')+' · '+itDate(it[1].slice(0,10))+' · '+fmtKm(it[3]/1000)+' km':''}<br>Su Strava: <b>${orig?esc(bikeName(orig)):'nessuna bici'}</b></p>
    <div class="f"><label>Bici usata</label><select name="bike">${S.bikes.filter(b=>!b.retired).map(b=>opt(b.id,bikeName(b.id))).join('')}${S.bikes.some(b=>b.retired)?`<optgroup label="Ritirate su Strava">${S.bikes.filter(b=>b.retired).map(b=>opt(b.id,bikeName(b.id))).join('')}</optgroup>`:''}${opt('','Nessuna bici')}</select>
    <span class="hint">La modifica vale solo in questa app (Strava non cambia) e sposta km, ore e dislivello sui componenti della bici scelta.</span></div>
    ${S.GO?.has(m.ride)?`<p style="margin:-4px 0 12px"><button type="button" class="linkbtn" data-mact="resetBike">↺ Torna a quella di Strava</button></p>`:''}
    ${err}${foot('Salva')}`;
  } else if(m.kind==='wheelset'){
    const cs=S.comps.filter(x=>x.bikeId===S.sel&&!x.retiredAt);
    const hasWheels=cs.some(isWheel),stdDefault=!hasWheels;
    const compOpts=(sel)=>cs.map(c=>`<option value="${esc(c.id)}" ${sel===c.id?'selected':''}>${esc(c.name)}${isStd(c)?'':' (alternativo)'}</option>`).join('');
    const row=sl=>{const g=guessStdFor(sl,cs);const use=stdDefault&&g?g.id:'new';
      return `<div class="wsl2" data-k="${sl.k}">
        <div class="wsl"><label><input type="checkbox" name="mk_${sl.k}" checked> <b>${sl.label}</b></label>
          <select name="use_${sl.k}" data-wuse="${sl.k}" data-guess="${esc(g?.id||'')}" aria-label="Componente per ${esc(sl.pos)}"><option value="new" ${use==='new'?'selected':''}>➕ Crea nuovo</option><optgroup label="Usa un componente che ho già">${compOpts(use)}</optgroup></select></div>
        <div class="wnew ${sl.type==='pneumatico'?'w4':''}" ${use==='new'?'':'hidden'}><input name="nm_${sl.k}" placeholder="Nome (facoltativo)" aria-label="Nome"><input name="br_${sl.k}" list="dl-brand" autocomplete="off" placeholder="Marca" aria-label="Marca"><input name="md_${sl.k}" list="dl-model" autocomplete="off" placeholder="Modello" aria-label="Modello">${sl.type==='pneumatico'?`<input name="wd_${sl.k}" list="dl-width" inputmode="decimal" autocomplete="off" placeholder="Largh. mm" aria-label="Larghezza in mm">`:''}</div>
        <div class="wrep" ${stdDefault?'hidden':''}><span class="small">Sostituisce lo standard:</span><select name="std_${sl.k}" aria-label="Standard sostituito per ${esc(sl.pos)}"><option value="">— nessuno —</option>${cs.filter(isStd).map(c=>`<option value="${esc(c.id)}" ${g&&g.id===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
      </div>`;};
    body=`<h3>Nuovo set di ruote</h3><p class="lead">${esc(bikeName(S.sel))} · cerchi, pneumatici, dischi e pacco pignoni collegati tra loro.</p>
    <div class="row2"><div class="f"><label>Nome del set</label><input name="set" required placeholder="es. OEM"></div>
    <div class="f"><label>Uso</label><select name="std" data-wstd="1"><option value="0" ${stdDefault?'':'selected'}>Alternativo (solo nelle uscite che scegli)</option><option value="1" ${stdDefault?'selected':''}>Standard (montato di serie)</option></select></div></div>
    <div class="f"><label>Disponibile dal</label><input type="date" name="date" required value="${today()}" max="${today()}"></div>
    ${firstDayBtn(S.sel,'date')}
    <fieldset><legend>Posteriore · collegati tra loro</legend>${WSLOTS.filter(x=>x.side==='post').map(row).join('')}</fieldset>
    <fieldset><legend>Anteriore · collegati tra loro</legend>${WSLOTS.filter(x=>x.side==='ant').map(row).join('')}</fieldset>
    <p class="small" style="margin:-4px 0 12px">Per ogni pezzo scegli se crearne uno nuovo (con marca e modello) o usare un componente che hai già: in quel caso viene solo collegato al set. In un set <b>alternativo</b>, “Sostituisce lo standard” indica il pezzo che non conta quando in un’uscita scegli questo set.</p>
    ${err}${foot('Crea set')}`;
  } else if(m.kind==='punct'){
    const it=S.A.map?.get(m.ride),pu=S.PU?.get(m.ride)||[];
    const b=it&&rideBikeAny(it),d=it?it[1].slice(0,10):today();
    const tyre=side=>S.comps.find(c=>c.bikeId===b&&isTyre(c)&&sideOf(c)===side&&activeOn(c,d)&&mountedOn(c,m.ride));
    body=`<h3>Forature</h3><p class="lead">${it?esc(it[6]||'Attività')+' · '+itDate(d)+' · ':''}${esc(bikeName(b))}</p>
    <div class="checks"><label><input type="checkbox" name="ant" ${pu.includes('ant')?'checked':''}> Ho forato la gomma <b>anteriore</b>${tyre('ant')?` <span class="small">(${esc(tyre('ant').name)})</span>`:''}</label>
    <label><input type="checkbox" name="post" ${pu.includes('post')?'checked':''}> Ho forato la gomma <b>posteriore</b>${tyre('post')?` <span class="small">(${esc(tyre('post').name)})</span>`:''}</label></div>
    <p class="small" style="margin-bottom:12px">La foratura viene contata sulla gomma montata in quell’uscita. Se non segni niente, l’uscita resta senza forature.</p>
    ${err}${foot('Salva')}`;
  } else if(m.kind==='goals'){
    body=`<h3>Obiettivi giornalieri</h3><p class="lead">Usati negli anelli e nei grafici. Puoi cambiarli quando vuoi.</p>
    <div class="row2">${Object.entries(GOALLBL).map(([k,[l,u]])=>`<div class="f"><label>${l}${u?' ('+u+')':''}</label><input name="g_${k}" inputmode="decimal" value="${String(goal(k)).replace('.',',')}"></div>`).join('')}</div>${err}${foot('Salva')}`;
  } else if(m.kind==='excl'){
    const it=actItem(m.id),x=S.XC.items[m.id],eb=it&&xclKind(it)==='ebike',w=x?.w||'sr';
    const box=(n,l,on)=>`<label><input type="checkbox" name="${n}" ${on?'checked':''}> ${l}</label>`;
    body=`<h3>Escludi dati</h3><p class="lead">${it?esc(it[6]||'Attività')+' · '+itDate(it[1].slice(0,10)):''}<br>La pagina dell’uscita mostra sempre tutto; km e ore contano sempre. Togli le spunte per includere di nuovo.</p>
    <p class="small">Cosa escludere</p><div class="checks">${box('c','Salita (dislivello e record in salita)',x?x.c:!eb)}${eb?box('p','Potenza',x?.p):''}</div>
    <div class="f"><label>Da dove</label><select name="w">${[['sr','Statistiche e record'],['s','Solo statistiche'],['r','Solo record']].map(([v,l])=>`<option value="${v}" ${w===v?'selected':''}>${l}</option>`).join('')}</select></div>${err}${foot('Salva')}`;
  } else if(m.kind==='asport'){
    const it=actItem(m.id),cur=spName(m.id),now=it?it[2]:'';
    body=`<h3>Tipo di bici</h3><p class="lead">${it?esc(it[6]||'Attività')+' · '+itDate(it[1].slice(0,10)):''}</p>
    <div class="f"><label>Tipo</label><select name="sp">${cur?'<option value="">Torna al tipo originale</option>':''}${SP_OPTS.map(o=>`<option value="${o}" ${now===o?'selected':''}>${esc(SPORT_IT[o])}</option>`).join('')}</select></div>${err}${foot('Salva')}`;
  } else if(m.kind==='apm'){
    const it=actItem(m.id),D=S.D.cache.get(m.id),au=D?pmAuto(D,it):{k:S.AE.items[m.id]?.pm||'unknown',src:''},cur=S.PM.items[m.id]||'';
    body=`<h3>Misuratore di potenza</h3><p class="lead">${it?esc(it[6]||'Attività')+' · '+itDate(it[1].slice(0,10)):''}</p>
    <div class="f"><label>Misuratore</label><select name="pm"><option value="">Automatico: ${esc(PM_LBL[au.k])}${au.src?' ('+esc(au.src)+')':''}</option>${['favero','kickr','quarq','altro'].map(o=>`<option value="${o}" ${cur===o?'selected':''}>${esc(PM_LBL[o])}</option>`).join('')}</select></div><p class="small">Per la linea della forma in Salute contano solo Favero e Kickr.</p>${err}${foot('Salva')}`;
  } else if(m.kind==='akind'){
    const it=actItem(m.id),cur=akNorm(S.AK.man[m.id]),auto=it?(akTitle(it[6])||akNorm(S.AK.auto[m.id])):'';
    body=`<h3>Tipo di uscita</h3><p class="lead">${it?esc(it[6]||'Attività')+' · '+itDate(it[1].slice(0,10)):''}<br>Riconosciuto in automatico: <b>${auto?esc(auto):'niente'}</b></p>
    <div class="f"><label>Tipo</label><select name="k"><option value="" ${cur?'':'selected'}>Automatico</option>${AK_OPTS.map(o=>`<option value="${esc(o)}" ${cur===o?'selected':''}>${esc(o==='Nessuno'?'Nessuno (non mostrare)':o)}</option>`).join('')}</select></div>${err}${foot('Salva')}`;
  } else if(m.kind==='wkskip'){
    body=`<h3>Allenamenti da intervals.icu</h3><p class="lead">Dal ${itDate(S.WS.from)} ${S.WS.to?'al '+itDate(addDays(S.WS.to,-1))+' ':''}non leggo il calendario di intervals.icu: quegli allenamenti non vengono abbinati alle uscite.${S.WS.to?' Dal '+itDate(S.WS.to)+' lo leggo di nuovo.':''}</p>
    <div class="row2"><div class="f"><label>Ricomincia a leggere dal giorno</label><input type="date" name="to" value="${S.WS.to||today()}" min="${S.WS.from}"></div></div>
    <p class="small">Lascia vuoto e salva per restare in pausa.</p>${err}${foot('Salva')}`;
  } else if(m.kind==='weight'){
    const last=hLatest('weight_body_mass',today(),3650)[1];
    body=`<h3>Aggiungi peso</h3><p class="lead">Si aggiunge ai pesi che arrivano da Apple Salute; per lo stesso giorno vale quello scritto qui.</p>
    <div class="row2"><div class="f"><label>Data</label><input type="date" name="date" required value="${today()}" max="${today()}"></div>
    <div class="f"><label>Peso (kg)</label><input name="kg" inputmode="decimal" required placeholder="${last?nf1.format(last):'es. 72,5'}"></div></div>${err}${foot('Salva')}`;
  } else if(m.kind==='ath'){
    const nm=['Zona 1 (riscaldamento)','Zona 2 (facile)','Zona 3 (aerobico)','Zona 4 (soglia)','Zona 5 (massima)'];
    body=`<h3>Zone e FTP</h3><p class="lead">Servono per zone, IF e TSS nel dettaglio delle uscite. ${m.ftpFrom==='strava'?'L’FTP qui sotto viene da Strava: se su Garmin ne hai una diversa, scrivi quella.':''}</p>
    <div class="f"><label>FTP (W)</label><input name="ftp" inputmode="numeric" value="${m.ftp??''}" placeholder="es. 211"></div>
    <fieldset><legend>Frequenza cardiaca: da quanti bpm inizia ogni zona</legend><div class="row2">${nm.map((l,i)=>`<div class="f"><label>${l}</label><input name="z${i}" inputmode="numeric" value="${m.hrSet?m.hrz[i]:''}"></div>`).join('')}</div>
    <span class="hint">Esempio Garmin: 118 · 137 · 149 · 161 · 177. Se le lasci vuote uso quelle di Strava.</span></fieldset>
    ${err}${foot('Salva')}`;
  } else if(m.kind==='bikeInfo'){
    const b=S.bikes.find(x=>x.id===m.bike)||{},cfg=S.bikeCfg[m.bike]||{};
    body=`<h3>Dati della bici</h3><p class="lead">Su Strava: ${esc(b.name||'')}. Il nome qui sotto vale solo in questa app.</p>
    <div class="f"><label>Nome nell’app</label><input name="alias" value="${esc(cfg.alias||'')}" placeholder="${esc(b.name||'')}"></div>
    <div class="row2"><div class="f"><label>Taglia</label><input name="size" value="${esc(cfg.size||'')}" placeholder="es. 58, M, S4"></div>
    <div class="f"><label>Anno</label><input name="year" inputmode="numeric" value="${esc(cfg.year||'')}" placeholder="es. 2021"></div></div>
    <div class="f"><label>Categoria</label><input name="category" list="dl-cat" autocomplete="off" value="${esc(cfg.category||'')}" placeholder="es. Gravel, Enduro, Corsa"><span class="hint">Le gomme di questa bici la usano se non ne hanno una propria: così cercando “enduro” trovi solo quelle.</span></div>
    ${err}${foot('Salva')}`;
  } else if(m.kind==='sealMonths'){
    const cfg=sealCfg(sealHold(m.bike,m.set),m.side);
    body=`<h3>Durata del lattice</h3><p class="lead">${sealLbl(m)}${esc(bikeName(m.bike))}</p>
    <div class="f"><label>Mesi</label><input name="months" type="number" min="1" max="24" step="1" required value="${esc(cfg.sealMonths??DEF_SEAL)}"><span class="hint">Ogni quanti mesi vuoi rabboccare o cambiare il lattice.</span></div>
    ${err}${foot('Salva')}`;
  } else if(m.kind==='sealReset'){
    const cur=sealCfg(sealHold(m.bike,m.set),m.side).sealFrom;
    body=`<h3>${m.edit?'Cambia data di inizio del lattice':'Lattice rinnovato'}</h3><p class="lead">${sealLbl(m)}${esc(bikeName(m.bike))}</p>
    <div class="f"><label>Lattice messo il</label><input type="date" name="date" required value="${esc(m.edit&&cur?cur:today())}" max="${today()}"><span class="hint">${m.edit?'I giorni rimasti si ricalcolano da questa data.':'La barra riparte piena da questa data.'}</span></div>
    ${firstDayBtn(m.bike,'date')}
    ${err}${foot('Salva')}`;
  } else if(m.kind==='lifeMax'){
    body=`<h3>Durata della cera</h3><p class="lead">${esc(c.name)} · ${esc(bikeName(c.bikeId))}</p>
    <div class="f"><label>Massimo ore</label><input name="max" inputmode="decimal" required value="${esc(c.lifeMaxH??DEF_LIFE)}"><span class="hint">Dopo quante ore in movimento vuoi ricerare la catena.</span></div>
    ${err}${foot('Salva')}`;
  } else if(m.kind==='lifeReset'){
    const curL=(c.lifeFrom||c.installedAt||'').slice(0,10);
    body=`<h3>${m.edit?'Cambia data di inizio della cera':'Azzera il contatore della cera'}</h3><p class="lead">${esc(c.name)} · ${esc(bikeName(c.bikeId))}</p>
    <div class="f"><label>Catena cerata il</label><input type="date" name="date" required value="${esc(m.edit&&curL?curL:today())}" max="${today()}" min="${esc(c.installedAt)}"><span class="hint">${m.edit?'Le ore usate si ricalcolano dalle uscite fatte da questa data in poi.':'Se lasci oggi, contano solo le uscite da adesso in poi.'}</span></div>
    <p class="small" style="margin-bottom:12px">Usalo dopo ogni ceratura: la barra torna piena. I km, le ore e il dislivello totali della catena restano. Se invece hai montato una catena nuova, usa “Sostituisci” sulla catena: la vecchia va in archivio.</p>
    ${err}${foot(m.edit?'Salva':'Azzera')}`;
  } else if(m.kind==='base'){
    const rows=m.rows||baseList();
    body=`<h3>Lista dei componenti base</h3><p class="lead">È la lista che aggiungi con un clic su ogni bici. Vale per tutte le bici.</p>
    <div id="brows">${rows.map(baseRow).join('')}</div>
    <p style="margin:4px 0 14px;display:flex;gap:16px"><button type="button" class="linkbtn" data-mact="addrow">+ Aggiungi voce</button><button type="button" class="linkbtn" data-mact="resetbase" style="color:var(--muted)">Ripristina la lista iniziale</button></p>
    ${err}${foot('Salva lista')}`;
  }
  if(m.kind==='ctlist') body=ctModal(m);
  $modal.innerHTML=`<div class="ov" data-mact="ovclose"><form class="modal" novalidate>${body}${datalists()}</form></div>`;
}
