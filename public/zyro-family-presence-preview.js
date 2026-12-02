/* Preview: opt-in presence. Disabled unless the server explicitly enables it. */
(function(){
'use strict';
const by=id=>document.getElementById(id);
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
const btn=(txt,fn)=>{const n=el('button',txt,'mini-btn');n.type='button';n.onclick=()=>void action(fn);return n;};
let owner='',settings=null,pending=false,lastReport=0,point=null;
const panel=el('details',undefined,'zyro-presence-panel');panel.id='zyroFamilyPresence';
const summary=el('summary','Itinerari e batteria');const body=el('div',undefined,'zyro-presence-body');panel.append(summary,body);panel.hidden=true;
by('journeyPanel')?.append(panel);
const label=el('small',undefined,'zyro-presence-battery');label.id='zyroPresenceChatBattery';label.hidden=true;
const reminder=btn('Ricarica il telefono',async()=>{if(!chatRoom||chatRoom.type!=='direct'||!freshBattery())return;await sendChat('Ricordati di ricaricare il telefono 🔋',null);});reminder.id='zyroBatteryReminder';reminder.hidden=true;
function freshBattery(){
 const value=chatRoom?.type==='direct'?uniqueContacts().find(c=>c.id===chatRoom.id)?.battery:null;
 return value&&Number.isInteger(value.level)&&Date.now()-value.updatedAt<=900000?value:null;
}
function renderChat(){
 const target=by('chatTitle')?.parentElement;if(target&&!target.contains(label))target.append(label,reminder);
 const b=current?.presenceAvailable?freshBattery():null;
 label.hidden=!b;reminder.hidden=!b;
 if(b){label.textContent='Batteria '+b.level+'%'+(b.charging?' · In carica':'');label.title='Aggiornata alle '+new Date(b.updatedAt).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});}
}
function contacts(selected=[]){
 const box=el('fieldset');box.append(el('legend','Amici autorizzati'));
 for(const c of uniqueContacts()){
  const l=el('label');const i=el('input');i.type='checkbox';i.value=c.id;i.checked=selected.includes(c.id);l.append(i,document.createTextNode(' '+c.name));box.append(l);
 }
 return {box,ids:()=>Array.from(box.querySelectorAll('input:checked')).map(x=>x.value)};
}
async function load(){
 if(!current?.presenceAvailable||pending)return;
 const id=current.me.id;pending=true;
 try{const data=await api('/api/presence/settings');if(current?.me?.id!==id)return;settings=data;owner=id;draw();}
 finally{pending=false;}
}
async function reportBattery(){
 if(!current?.presenceAvailable||settings?.batterySharing?.enabled!==true||owner!==current.me.id||document.hidden||Date.now()-lastReport<60000)return;
 lastReport=Date.now();
 try{
  const result=await zyroNativeRequest('presence-battery-get');
  if(current?.me?.id!==owner||!settings.batterySharing.enabled)return;
  if(Number.isInteger(result.level)&&typeof result.charging==='boolean')await post('/api/presence/battery',{level:result.level,charging:result.charging});
 }catch{/* No fabricated percentage if Android is unavailable. */}
}
function draw(){
 if(!settings)return;body.replaceChildren();
 body.append(el('h3','Condivisione batteria'),el('p','Solo gli amici selezionati vedono la percentuale. Puoi interrompere la condivisione in qualsiasi momento.'));
 const battery=contacts(settings.batterySharing?.recipients||[]);body.append(battery.box);
 body.append(btn(settings.batterySharing?.enabled?'Aggiorna destinatari batteria':'Attiva condivisione batteria',async()=>{
  if(!battery.ids().length)throw Error('Seleziona almeno un amico.');
  await post('/api/presence/battery/settings',{enabled:true,recipients:battery.ids()});
  try{await zyroNativeRequest('presence-battery-set',{enabled:true});}catch{}
  lastReport=0;await load();await reportBattery();
 }));
 if(settings.batterySharing?.enabled)body.append(btn('Disattiva condivisione batteria',async()=>{await post('/api/presence/battery/settings',{enabled:false});try{await zyroNativeRequest('presence-battery-set',{enabled:false});}catch{}await load();}));
 body.append(el('h3','I miei luoghi'),el('p','Salva Casa, Scuola, Lavoro o un altro luogo. Gli amici selezionati ricevono un avviso al tuo arrivo. Serve posizione LIVE attiva; puoi sospendere gli avvisi senza cancellare i luoghi.'));
 body.append(btn(settings.arrivalSharingEnabled?'Sospendi avvisi di arrivo':'Attiva avvisi di arrivo',async()=>{await post('/api/presence/arrivals/settings',{enabled:!settings.arrivalSharingEnabled});await load();}));
 for(const p of settings.places||[]){
  const row=el('div',undefined,'zyro-presence-place');row.append(el('strong',p.label),el('small',p.lastArrivalAt?'Ultimo arrivo: '+new Date(p.lastArrivalAt).toLocaleString('it-IT'):'Nessun arrivo registrato'),btn('Elimina',async()=>{if(confirm('Eliminare '+p.label+'?')){await post('/api/presence/places/delete',{id:p.id});await load();}}));body.append(row);
 }
 const name=el('input');name.placeholder='Casa, Scuola, Lavoro…';name.maxLength=45;
 const address=el('input');address.placeholder='Cerca indirizzo o città';address.maxLength=160;
 const status=el('p','Nessuna posizione selezionata');status.setAttribute('role','status');
 const results=el('div');point=null;const people=contacts();
 body.append(name,address,btn('Cerca luogo',async()=>{
  const q=address.value.trim();if(q.length<3)throw Error('Scrivi almeno tre caratteri.');
  if(!confirm('Inviare l’indirizzo al servizio di ricerca Android?'))return;
  results.replaceChildren();const a=await zyroNativeRequest('route-geocode',{query:q});
  for(const p of a.results||[])if(Number.isFinite(p.lat)&&Number.isFinite(p.lon))results.append(btn(String(p.label||q),async()=>{point={lat:p.lat,lon:p.lon};status.textContent='Selezionato: '+String(p.label||q);results.replaceChildren();}));
  if(!results.children.length)status.textContent='Nessun risultato.';
 }),results,btn('Usa posizione attuale',async()=>{
  const p=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,maximumAge:0,timeout:15000}));
  if(p.coords.accuracy>50)throw Error('Posizione poco precisa. Riprova all’aperto.');
  point={lat:p.coords.latitude,lon:p.coords.longitude};status.textContent='Posizione attuale selezionata.';
 }),status,people.box,btn('Salva luogo e destinatari',async()=>{
  if(!name.value.trim()||!point||!people.ids().length)throw Error('Completa nome, luogo e destinatari.');
  if(!confirm('Salvare questo luogo e inviare avvisi di arrivo agli amici scelti quando attivi il monitoraggio?'))return;
  await post('/api/presence/places/save',{label:name.value,point,recipients:people.ids()});await load();
 }));
}
function state(){
 const id=current?.me?.id||'';
 if(id!==owner){settings=null;owner=id;lastReport=0;body.replaceChildren();}
 panel.hidden=!current?.presenceAvailable;renderChat();
 if(!panel.hidden&&panel.open&&!settings)void load().catch(e=>{body.textContent=e.message;});
}
panel.addEventListener('toggle',()=>{if(panel.open)void load().catch(e=>{body.textContent=e.message;});});
window.addEventListener('zyro:presence-state',state);
new MutationObserver(renderChat).observe(by('chatConversation'),{attributes:true,attributeFilter:['class']});
new MutationObserver(renderChat).observe(by('chatTitle'),{childList:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){state();void reportBattery();}});
setInterval(()=>{state();if(current?.presenceAvailable&&settings?.batterySharing?.enabled)void reportBattery();},60000);
state();
})();
