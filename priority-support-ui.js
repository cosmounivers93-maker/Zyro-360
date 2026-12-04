// Support UI uses textContent for every user/staff message.
const ZyroSupport2100=(()=>{
 const by=id=>document.getElementById(id);
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(label,fn)=>{const b=node('button',label,'btn btn-outline');b.type='button';b.onclick=fn;return b;};
 const owner=()=>String(current?.me?.id||'');
 const staff=()=>current?.me?.isAdmin===true;
 const date=t=>new Date(t).toLocaleString('it-IT');
 const label=s=>({open:'Ricevuta',in_review:'In revisione',answered:'Risposta inviata',closed:'Conclusa'})[s]||'Ricevuta';
 const nonce=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 let account='',mine=[],admin=[],pending=null,loading=false,staffLoading=false,lastLoad=0,lastStaff=0,notice=null,pausedUntil=0,serial=0,staffRevision=0,staffQueued=false;
 const isMine=()=>activeSettingsPane==='support'&&by('profileSettingsDrawer')?.classList.contains('is-open');
 const isStaff=()=>staff()&&activeSettingsPane==='admin'&&adminTab==='support'&&by('profileSettingsDrawer')?.classList.contains('is-open');
 function reset(){
  serial++;staffRevision++;staffQueued=false;account=owner();mine=[];admin=[];pending=null;loading=false;staffLoading=false;lastLoad=0;lastStaff=0;pausedUntil=0;
  notice?.remove();notice=null;
  for(const id of ['zyroSupportMine2100','zyroSupportStaffList2100'])by(id)?.replaceChildren();
  if(by('zyroSupportCount2100'))by('zyroSupportCount2100').textContent='—';
  if(by('zyroSupportStaffList2100'))by('zyroSupportStaffList2100').hidden=true;
  if(by('zyroSupportStaff2100'))by('zyroSupportStaff2100').hidden=!staff()||adminTab!=='support';
  if(by('zyroSupportMessage2100'))by('zyroSupportMessage2100').value='';
  if(by('zyroSupportStatus2100'))by('zyroSupportStatus2100').textContent='';
 }
 function check(){if(account!==owner())reset();if(!staff()){admin=[];lastStaff=0;if(by('zyroSupportStaffList2100'))by('zyroSupportStaffList2100').hidden=true;if(by('zyroSupportStaff2100'))by('zyroSupportStaff2100').hidden=true;by('zyroSupportStaffList2100')?.replaceChildren();}}
 function showMessage(title,body,ack){
  if(notice||document.querySelector('dialog[open]'))return false;
  const d=node('dialog',null,'zyro-support-notice2100');d.setAttribute('aria-label',title);
  const icon=node('div','✉','zyro-support-seal2100'),h=node('h2',title),p=node('p',body),error=node('p','','setting-description');
  const ok=button('Ho letto',async()=>{if(ok.disabled)return;ok.disabled=true;try{if(ack)await ack();d.close();}catch(e){error.textContent=e.message;}finally{ok.disabled=false;}});
  const later=button('Più tardi',()=>{pausedUntil=Date.now()+60000;d.close();});
  d.append(icon,node('small','ASSISTENZA ZYRO 360'),h,p,error,ok);if(ack)d.append(later);
  d.addEventListener('cancel',e=>{e.preventDefault();if(ack)later.click();else ok.click();});
  d.addEventListener('close',()=>{if(notice===d)notice=null;d.remove();});
  document.body.append(d);notice=d;try{d.showModal();return true;}catch{notice=null;d.remove();return false;}
 }
 function safeNotice(){
  if(!account||document.hidden||notice||Date.now()<pausedUntil||!by('appScreen')||by('appScreen').classList.contains('hidden')||current?.me?.sos||current?.me?.alertKind==='pickpocket'||current?.alerts?.some(a=>a.userId!==account)||current?.me?.firstRegistrationTourPending||current?.me?.subscriptionThanksPending||document.querySelector('dialog[open],.zyro-owner-dialog-backdrop')||!by('theftOverlay')?.classList.contains('hidden'))return;
  const item=mine.flatMap(t=>t.replies.filter(m=>!m.seenAt).map(m=>({t,m}))).sort((a,b)=>a.m.at-b.m.at)[0];
  if(!item)return;
  const id=account;
  showMessage('Hai una risposta dall’assistenza',item.m.body,async()=>{
   if(owner()!==id)throw Error('Account cambiato.');
   await post('/api/support/read',{ticketId:item.t.id,messageId:item.m.id});
   if(owner()===id){item.m.seenAt=Date.now();renderMine();}
  });
 }
 function renderMine(){
  const root=by('zyroSupportMine2100');if(!root)return;
  root.replaceChildren(node('h3','Le mie richieste'));
  if(!mine.length){root.append(node('p','Non hai ancora inviato richieste.','setting-description'));return;}
  for(const t of mine){
   const c=node('article',null,'zyro-support-card2100');
   c.append(node('strong',t.category+' · '+label(t.status)),node('small',date(t.at)),node('p',t.message));
   for(const m of t.replies){const b=node('div',null,'zyro-support-reply2100');b.append(node('strong','Assistenza Zyro 360'),node('small',date(m.at)),node('p',m.body));c.append(b);}
   root.append(c);
  }
 }
 async function loadMine(force=false){
  check();if(!account||loading||!force&&Date.now()-lastLoad<30000)return;
  const id=account,version=serial;loading=true;lastLoad=Date.now();
  try{const x=await api('/api/support/mine');if(owner()!==id||serial!==version)return;mine=x.tickets||[];if(isMine())renderMine();safeNotice();}
  catch(e){if(owner()===id&&isMine())by('zyroSupportStatus2100').textContent=e.message;}
  finally{if(serial===version)loading=false;}
 }
 function renderStaff(force=false){
  if(!isStaff())return;
  const root=by('zyroSupportStaffList2100');if(!force&&(root.querySelector('textarea:focus')||Array.from(root.querySelectorAll('textarea')).some(e=>e.value.trim())))return;
  const expanded=new Set(Array.from(root.querySelectorAll('details[open]')).map(e=>e.dataset.ticket));root.replaceChildren();
  const visible=admin.filter(t=>(t.status==='closed')===adminArchivedView);
  if(!visible.length){root.append(node('p','Nessuna richiesta.','setting-description'));return;}
  for(const t of visible){
   const c=node('article',null,'zyro-support-card2100');c.append(node('strong',t.sender.name),node('small',t.sender.email),node('small',t.category+' · '+label(t.status)+' · '+date(t.at))); const info=node('details',null,'zyro2101-identity');info.dataset.ticket=t.id;info.open=expanded.has(t.id);info.append(node('summary','Dati identificativi'));for(const [k,v] of [['ID profilo',t.sender.profileId],['ID interno',t.sender.id],['IP registrazione',t.sender.registrationIp],['Ultimo IP rilevato',t.sender.lastLoginIp]])info.append(node('p',k+': '+(v||'Non disponibile')));c.append(info,node('p',t.message));
   for(const m of t.replies)c.append(node('p','Risposta · '+date(m.at)+'\n'+m.body,'zyro-support-reply2100'));
   if(t.status==='open')c.append(button('Prendi in carico',async()=>{if(!staff())return;try{await post('/api/admin/support/review',{ticketId:t.id});await loadStaff(true);}catch(e){toast(e.message,true);}}));
   if(t.status!=='closed'){
    const box=node('textarea');box.rows=4;box.maxLength=2000;box.placeholder='Scrivi la risposta dopo la verifica';box.setAttribute('aria-label','Risposta al ticket di '+t.sender.name);
    const status=node('p','','setting-description'),checkBox=node('input');checkBox.type='checkbox';checkBox.checked=true;const lab=node('label','Concludi la pratica dopo la risposta');lab.prepend(checkBox);
    let reqId='',sentBody='';
    const send=button('Invia risposta',async()=>{if(!staff()||send.disabled)return;const id=owner(),body=box.value.trim();if(body.length<3){status.textContent='Scrivi almeno 3 caratteri.';return;}if(sentBody!==body){reqId=nonce();sentBody=body;}send.disabled=true;try{await post('/api/admin/support/reply',{ticketId:t.id,body,requestId:reqId,close:checkBox.checked});if(owner()===id&&staff()){box.value='';status.textContent='Risposta inviata.';staffRevision++;if(checkBox.checked){t.status='closed';by('zyroSupportCount2100').textContent=String(admin.filter(t=>t.status!=='closed').length);renderAdminArchiveControls();renderStaff(true);}await loadStaff(true);}}catch(e){status.textContent=e.message;}finally{send.disabled=false;}});
    c.append(box,lab,send,status);
   }
   root.append(c);
  }
 }
 async function loadStaff(force=false){
  check();if(!account||!staff())return;if(staffLoading){if(force)staffQueued=true;return;}if(!force&&Date.now()-lastStaff<30000)return;
  const id=account,version=serial,revision=staffRevision;staffLoading=true;lastStaff=Date.now();
  try{const x=await api('/api/admin/support');if(owner()!==id||serial!==version||!staff())return;if(revision!==staffRevision){staffQueued=true;return;}admin=x.tickets||[];by('zyroSupportCount2100').textContent=String(x.pending||0);if(adminTab==='support')renderAdminArchiveControls();if(isStaff())renderStaff(false);}
  catch(e){if(isStaff())toast(e.message,true);}
  finally{if(serial===version){staffLoading=false;if(staffQueued){staffQueued=false;void loadStaff(true);}}}
 }
 function install(){
  const menu=by('zyroSettingsMenu'),host=by('zyroSettingsPanels');if(!menu||!host||by('zyroSupportPane2100'))return;
  const entry=node('button');entry.id='zyroSupportMenu2100';entry.type='button';entry.dataset.settingsTarget='support';const glyph=node('span','✉','zyro-settings-glyph'),copy=node('span','Assistenza prioritaria Zyro 360');copy.append(node('small','Problemi tecnici, richieste e risposte'));entry.append(glyph,copy,node('b','›'));
  const help=menu.querySelector('[data-settings-target="help"]');if(help)help.after(entry);else menu.append(entry);
  entry.onclick=()=>{showProfileSettingsPane('support');renderMine();void loadMine(true);};
  const pane=node('section',null,'zyro-settings-pane zyro-support-pane2100');pane.id='zyroSupportPane2100';pane.dataset.pane='support';pane.hidden=true;
  const intro=node('p','Descrivi un problema o inviaci una richiesta. La segnalazione è privata e sarà consultabile soltanto da te e dallo staff autorizzato. Non inserire password, PIN o dati di pagamento. In emergenza chiama il 112.');
  const form=node('form'),category=node('select');category.setAttribute('aria-label','Categoria');for(const c of ['SOS','Pick Pocket','GPS e mappa','Chat e chiamate','Account e abbonamento','Altro']){const o=node('option',c);o.value=c;category.append(o);}
  const message=node('textarea');message.id='zyroSupportMessage2100';message.rows=6;message.maxLength=2000;message.required=true;message.placeholder='Spiega cosa è successo…';message.setAttribute('aria-label','Descrizione del problema');
  const send=node('button','Invia segnalazione','btn btn-primary btn-wide');send.type='submit';const status=node('p','','setting-description');status.id='zyroSupportStatus2100';status.setAttribute('role','status');
  form.append(node('label','Categoria'),category,node('label','Messaggio'),message,send,status);
  form.onsubmit=async e=>{e.preventDefault();check();if(!account||send.disabled)return;const id=account,m=message.value.trim(),cat=category.value;if(m.length<10){status.textContent='Scrivi almeno 10 caratteri.';return;}if(!pending||pending.message!==m||pending.category!==cat)pending={message:m,category:cat,requestId:nonce()};send.disabled=true;
   try{const result=await post('/api/support/create',pending);if(owner()!==id)return;if(result.ok!==true)throw Error('Invio non confermato.');pending=null;message.value='';status.textContent=result.message;void loadMine(true);showMessage('Segnalazione ricevuta',result.message,null);}
   catch(err){if(owner()===id)status.textContent=err.message;}finally{send.disabled=false;}
  };
  const history=node('div');history.id='zyroSupportMine2100';pane.append(intro,form,history);host.append(pane);
  const panel=by('zyroAdminPanel'),tabs=panel?.querySelector('.zyro-admin-tabs');if(tabs){
   const section=node('section',null,'zyro-support-staff2100');section.id='zyroSupportStaff2100';section.hidden=true;
   const b=button('Assistenza prioritaria',()=>{if(!staff())return;void loadStaff(true);});b.dataset.adminTab='support';b.setAttribute('aria-controls','zyroSupportStaffList2100');b.setAttribute('aria-pressed','false');const count=node('b','—');count.id='zyroSupportCount2100';b.append(document.createTextNode(' · '),count);const list=node('div');list.id='zyroSupportStaffList2100';list.hidden=true;section.append(list);tabs.append(b);by('adminRecoveryRequests').after(section);
  }
 }
 function tick(){
  check();if(!account||document.hidden)return;
  const menu=by('zyroSettingsMenu'),entry=by('zyroSupportMenu2100'),help=menu?.querySelector('[data-settings-target="help"]');if(menu?.dataset.auroraGrouped&&entry&&help&&help.nextElementSibling!==entry)help.after(entry);
  if(notice&&(current?.me?.sos||current?.me?.alertKind==='pickpocket'||current?.alerts?.some(a=>a.userId!==account))){pausedUntil=Date.now()+15000;notice.close();}
  if(by('zyroSupportStaff2100'))by('zyroSupportStaff2100').hidden=!staff()||adminTab!=='support';
  void loadMine();if(staff())void loadStaff();safeNotice();
 }
 function start(){install();window.addEventListener('zyro:presence-state',tick);window.addEventListener('zyro:android-resume',()=>{void loadMine(true);void loadStaff(true);tick();});setInterval(tick,2500);}
 return {start,reset,tick,renderStaff,loadStaff,archiveCount:()=>admin.filter(t=>t.status==='closed').length,notify(type){if(type==='support-message')void loadMine(true);if(type==='support-new'&&staff())void loadStaff(true);}};
})();
