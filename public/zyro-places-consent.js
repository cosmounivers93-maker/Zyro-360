/* Dedicated place cards and explicit recipient consent. */
(()=>{
'use strict';
if(window.ZyroPlaces)return;
const modes=document.getElementById('modesView');if(!modes)return;
function mount(id){let n=document.getElementById(id);if(!n){n=document.createElement('section');n.id=id;n.hidden=true;modes.append(n);}return n;}
const entry=mount('zyroPlacesEntry'),page=mount('zyroPlacesPage');
let settings=null,account='',epoch=0;
const e=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x;};
const button=(txt,fn,cls='zp-btn')=>{const x=e('button',cls,txt);x.type='button';x.onclick=()=>void action(fn);return x;};
const paths={home:'M3 11 12 3l9 8v10H3z M9 21v-7h6v7',school:'M2 9l10-5 10 5-10 5z M6 11v6q6 5 12 0v-6 M22 9v7',work:'M4 7h16v13H4z M9 7V4h6v3 M4 12h16 M10 12v2h4v-2',pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6'};
function icon(kind){const n=e('span','zp-icon '+kind);const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths[kind]);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','1.8');p.setAttribute('stroke-linejoin','round');p.setAttribute('stroke-linecap','round');svg.append(p);n.append(svg);return n;}
function kind(label){const s=label.toLowerCase();return s==='casa'?'home':s==='scuola'?'school':s==='lavoro'?'work':'pin';}
function close(){epoch++;page.hidden=true;modes.classList.remove('zp-open');}
async function reload(){const seq=++epoch,id=current?.me?.id;const next=await api('/api/presence/settings');if(seq!==epoch||current?.me?.id!==id||page.hidden)return;settings=next;draw();}
async function open(){page.hidden=false;modes.classList.add('zp-open');window.scrollTo(0,0);page.replaceChildren(button('‹ Modalità',close),e('p','','Caricamento…'));await reload();}
entry.append(button('I miei luoghi · Avvisi di entrata e uscita ›',open,'zp-entry'));
function heading(){const wrap=e('div','zp-heading');const text=e('div');text.append(e('h2','','I miei luoghi'),e('p','','Gestisci i tuoi luoghi e ricevi avvisi di entrata e uscita'));wrap.append(icon('pin'),text);return wrap;}
function draw(){
 if(!settings)return;page.replaceChildren(button('‹ Modalità',close,'zp-back'),heading());
 const list=settings.places||[];const title=e('h3','zp-list-title','I tuoi luoghi');title.append(e('span','zp-count',String(list.length)));page.append(title);
 for(const p of list){const k=kind(p.label),row=e('article','zp-card '+k),copy=e('div','zp-copy');copy.append(e('strong','',p.label));
 if(p.address){copy.append(e('div','',p.address.street),e('div','',p.address.city+' - '+p.address.postcode));}else copy.append(e('div','','Posizione salvata'));
 const accepted=(p.recipients||[]).filter(id=>p.shareRequests?.[id]?.status==='accepted').length,waiting=(p.recipients||[]).filter(id=>!p.shareRequests?.[id]||p.shareRequests[id].status==='pending').length;
 copy.append(e('small','zp-people','Destinatari: '+accepted+(waiting?' · '+waiting+' da confermare':'')));
 const sw=button('',async()=>{await post('/api/presence/places/toggle',{id:p.id,enabled:p.enabled===false});await reload();},'zp-switch'+(p.enabled!==false?' on':''));sw.setAttribute('role','switch');sw.setAttribute('aria-checked',String(p.enabled!==false));sw.setAttribute('aria-label','Avvisi '+p.label);sw.disabled=!settings.placesPremiumAvailable&&p.enabled===false;
 const more=button('›',()=>edit(p),'zp-more');more.setAttribute('aria-label','Gestisci '+p.label);
 row.append(icon(k),copy,sw,more);page.append(row);}
 if(!list.length)page.append(e('p','zp-note','Nessun luogo salvato. Aggiungi Casa, Scuola o Lavoro.'));
 const add=button('+  Aggiungi luogo',()=>edit(null),'zp-primary');add.disabled=!settings.placesPremiumAvailable||list.length>=10;page.append(add);
 if(settings.placesPremiumAvailable){page.append(button(settings.arrivalSharingEnabled?'Sospendi avvisi di entrata e uscita':'Attiva avvisi di entrata e uscita',async()=>{await post('/api/presence/arrivals/settings',{enabled:!settings.arrivalSharingEnabled});await reload();}));}
 page.append(e('p','zp-note','I miei luoghi è disponibile con l’abbonamento unico Zyro 360. Gli avvisi richiedono posizione LIVE attiva e consenso dei destinatari.'));
}
function edit(p){
 page.replaceChildren(button('‹ I miei luoghi',draw,'zp-back'),heading());
 const form=e('div','zp-form');let point=p?.point||null,searchSequence=0;
 const field=(label,value,max)=>{const l=e('label','',label),i=e('input');i.value=value||'';i.maxLength=max;l.append(i);form.append(l);return i;};
 const name=field('Nome del luogo',p?.label,45),street=field('Via e numero civico',p?.address?.street,120),city=field('Città',p?.address?.city,80),cap=field('CAP',p?.address?.postcode,5);cap.inputMode='numeric';
 const status=e('p','zp-note',point?'Posizione salvata':'Seleziona la posizione');const results=e('div','zp-results');
 for(const i of [street,city,cap])i.addEventListener('input',()=>{++searchSequence;point=null;status.textContent='Cerca di nuovo l’indirizzo.';results.replaceChildren();});
 form.append(button('Cerca indirizzo',async()=>{if(!street.value.trim()||!city.value.trim()||!/^\d{5}$/.test(cap.value.trim()))throw Error('Inserisci via, città e CAP valido.');const q=[street.value,city.value,cap.value,'Italia'].join(', ');const seq=++searchSequence,who=current?.me?.id;status.textContent='Ricerca indirizzo…';results.replaceChildren();let items=[];
 try{if(hasZyroNativeBridge()){const query=await zyroNativeRequest('route-geocode',{query:q});items=query.results||query.items||[];}}catch{}
 if(!items.length){const query=await post('/api/journey/geocode',{street:street.value.trim(),city:city.value.trim(),postal:cap.value.trim()});items=query.items||[];}
 if(seq!==searchSequence||current?.me?.id!==who||!status.isConnected)return;
 for(const x of items)if(Number.isFinite(x.lat)&&Number.isFinite(x.lon))results.append(button(String(x.label||q),()=>{point={lat:x.lat,lon:x.lon};status.textContent='Posizione selezionata: '+String(x.label||q);results.replaceChildren();}));
 if(!results.children.length)status.textContent='Nessun risultato. Riprova.';}),results,status);
 const people=e('fieldset','zp-contacts');people.append(e('legend','','Scegli i destinatari'));
 for(const c of uniqueContacts()){const l=e('label'),i=e('input');i.type='checkbox';i.value=c.id;i.checked=!!p?.recipients?.includes(c.id);const st=p?.shareRequests?.[c.id]?.status;l.append(i,document.createTextNode(c.name+(st?' · '+({accepted:'Accettato',pending:'In attesa',declined:'Rifiutato'}[st]||''):'')));people.append(l);}form.append(people);
 form.append(e('p','zp-note','I destinatari ricevono un invito in chat. Solo chi accetta riceverà gli avvisi di entrata e uscita. Per attivarli anche su un luogo già salvato, salvalo di nuovo e attendi la nuova accettazione. La richiesta non condivide l’indirizzo né la posizione GPS.'));
 const save=button('Salva e invia richieste',async()=>{const recipients=[...people.querySelectorAll('input:checked')].map(i=>i.value);if(!name.value.trim()||!point||!recipients.length)throw Error('Completa il luogo, seleziona la posizione e almeno un destinatario.');const address=street.value.trim()||city.value.trim()||cap.value.trim()?{street:street.value.trim(),city:city.value.trim(),postcode:cap.value.trim()}:null;save.disabled=true;try{await post('/api/presence/places/save',{id:p?.id,label:name.value,point,address,recipients,departureAlerts:true});await reload();toast('Luogo salvato. Le nuove richieste sono in chat.');}finally{save.disabled=false;}},'zp-primary');save.disabled=!settings.placesPremiumAvailable;form.append(save);
 if(p)form.append(button('Elimina luogo',async()=>{if(confirm('Eliminare il luogo e revocare tutti gli inviti?')){await post('/api/presence/places/delete',{id:p.id});await reload();}},'zp-btn zp-delete'));page.append(form);
}
const inviteBusy2110=new Set();
function inviteHtml(m){
 const i=m.placeInvite;if(!i)return '';
 const mine=m.from===current.me.id,pending=i.status==='pending',accepted=i.status==='accepted',declined=i.status==='declined';
 const words=pending?(mine?'Richiesta inviata · in attesa':'Risposta richiesta'):accepted?'Condivisione attiva':declined?'Condivisione non attiva':'Invito non più disponibile';
 const b=(label,decision,cls)=>'<button type="button" class="zp-invite-btn '+cls+'" data-zp-decision="'+decision+'" data-zp-message="'+escapeHtml(m.id)+'"'+(inviteBusy2110.has(i.id)?' disabled aria-busy="true"':'')+'>'+label+'</button>';
 const explanation=pending?(mine?'Il destinatario deve accettare prima di ricevere gli avvisi.':'Se accetti, riceverai gli avvisi di entrata e uscita autorizzati. Non condividi la tua posizione.'):accepted?(mine?'Il destinatario ha accettato gli avvisi.':'Riceverai gli avvisi quando il proprietario li attiva. Puoi revocare il consenso.'):declined?'Non riceverai avvisi da questo invito.':'La richiesta è scaduta o è stata sostituita.';
 return '<section class="zp-invite zp-invite-2110" data-state="'+(pending?'pending':accepted?'accepted':declined?'declined':'unavailable')+'"><div class="zp-invite-head"><span class="zp-invite-symbol" aria-hidden="true">⌖</span><strong>I miei luoghi</strong></div><span class="zp-invite-state" role="status">'+words+'</span><p>'+explanation+'</p>'+(!mine&&pending?'<div class="zp-invite-actions">'+b('Accetta avvisi','accepted','yes')+b('Rifiuta','declined','no')+'</div>':!mine&&accepted?b('Revoca consenso','declined','revoke'):'')+'</section>';
}
document.getElementById('chatMessages')?.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-zp-decision]');if(!b)return;
 ev.preventDefault();ev.stopPropagation();
 void action(async()=>{
  const m=chatHistory.messages.find(x=>x.id===b.dataset.zpMessage),i=m?.placeInvite;
  if(!i||m.from===current?.me?.id||inviteBusy2110.has(i.id))return;
  const decision=b.dataset.zpDecision;
  if(!['accepted','declined'].includes(decision)||!(i.status==='pending'||i.status==='accepted'&&decision==='declined'))return;
  const owner=current.me.id,room=chatHistory.room;
  inviteBusy2110.add(i.id);renderChatHistory();
  try{
   const result=await post('/api/presence/places/respond',{ownerId:i.ownerId,placeId:i.placeId,inviteId:i.id,decision});
   if(!result?.ok||!['accepted','declined'].includes(result.status))throw Error('Risposta non confermata dal server.');
   if(current?.me?.id!==owner||chatHistory.room!==room)return;
   for(const msg of chatHistory.messages)if(msg.placeInvite?.id===i.id)msg.placeInvite.status=result.status;
   toast(result.status==='accepted'?'Condivisione accettata.':'Consenso rifiutato o revocato.');
   try{await loadChat();}catch{}
  }finally{inviteBusy2110.delete(i.id);if(current?.me?.id===owner&&chatHistory.room===room)renderChatHistory();}
 });
});
window.ZyroPlaces={inviteHtml};

// Android releases build the actual places form locally. Keep its existing
// geocoding, map picker, GPS and save handlers; present a new card list over it.
let nativeBody=null,nativeObserver=null,nativeEpoch=0;
// The installed Android editor owns its save handler. Add the new consent
// field only to a save made through this visibly updated editor.
const nativeFetch=window.fetch.bind(window);
window.fetch=function(input,options){
 if(typeof input==='string'&&options?.method?.toUpperCase()==='POST'&&typeof options.body==='string'&&nativeBody?.isConnected&&nativeBody.querySelector('.zp-native-editor:not([hidden])')){
  const url=new URL(input,location.href);
  if(url.origin===location.origin&&url.pathname==='/api/presence/places/save'){
   try{const data=JSON.parse(options.body);options={...options,body:JSON.stringify({...data,departureAlerts:true})};}catch{}
  }
 }
 return nativeFetch(input,options);
};
function nativeRefresh(){
 const section=document.getElementById('zyroPlacesMode2034');
 const body=section?.querySelector('.zyro2034-body');if(!body)return;
 entry.hidden=true;
 if(nativeBody!==body){nativeObserver?.disconnect();nativeBody=body;nativeObserver=new MutationObserver(nativeDraw);nativeObserver.observe(body,{childList:true});}
 nativeDraw();
}
function nativeDraw(){
 const body=nativeBody;if(!body||body.querySelector(':scope > .zp-native-list')||!current?.me?.id)return;
 const rows=[...body.querySelectorAll(':scope > .zyro2034-place')];
 const children=[...body.children],presets=children.find(n=>n.classList.contains('zyro2034-presets'));
 // The locked/premium screen deliberately remains unchanged.
 if(!presets)return;
 const formStart=children.indexOf(presets),formNodes=children.slice(formStart);
 const list=e('div','zp-native-list'),editor=e('div','zp-native-editor'),form=e('div','zp-native-form');
 const originalActions=e('div','zp-native-original');originalActions.hidden=true;
 const top=e('h3','zp-list-title','I tuoi luoghi');top.append(e('span','zp-count',String(rows.length)));list.append(top);
 const formTitle=e('h3','zp-list-title','Aggiungi luogo'),deleteArea=e('div');
 const openForm=(original,remove,label)=>{
  list.hidden=true;editor.hidden=false;formTitle.textContent=label?'Modifica '+label:'Aggiungi luogo';deleteArea.replaceChildren();
  if(original)original.click();else form.querySelector('.zyro2034-presets')?.dispatchEvent(new Event('zyro:places-reset'));if(remove)deleteArea.append(button('Elimina luogo',()=>remove.click(),'zp-btn zp-delete'));
  editor.scrollIntoView({block:'start',behavior:'auto'});
 };
 editor.hidden=true;editor.append(formTitle,button('‹ I miei luoghi',()=>{editor.hidden=true;list.hidden=false;list.scrollIntoView({block:'start',behavior:'auto'});},'zp-back'),form,deleteArea);
 const cards=[];
 for(const row of rows){
  const label=row.querySelector('strong')?.textContent||'Luogo',k=kind(label);
  const oldButtons=[...row.querySelectorAll('button')],editButton=oldButtons.find(b=>b.textContent.trim()==='Modifica'),toggle=oldButtons.find(b=>/^(Sospendi|Riattiva) luogo$/.test(b.textContent.trim())),remove=oldButtons.find(b=>b.textContent.trim()==='Elimina');
  if(!editButton||!toggle)continue;
  const card=e('article','zp-card '+k),copy=e('div','zp-copy'),address=row.querySelector('small')?.textContent||'Posizione salvata';
  copy.append(e('strong','',label),e('div','',address));const people=e('small','zp-people','Verifica destinatari…');copy.append(people);
  const on=toggle.textContent.trim()==='Sospendi luogo',sw=button('',()=>{sw.disabled=true;toggle.click();},'zp-switch'+(on?' on':''));
  sw.setAttribute('role','switch');sw.setAttribute('aria-checked',String(on));sw.setAttribute('aria-label','Avvisi '+label);
  const more=button('›',()=>openForm(editButton,remove,label),'zp-more');more.setAttribute('aria-label','Modifica '+label);
  card.append(icon(k),copy,sw,more);list.append(card);cards.push({label,address,people});originalActions.append(row);
 }
 if(!rows.length)list.append(e('p','zp-note','Nessun luogo salvato. Aggiungi Casa, Scuola o Lavoro.'));
 list.append(button('+  Aggiungi luogo',()=>openForm(null,null,''),'zp-primary'),e('p','zp-note','I miei luoghi è disponibile con l’abbonamento unico Zyro 360. Solo i destinatari che accettano ricevono gli avvisi di entrata e uscita.'));
 for(const n of formNodes)form.append(n);
 // Keep the original confirmation, geocoding and map controls active.
 const save=[...form.querySelectorAll('button')].find(b=>['Salva luogo','Avvia luogo'].includes(b.textContent.trim()));
 if(save){if(save.textContent.trim()==='Salva luogo')save.textContent='Salva luogo e invia richieste';save.before(e('p','zp-note','Gli avvisi di entrata e uscita sono inviati solo ai destinatari che accettano.'));}
 const intro=children.find(n=>n.tagName==='P'&&/avvisi/.test(n.textContent));
 if(intro)intro.textContent='Gli avvisi richiedono posizione LIVE attiva e consenso dei destinatari.';
 body.append(list,editor,originalActions);
 const header=body.parentElement.querySelector('.zyro2034-detail-heading');
 if(header&&!header.classList.contains('zp-native-heading')){header.classList.add('zp-native-heading');header.replaceChildren(icon('pin'),(()=>{const t=e('div');t.append(e('h2','','I miei luoghi'),e('p','','Gestisci i tuoi luoghi e ricevi avvisi di entrata e uscita'));return t;})());}
 const seq=++nativeEpoch,id=current.me.id;
 void api('/api/presence/settings').then(data=>{
  if(seq!==nativeEpoch||current?.me?.id!==id||!list.isConnected)return;
  // Order corresponds to the server's original list and the native renderer.
  for(let i=0;i<cards.length;i++){
   const p=data.places?.[i],c=cards[i];if(!p||p.label!==c.label){c.people.textContent='Destinatari non verificati';continue;}
   const recipients=p.recipients||[],accepted=recipients.filter(x=>p.shareRequests?.[x]?.status==='accepted').length,waiting=recipients.filter(x=>!p.shareRequests?.[x]||p.shareRequests[x].status==='pending').length;
   c.people.textContent='Destinatari: '+accepted+(waiting?' · '+waiting+' da confermare':'');
  }
  // Existing native contacts remain selectable; indicate consent for the edited place.
 }).catch(()=>{for(const c of cards)c.people.textContent='Destinatari non verificati';});
}
new MutationObserver(records=>{
 if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.id==='zyroPlacesMode2034'||n.querySelector?.('#zyroPlacesMode2034')))))nativeRefresh();
 for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1&&n.matches?.('dialog.zyro2037-dialog')){
  const p=n.querySelector('p');if(p?.textContent.includes('Autorizzi gli amici selezionati'))p.textContent='Invia una richiesta in chat ai destinatari scelti. Solo chi accetta riceverà gli avvisi di entrata e uscita.';
 }
}).observe(document.body,{childList:true,subtree:true});
window.addEventListener('zyro:presence-state',nativeRefresh);
nativeRefresh();

function state(){const id=current?.me?.id||'';if(account!==id){account=id;settings=null;close();}entry.hidden=!current?.presenceAvailable||!!document.getElementById('zyroPlacesMode2034');if(entry.hidden)close();}
window.addEventListener('zyro:presence-state',state);
document.querySelector('.bottom-nav')?.addEventListener('click',()=>{if(!page.hidden)close();});
state();
})();