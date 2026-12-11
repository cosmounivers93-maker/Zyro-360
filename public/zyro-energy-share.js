(()=>{'use strict';
const modes=document.getElementById('modesView'),conversation=document.getElementById('chatConversation');
if(!modes||!conversation||window.ZyroEnergyShare)return;
const request='🔋 Puoi aiutarmi a ricaricare il telefono tramite ricarica wireless inversa? Dobbiamo essere vicini e avere telefoni compatibili.';
const accept='⚡ Accetto la richiesta di ricarica wireless. Avviciniamo i telefoni e attiviamo la ricarica inversa sul dispositivo compatibile.';
const decline='🔋 Non posso condividere energia in questo momento.';
const card=document.getElementById('zyroEnergyCard')||document.createElement('section');card.id='zyroEnergyCard';
card.innerHTML='<button type="button" class="ze-card" aria-haspopup="dialog"><span class="ze-icon" aria-hidden="true"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="12" width="21" height="40" rx="6" fill="#ecffd7" stroke="#438d20" stroke-width="2"/><rect x="35" y="12" width="19" height="40" rx="6" fill="#c6ff87" stroke="#438d20" stroke-width="2"/><circle cx="20" cy="33" r="6" fill="none" stroke="#6cca20" stroke-width="2"/><circle cx="44" cy="33" r="6" fill="none" stroke="#6cca20" stroke-width="2"/><path d="m34 19-12 16h10l-3 12 15-19H34z" fill="#72f000" stroke="#347b1c" stroke-width="1.2"/></svg></span><span class="ze-label"><strong>Ricarica Wireless</strong><small>Energy Share · Condividi energia da vicino</small></span><span aria-hidden="true" class="ze-arrow">›</span></button>';
const weather=document.getElementById('zyroWeather'),nav=modes.querySelector('.zyro-modes-quicknav');
if(weather?.parentElement===modes)weather.after(card);else if(nav?.parentElement===modes)nav.after(card);else modes.append(card);
const dialog=document.createElement('dialog');dialog.id='zyroEnergyDialog';dialog.setAttribute('aria-labelledby','zeTitle');
dialog.innerHTML='<div class="ze-head"><div><small>ZYRO ENERGY SHARE</small><h2 id="zeTitle">Ricarica Wireless</h2></div><button type="button" class="ze-close" aria-label="Chiudi">×</button></div><div class="ze-art" aria-hidden="true"><svg viewBox="0 0 300 154" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="zePhone7" x2="1" y2="1"><stop stop-color="#f9fff1"/><stop offset="1" stop-color="#c5efaa"/></linearGradient><linearGradient id="zePhoneB7" x2="1" y2="1"><stop stop-color="#eaffc7"/><stop offset="1" stop-color="#9cdb67"/></linearGradient><linearGradient id="zePower7" x2="1" y2="1"><stop stop-color="#baff48"/><stop offset="1" stop-color="#51e300"/></linearGradient></defs><ellipse cx="150" cy="132" rx="113" ry="9" fill="#589a3430"/><g class="ze-left"><rect x="39" y="12" width="78" height="118" rx="15" fill="#539337"/><rect x="34" y="9" width="78" height="118" rx="15" fill="url(#zePhone7)" stroke="#4f9232" stroke-width="2"/><rect x="41" y="16" width="28" height="29" rx="8" fill="#d0e9c2"/><g fill="#28563a" stroke="#8dbd77" stroke-width="1.2"><circle cx="49" cy="24" r="5"/><circle cx="61" cy="35" r="5"/></g><circle cx="73" cy="76" r="25" fill="#b9ef9140" stroke="#83bb64" stroke-width="2"/><circle cx="73" cy="76" r="19" fill="none" stroke="#56a832" stroke-width="2.5"/><path d="M66 76h14m-7-7v14" stroke="#468c2c" stroke-width="2.5" stroke-linecap="round"/><rect x="64" y="112" width="18" height="3" rx="1.5" fill="#91b482"/></g><g class="ze-right"><rect x="194" y="12" width="78" height="118" rx="15" fill="#518b32"/><rect x="189" y="9" width="78" height="118" rx="15" fill="url(#zePhoneB7)" stroke="#4f9232" stroke-width="2"/><rect x="196" y="16" width="28" height="29" rx="8" fill="#c8e9a5"/><g fill="#28563a" stroke="#8dbd77" stroke-width="1.2"><circle cx="204" cy="24" r="5"/><circle cx="216" cy="35" r="5"/></g><circle cx="228" cy="76" r="25" fill="#d6ffb0" stroke="#85c454" stroke-width="2"/><circle cx="228" cy="76" r="19" fill="none" stroke="#54a72e" stroke-width="2.5"/><path d="m228 65-7 12h7l-2 10 10-14h-7z" fill="#409322"/><rect x="219" y="112" width="18" height="3" rx="1.5" fill="#6ca349"/></g><g class="ze-pulse" fill="none" stroke-linecap="round"><circle cx="150" cy="73" r="35" stroke="#72e629" stroke-width="2" opacity=".35"/><circle cx="150" cy="73" r="26" stroke="#61d300" stroke-width="2" opacity=".65"/><path class="ze-flow" d="M108 60Q150 32 192 60M108 91Q150 114 192 91" stroke="#63d700" stroke-width="3" stroke-dasharray="6 10"/></g><path d="m155 43-25 34h18l-7 27 33-41h-19z" fill="url(#zePower7)" stroke="#398b1b" stroke-width="1.5" stroke-linejoin="round"/></svg><span>Illustrazione della ricarica inversa</span></div><div class="ze-roles" role="group" aria-label="Scegli il tuo ruolo"><button type="button" data-ze-role="receive" aria-pressed="true">Ricevi energia</button><button type="button" data-ze-role="give" aria-pressed="false">Condividi energia</button></div><p class="ze-guide"></p><div class="ze-readout"><span>Batteria del tuo telefono</span><strong class="ze-level">—</strong><progress class="ze-meter" max="100" value="0" hidden></progress><p class="ze-state" role="status" aria-live="polite">Monitoraggio non avviato.</p></div><label class="ze-goal">Obiettivo di ricarica (punti percentuali)<select><option value="5">+5%</option><option value="10" selected>+10%</option><option value="15">+15%</option><option value="20">+20%</option></select></label><p class="ze-result" role="status" aria-live="polite"></p><button type="button" class="ze-start">Avvia monitoraggio</button><button type="button" class="ze-stop" hidden>Termina monitoraggio</button><p class="ze-note">La funzione richiede due telefoni vicini: uno con ricarica wireless inversa e uno con ricezione wireless. Attiva la funzione nelle impostazioni del produttore. Zyro non accende, spegne o identifica automaticamente la sorgente della ricarica. Se i telefoni si scaldano, separali.</p><div class="ze-chat-actions" hidden><button type="button" data-ze-send="request">Invia richiesta in chat</button><button type="button" data-ze-send="accept" hidden>Accetta e avvisa il contatto</button><button type="button" data-ze-send="decline" hidden>Rifiuta richiesta</button></div>';
document.body.append(dialog);
const q=s=>dialog.querySelector(s), state=q('.ze-state'),level=q('.ze-level'),meter=q('.ze-meter'),result=q('.ze-result'),goal=q('.ze-goal'),start=q('.ze-start'),stop=q('.ze-stop');
let role='receive', battery=null, baseline=null, monitoring=false, generation=0, contextRoom=null, contextOwner=null,busy=false;
const validRoom=()=>!!contextRoom&&chatRoom===contextRoom&&current?.me?.id===contextOwner&&contextRoom.type!=='circle';
function showBattery(){
 if(!dialog.open||!battery)return;
 const n=Number(battery.level);if(!Number.isFinite(n)||n<0||n>1)return;
 const p=Math.round(n*100);level.textContent=p+'%';meter.hidden=false;meter.value=p;
 state.textContent=battery.charging?'Ricarica rilevata · sorgente non verificabile':role==='give'?'Ricarica inversa non verificabile da Zyro':'Nessuna ricarica rilevata';
 if(role==='give'&&p<=20)state.textContent='Batteria al 20% o meno: interrompi manualmente la condivisione.';
 if(!monitoring||baseline===null)return;
 const delta=p-baseline;
 if(role==='receive'){
  const target=Math.min(100,baseline+Number(goal.querySelector('select').value));
  result.textContent='Variazione misurata: '+(delta>=0?'+':'')+delta+' punti · obiettivo '+target+'%.';
  if(p>=target&&target>baseline){result.textContent+=' Obiettivo raggiunto: separa i telefoni o disattiva la ricarica inversa.';finish(false);}
 }else result.textContent='Variazione della tua batteria: '+(delta>=0?'+':'')+delta+' punti. Non indica quanta energia è arrivata al destinatario.';
}
function detach(){if(battery){battery.removeEventListener('levelchange',showBattery);battery.removeEventListener('chargingchange',showBattery);}battery=null;}
function finish(clear=true){monitoring=false;baseline=null;start.hidden=false;stop.hidden=true;goal.querySelector('select').disabled=false;if(clear)result.textContent='';}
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
 q('.ze-guide').textContent=role==='give'?'Verifica che il tuo modello supporti la ricarica inversa. Attivala nelle impostazioni rapide o in Batteria, poi appoggia i telefoni schiena contro schiena. Evita di condividere energia sotto il 20%.':'Verifica che il tuo telefono supporti la ricarica wireless Qi. Chiedi all’altra persona di attivare la ricarica inversa, poi allinea il retro dei due telefoni e controlla che Android segnali la ricarica.';
 showBattery();
}
function open(next='receive',fromChat=false,incoming=false){
 if(dialog.open)return;
 contextRoom=fromChat?chatRoom:null;contextOwner=fromChat?current?.me?.id:null;
 const actions=q('.ze-chat-actions');actions.hidden=!validRoom();q('[data-ze-send="request"]').hidden=incoming;q('[data-ze-send="accept"]').hidden=!incoming;q('[data-ze-send="decline"]').hidden=!incoming;
 setRole(next);dialog.showModal();void connect();
}
q('.ze-close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{++generation;detach();finish();contextRoom=null;contextOwner=null;});
dialog.querySelectorAll('[data-ze-role]').forEach(b=>b.onclick=()=>setRole(b.dataset.zeRole));
start.onclick=()=>{if(!battery)return;const p=Math.round(battery.level*100);if(role==='give'&&p<=20){result.textContent='Batteria troppo bassa: non avviare la condivisione.';return;}if(role==='receive'&&p>=100){result.textContent='La batteria risulta già carica.';return;}baseline=p;monitoring=true;start.hidden=true;stop.hidden=false;goal.querySelector('select').disabled=true;showBattery();};
stop.onclick=()=>{finish(false);result.textContent='Monitoraggio terminato. Se la ricarica inversa è attiva, spegnila manualmente.';};
card.querySelector('button').onclick=e=>{e.stopPropagation();open();};
const quick=conversation.querySelector('.quick-messages');
if(quick){
 const old=[...quick.querySelectorAll('button')].find(b=>/carica.*batteria/i.test(b.textContent));
 const btn=old||document.createElement('button');btn.type='button';btn.id='zeQuickCharge';btn.textContent='🔋 Carica batteria';btn.removeAttribute('data-quick');if(!old)quick.append(btn);
 btn.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();if(chatRoom?.type==='circle'){toast('Apri una chat privata per chiedere energia.',true);return;}open('receive',true);},true);
}
dialog.querySelectorAll('[data-ze-send]').forEach(btn=>btn.onclick=async()=>{
 if(busy||!validRoom())return;busy=true;const buttons=[...dialog.querySelectorAll('[data-ze-send]')];buttons.forEach(b=>b.disabled=true);
 const kind=btn.dataset.zeSend;
 try{await sendChat(kind==='request'?request:kind==='accept'?accept:decline,null,true);if(dialog.open&&validRoom()){toast('Messaggio inviato');if(kind==='decline')dialog.close();else{q('.ze-chat-actions').hidden=true;if(kind==='accept')setRole('give');}}}
 catch(e){toast(e?.message||'Invio non riuscito.',true);}finally{busy=false;buttons.forEach(b=>b.disabled=false);}
});
window.ZyroEnergyShare={cardHtml(m){return m?.text===request&&m.from!==current?.me?.id&&chatRoom?.type!=='circle'?'<button type="button" class="ze-incoming" data-ze-incoming>⚡ Apri richiesta ricarica</button>':'';}};
conversation.addEventListener('click',e=>{if(e.target.closest('[data-ze-incoming]')&&chatRoom&&chatRoom.type!=='circle')open('give',true,true);});
document.addEventListener('visibilitychange',()=>{if(!dialog.open)return;if(document.hidden){++generation;detach();}else void connect();});

// Match the visible navigation cards themselves, not version-specific CSS markers.
let layoutFrame=0,modeMenu=null;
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
}
function scheduleModeOrder(){if(!layoutFrame&&!modes.classList.contains('hidden'))layoutFrame=requestAnimationFrame(reorderModes);}
new MutationObserver(records=>{
 if(records.some(r=>r.target===modes||r.target===modeMenu||r.type==='childList'&&(!modeMenu||!modes.contains(modeMenu))&&[...r.addedNodes].some(n=>n.nodeType===1)))scheduleModeOrder();
}).observe(modes,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','data-zw-detail','data-zw-other-mode']});
modes.addEventListener('zyro:weather-closed',scheduleModeOrder);
document.addEventListener('click',e=>{if(e.target.closest?.('.bottom-nav .nav-item')||e.target.closest?.('#modesView'))scheduleModeOrder();},true);
window.addEventListener('zyro:presence-state',()=>{if(!modeMenu||!modes.contains(modeMenu))scheduleModeOrder();});
window.ZyroEnergyShare.mountMenu=reorderModes;
scheduleModeOrder();
})();