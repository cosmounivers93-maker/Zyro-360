(()=>{'use strict';
const modes=document.getElementById('modesView');
if(!modes||window.ZyroEnergyShare)return;
const card=document.getElementById('zyroEnergyCard')||document.createElement('section');card.id='zyroEnergyCard';
card.innerHTML='<button type="button" class="ze-card" aria-haspopup="dialog"><span class="ze-icon" aria-hidden="true"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="12" width="21" height="40" rx="6" fill="#effff9" stroke="#167a69" stroke-width="2"/><rect x="35" y="12" width="19" height="40" rx="6" fill="#b7e9dd" stroke="#167a69" stroke-width="2"/><circle cx="20" cy="33" r="6" fill="none" stroke="#25b99a" stroke-width="2"/><circle cx="44" cy="33" r="6" fill="none" stroke="#25b99a" stroke-width="2"/><path d="m34 19-12 16h10l-3 12 15-19H34z" fill="#75eb9d" stroke="#146e62" stroke-width="1.2"/></svg></span><span class="ze-label"><strong>Ricarica Wireless</strong><small>Energy Share · Condividi energia da vicino</small></span><span aria-hidden="true" class="ze-arrow">›</span></button>';
const weather=document.getElementById('zyroWeather'),nav=modes.querySelector('.zyro-modes-quicknav');
if(weather?.parentElement===modes)weather.after(card);else if(nav?.parentElement===modes)nav.after(card);else modes.append(card);
const dialog=document.createElement('dialog');dialog.id='zyroEnergyDialog';dialog.setAttribute('aria-labelledby','zeTitle');
dialog.innerHTML='<div class="ze-head"><div><small>ZYRO ENERGY SHARE</small><h2 id="zeTitle">Ricarica Wireless</h2></div><button type="button" class="ze-close" aria-label="Chiudi">×</button></div><div class="ze-art" aria-hidden="true"><svg viewBox="0 0 300 154" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="zePhone7" x2="1" y2="1"><stop stop-color="#f8fffd"/><stop offset="1" stop-color="#c3e8e4"/></linearGradient><linearGradient id="zePhoneB7" x2="1" y2="1"><stop stop-color="#e9fff7"/><stop offset="1" stop-color="#81cdbd"/></linearGradient><linearGradient id="zePower7" x2="1" y2="1"><stop stop-color="#b4ff9a"/><stop offset="1" stop-color="#27d3a0"/></linearGradient></defs><ellipse cx="150" cy="132" rx="113" ry="9" fill="#137e7525"/><g class="ze-left"><rect x="39" y="12" width="78" height="118" rx="15" fill="#478f88"/><rect x="34" y="9" width="78" height="118" rx="15" fill="url(#zePhone7)" stroke="#328a83" stroke-width="2"/><rect x="41" y="16" width="28" height="29" rx="8" fill="#cce8e7"/><g fill="#254b57" stroke="#8ec8c2" stroke-width="1.2"><circle cx="49" cy="24" r="5"/><circle cx="61" cy="35" r="5"/></g><circle cx="73" cy="76" r="25" fill="#7ee7c440" stroke="#80c6b7" stroke-width="2"/><circle cx="73" cy="76" r="19" fill="none" stroke="#1aa88c" stroke-width="2.5"/><path d="M66 76h14m-7-7v14" stroke="#128777" stroke-width="2.5" stroke-linecap="round"/><rect x="64" y="112" width="18" height="3" rx="1.5" fill="#91bab9"/></g><g class="ze-right"><rect x="194" y="12" width="78" height="118" rx="15" fill="#327e77"/><rect x="189" y="9" width="78" height="118" rx="15" fill="url(#zePhoneB7)" stroke="#328a83" stroke-width="2"/><rect x="196" y="16" width="28" height="29" rx="8" fill="#bce3d9"/><g fill="#254b57" stroke="#8ec8c2" stroke-width="1.2"><circle cx="204" cy="24" r="5"/><circle cx="216" cy="35" r="5"/></g><circle cx="228" cy="76" r="25" fill="#c8fae8" stroke="#77ccb6" stroke-width="2"/><circle cx="228" cy="76" r="19" fill="none" stroke="#18ab90" stroke-width="2.5"/><path d="m228 65-7 12h7l-2 10 10-14h-7z" fill="#107e70"/><rect x="219" y="112" width="18" height="3" rx="1.5" fill="#68a89f"/></g><g class="ze-pulse" fill="none" stroke-linecap="round"><circle cx="150" cy="73" r="35" stroke="#64e9b9" stroke-width="2" opacity=".35"/><circle cx="150" cy="73" r="26" stroke="#34cda5" stroke-width="2" opacity=".65"/><path class="ze-flow" d="M108 60Q150 32 192 60M108 91Q150 114 192 91" stroke="#1ccca0" stroke-width="3" stroke-dasharray="6 10"/></g><path d="m155 43-25 34h18l-7 27 33-41h-19z" fill="url(#zePower7)" stroke="#168a75" stroke-width="1.5" stroke-linejoin="round"/></svg><span>Illustrazione della ricarica inversa</span></div><div class="ze-roles" role="group" aria-label="Scegli il tuo ruolo"><button type="button" data-ze-role="receive" aria-pressed="true">Ricevi energia</button><button type="button" data-ze-role="give" aria-pressed="false">Condividi energia</button></div><p class="ze-guide"></p><button type="button" class="ze-settings">Apri impostazioni batteria ›</button><p class="ze-settings-status" role="status" aria-live="polite"></p><div class="ze-readout"><span>Batteria del tuo telefono</span><strong class="ze-level">—</strong><progress class="ze-meter" max="100" value="0" hidden></progress><p class="ze-state" role="status" aria-live="polite">Monitoraggio non avviato.</p></div><div class="ze-goal"><span id="zeGoalLabel">Obiettivo di ricarica</span><div class="ze-goal-options" role="group" aria-labelledby="zeGoalLabel"><button type="button" data-ze-goal="5" aria-pressed="false">+5%</button><button type="button" data-ze-goal="10" aria-pressed="true">+10%</button><button type="button" data-ze-goal="15" aria-pressed="false">+15%</button><button type="button" data-ze-goal="20" aria-pressed="false">+20%</button></div><small>Incremento della batteria in punti percentuali</small></div><p class="ze-result" role="status" aria-live="polite"></p><button type="button" class="ze-start">Avvia monitoraggio</button><button type="button" class="ze-stop" hidden>Termina monitoraggio</button><p class="ze-note">Occorrono due telefoni compatibili, a contatto sul retro. La ricarica inversa si attiva sul telefono donatore. Zyro monitora la batteria, ma non attiva o disattiva la ricarica e non ne verifica la sorgente. Se i telefoni si scaldano, separali.</p>';
// Keep the heading outside the scroll viewport so the illustration never paints behind it.
const energyScroll=document.createElement('div');energyScroll.className='ze-scroll';
const energyHeader=dialog.querySelector('.ze-head');
while(energyHeader.nextSibling)energyScroll.append(energyHeader.nextSibling);
dialog.append(energyScroll);
const energyLayout=document.createElement('style');energyLayout.id='zyroEnergyLayout14';
energyLayout.textContent=`
html body dialog#zyroEnergyDialog[open]{display:flex!important;flex-direction:column!important;overflow:hidden!important;min-height:0!important;}
html body dialog#zyroEnergyDialog[open]>.ze-head{position:relative!important;top:auto!important;inset:auto!important;z-index:auto!important;flex:0 0 auto!important;margin:0 0 12px!important;padding:0!important;}
html body dialog#zyroEnergyDialog[open]>.ze-scroll{display:block!important;position:relative!important;flex:1 1 auto!important;min-height:0!important;min-width:0!important;width:100%!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior-y:contain!important;scroll-behavior:auto!important;touch-action:pan-y pinch-zoom!important;padding:0 0 2px!important;}
html body dialog#zyroEnergyDialog[open]>.ze-scroll>.ze-art{margin-top:0!important;}
`;
document.head.append(energyLayout);
document.body.append(dialog);
const q=s=>dialog.querySelector(s), state=q('.ze-state'),level=q('.ze-level'),meter=q('.ze-meter'),result=q('.ze-result'),goal=q('.ze-goal'),start=q('.ze-start'),stop=q('.ze-stop');
let role='receive', battery=null, baseline=null, monitoring=false, generation=0,goalValue=10;
function showBattery(){
 if(!dialog.open||!battery)return;
 const n=Number(battery.level);if(!Number.isFinite(n)||n<0||n>1)return;
 const p=Math.round(n*100);level.textContent=p+'%';meter.hidden=false;meter.value=p;
 state.textContent=battery.charging?'Ricarica rilevata · sorgente non verificabile':role==='give'?'Ricarica inversa non verificabile da Zyro':'Nessuna ricarica rilevata';
 if(role==='give'&&p<=20)state.textContent='Batteria al 20% o meno: interrompi manualmente la condivisione.';
 if(!monitoring||baseline===null)return;
 const delta=p-baseline;
 if(role==='receive'){
  const target=Math.min(100,baseline+goalValue);
  result.textContent='Variazione misurata: '+(delta>=0?'+':'')+delta+' punti · obiettivo '+target+'%.';
  if(p>=target&&target>baseline){result.textContent+=' Obiettivo raggiunto: separa i telefoni o disattiva la ricarica inversa.';finish(false);}
 }else result.textContent='Variazione della tua batteria: '+(delta>=0?'+':'')+delta+' punti. Non indica quanta energia è arrivata al destinatario.';
}
function detach(){if(battery){battery.removeEventListener('levelchange',showBattery);battery.removeEventListener('chargingchange',showBattery);}battery=null;}
function setGoalDisabled(disabled){goal.querySelectorAll('[data-ze-goal]').forEach(b=>{b.disabled=disabled;});}
function finish(clear=true){monitoring=false;baseline=null;start.hidden=false;stop.hidden=true;setGoalDisabled(false);if(clear)result.textContent='';}
async function connect(){
 const seq=++generation;detach();level.textContent='—';meter.hidden=true;state.textContent='Lettura della batteria…';start.disabled=true;
 try{
  if(typeof navigator.getBattery!=='function')throw Error('unavailable');
  const b=await navigator.getBattery();if(seq!==generation||!dialog.open)return;
  battery=b;b.addEventListener('levelchange',showBattery);b.addEventListener('chargingchange',showBattery);start.disabled=false;showBattery();
 }catch{if(seq===generation&&dialog.open)state.textContent='Lettura batteria non disponibile su questo dispositivo. Puoi usare la guida e controllare la percentuale nelle impostazioni.';}
}
function setRole(next){
 role=next;finish();dialog.querySelectorAll('[data-ze-role]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.zeRole===role)));goal.hidden=role==='give';
 q('.ze-guide').textContent=role==='give'?'Apri le impostazioni batteria e attiva la ricarica wireless inversa, se disponibile. Appoggia i telefoni schiena contro schiena. Evita di condividere energia sotto il 20%.':'Il telefono ricevente deve supportare la ricarica wireless Qi. Sul telefono donatore attiva la ricarica inversa, poi allinea il retro dei due telefoni. La ricezione Qi di solito non richiede un interruttore.';
 showBattery();
}
function openAuthorized(next='receive'){
 if(dialog.open)return;
 q('.ze-settings-status').textContent='';
 setRole(next);dialog.showModal();q(".ze-close").focus({preventScroll:true});energyScroll.scrollTop=0;void connect();
}
q('.ze-close').onclick=()=>dialog.close();
goal.querySelectorAll('[data-ze-goal]').forEach(b=>b.onclick=()=>{if(monitoring)return;const value=Number(b.dataset.zeGoal);if(![5,10,15,20].includes(value))return;goalValue=value;goal.querySelectorAll('[data-ze-goal]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));});
dialog.addEventListener('close',()=>{++generation;detach();finish();q('.ze-settings-status').textContent='';});
dialog.querySelectorAll('[data-ze-role]').forEach(b=>b.onclick=()=>setRole(b.dataset.zeRole));
start.onclick=async()=>{if(!battery||accessPending)return;accessPending=true;try{if(!await verifyAccess()||!dialog.open||current?.me?.id!==accessOwner||!battery)return;}finally{accessPending=false;}const p=Math.round(battery.level*100);if(role==='give'&&p<=20){result.textContent='Batteria troppo bassa: non avviare la condivisione.';return;}if(role==='receive'&&p>=100){result.textContent='La batteria risulta già carica.';return;}baseline=p;monitoring=true;start.hidden=true;stop.hidden=false;setGoalDisabled(true);showBattery();};
stop.onclick=()=>{finish(false);result.textContent='Monitoraggio terminato. Se la ricarica inversa è attiva, spegnila manualmente.';};
let accessPending=false,accessOwner=null;
function entitled(){return current?.me?.features?.energyShare===true;}
function refreshAccess(){
 const me=current?.me,allowed=entitled(),known=typeof me?.features?.energyShare==='boolean';
 const label=card.querySelector('.ze-label small');
 const copy=allowed?'Energy Share · Condividi energia da vicino':known?'Inclusa nell’abbonamento unico · 2,99 €/mese':'Energy Share · Condividi energia da vicino';
 if(label.textContent!==copy)label.textContent=copy;
 if(card.dataset.zeLocked!==String(known&&!allowed))card.dataset.zeLocked=String(known&&!allowed);
 if(dialog.open&&(!allowed||me?.id!==accessOwner)){++generation;detach();finish();dialog.close();}
}
async function verifyAccess(){
 const owner=current?.me?.id;if(!owner)return false;
 try{const response=await api('/api/energy-share/access',{cache:'no-store'});return response.allowed===true&&current?.me?.id===owner;}
 catch(e){if(e.status===402&&current?.me?.id===owner){toast('Ricarica Wireless è inclusa nell’abbonamento unico da 2,99 €/mese.');showView('settings');openProfileSettings('premium');}else toast(e.message||'Verifica accesso non riuscita.',true);return false;}
}
card.querySelector('button').onclick=async e=>{e.stopPropagation();if(accessPending||dialog.open)return;accessPending=true;const owner=current?.me?.id;try{if(await verifyAccess()&&owner===current?.me?.id){accessOwner=owner;openAuthorized();}}finally{accessPending=false;}};
window.addEventListener('zyro:presence-state',refreshAccess);
refreshAccess();
q('.ze-settings').onclick=async()=>{
 const button=q('.ze-settings'),status=q('.ze-settings-status');
 if(accessPending)return;accessPending=true;try{if(!await verifyAccess()||!dialog.open||current?.me?.id!==accessOwner)return;}finally{accessPending=false;}
 const manual='Apri Impostazioni → Batteria e cerca Ricarica wireless inversa, Condivisione batteria o Wireless PowerShare. Se la voce manca, verifica la compatibilità del modello.';
 if(typeof zyroNativeRequest!=='function'||typeof window.ZyroNative?.postMessage!=='function'){status.textContent=manual;return;}
 button.disabled=true;
 try{
  const response=await zyroNativeRequest('energy-battery-settings');
  status.textContent=response.result==='battery-settings'?'Nelle impostazioni batteria cerca la ricarica wireless inversa. Se non è presente, verifica la compatibilità del modello.':'Cerca Batteria nelle impostazioni del telefono. '+manual;
 }catch{status.textContent='Il collegamento diretto richiede una versione Android di Zyro compatibile. '+manual;}
 finally{button.disabled=false;}
};
window.ZyroEnergyShare={cardHtml(){return '';}}; // Compatibility with older cached chat renderer.
document.addEventListener('visibilitychange',()=>{if(!dialog.open)return;if(document.hidden){++generation;detach();}else void (async()=>{if(await verifyAccess()&&dialog.open&&current?.me?.id===accessOwner)void connect();else if(dialog.open)dialog.close();})();});

// Match the visible navigation cards themselves, not version-specific CSS markers.
let layoutFrame=0,modeMenu=null,lastOrderedChildren=null;
const keys=new Map([['accompagnami','journey'],['i miei luoghi','places'],['batteria degli amici','friends'],['check-in','checkin'],['check in','checkin'],['pick pocket','pick'],['sos e destinatari','sos'],['sos rapido','rapid'],['sos shake','shake'],['sos back tap','backtap']]);
const norm=t=>String(t||'').replace(/[\s\u200b\u200c\u200d\ufeff]+/g,' ').trim().toLowerCase();
function visible(n){return n.getClientRects().length>0&&getComputedStyle(n).visibility!=='hidden';}
function findMenu(preferred){
 // The SOS decorator already identifies the actual installed menu. Reuse
 // its parent and card accent markers instead of trying to infer its layout.
 if(preferred&&modes.contains(preferred)){
  const g=new Map();
  const colors={blue:'pick',violet:'journey',mint:'checkin',green:'friends',amber:'places'};
  const sosKeys=['sos','rapid','shake','backtap'];
  for(const n of preferred.children){
   if(n===card||n.id==='zyroWeather')continue;
   const kind=n.dataset?.zyroSosKind,accent=n.dataset?.zyroModeNeon;
   let key=kind!==undefined?sosKeys[Number(kind)]:colors[accent];
   if(!key){
    const walk=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let leaf;
    while((leaf=walk.nextNode())){key=keys.get(norm(leaf.nodeValue));if(key)break;}
   }
   if(key&&!g.has(key))g.set(key,n);
  }
  if(g.has('journey')&&g.has('places')&&g.has('friends'))return {parent:preferred,g};
 }
 const groups=new Map(),walk=document.createTreeWalker(modes,NodeFilter.SHOW_TEXT);let leaf;
 while((leaf=walk.nextNode())){
  const k=keys.get(norm(leaf.nodeValue));if(!k||!leaf.parentElement)continue;
  for(let n=leaf.parentElement;n&&n!==modes;n=n.parentElement){
   const p=n.parentElement;if(!p||!modes.contains(p))break;
   if(!visible(n)||n.querySelector('input,textarea,select,form')||norm(n.textContent).length>300)continue;
   // Nested decorative controls must not exclude an otherwise valid card. Reject only containers with multiple mode titles below.
   let g=groups.get(p);if(!g)groups.set(p,g=new Map());
   if(!g.has(k))g.set(k,n);
  }
 }
 let best=null,score=-1;
 for(const [parent,g] of groups){
  if(!g.has('journey')||!g.has('places')||!g.has('friends'))continue;
  if(new Set(g.values()).size!==g.size)continue;
  if(g.size>score){best={parent,g};score=g.size;}
 }
 return best;
}
function reorderModes(preferred){
 layoutFrame=0;
 if(modes.hidden||modes.classList.contains('hidden')||modes.hasAttribute('data-zw-detail')||modes.classList.contains('zp-open'))return;
 if(modeMenu&&modes.contains(modeMenu)&&lastOrderedChildren&&modeMenu.children.length===lastOrderedChildren.length&&lastOrderedChildren.every((n,i)=>modeMenu.children[i]===n)&&!modes.hasAttribute('data-zw-other-mode')&&!card.hidden)return;
 const found=findMenu(preferred?.nodeType===1?preferred:modeMenu||(typeof window!=='undefined'?window.ZyroModesMenuParent:null));if(!found){
  // Older builds may put the weather entry outside the generated card list.
  // Keep the new feature accessible there until the real list is mounted.
  const w=document.getElementById('zyroWeather')||weather;
  if(w?.isConnected&&visible(w)&&!modes.hasAttribute('data-zw-other-mode')&&w.nextElementSibling!==card)w.after(card);
  return;
 }
 const {parent:menu,g}=found;modeMenu=menu;
 // A visible list is stronger evidence than stale native back-button markers.
 modes.removeAttribute('data-zw-other-mode');
 const w=document.getElementById('zyroWeather')||weather;
 const journey=g.get('journey'),places=g.get('places'),friends=g.get('friends');
 const all=[...menu.children].filter(n=>[...g.values()].includes(n));
 const first=all[0];if(!first)return;
 if(w&&w!==first.previousElementSibling)menu.insertBefore(w,first);
 if(journey.nextElementSibling!==places)journey.after(places);
 const last=[...menu.children].filter(n=>n!==friends&&[...g.values()].includes(n)).at(-1)||places;
 if(last.nextElementSibling!==card)last.after(card);
 if(card.nextElementSibling!==friends)card.after(friends);
 // Some Android layouts use explicit flex/grid order. Synchronize visual and DOM order.
 const ordered=[...menu.children];
 for(let k=0;k<ordered.length;k++){const n=ordered[k];if(n.style.getPropertyValue('order')!==String(k)||n.style.getPropertyPriority('order')!=='important')n.style.setProperty('order',String(k),'important');}
 card.hidden=false;card.removeAttribute('aria-hidden');card.classList.remove('hidden');
 modes.dataset.zyroEnergyMenu='ready';
 lastOrderedChildren=Array.from(menu.children);
}
function scheduleModeOrder(){if(!layoutFrame&&!modes.classList.contains('hidden'))layoutFrame=requestAnimationFrame(reorderModes);}
new MutationObserver(records=>{
 if(records.some(r=>r.target===modes||r.target===modeMenu||r.type==='childList'&&(!modeMenu||!modes.contains(modeMenu))&&[...r.addedNodes].some(n=>n.nodeType===1)))scheduleModeOrder();
}).observe(modes,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','data-zw-detail','data-zw-other-mode']});
modes.addEventListener('zyro:weather-closed',()=>{lastOrderedChildren=null;scheduleModeOrder();});
// Structural mutations and mode visibility already schedule layout. Never rescan on ordinary taps.
window.addEventListener('zyro:presence-state',()=>{if(!modeMenu||!modes.contains(modeMenu))scheduleModeOrder();});
window.ZyroEnergyShare.mountMenu=reorderModes;
scheduleModeOrder();
})();