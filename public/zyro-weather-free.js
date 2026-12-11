(()=>{'use strict';
const modes=document.getElementById('modesView');if(!modes||document.getElementById('zyroWeather'))return;
const section=document.createElement('section');section.id='zyroWeather';
section.innerHTML=`<button type="button" class="zw-back" hidden>‹ Tutte le modalità</button><details class="zw-shell"><summary><span class="zw-mini" aria-hidden="true"><svg viewBox="0 0 64 64" width="48" height="48"><g class="zw-mini-sun"><circle cx="27" cy="24" r="13" fill="#ffc85b"/><g stroke="#e9a73b" stroke-width="2.8" stroke-linecap="round"><path d="M27 5v4M27 39v4M8 24h4M42 24h4M14 11l3 3M37 34l3 3M14 37l3-3M37 14l3-3"/></g></g><path class="zw-mini-cloud" d="M23 51a9 9 0 1 1 2-18 12 12 0 0 1 22 2 8 8 0 1 1 4 16Z" fill="#f8fcff" stroke="#90bad8" stroke-width="1.5"/></svg></span><span><b>Meteo – Che tempo fa?</b><small>Previsioni e avvisi meteo</small></span><span class="zw-free">Gratis</span></summary>
<div class="zw-content"><div class="zw-hero" data-sky="clear"><div class="zw-art" aria-hidden="true"><svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><g class="zw-sun"><g class="zw-rays" stroke="#ffe0a2" stroke-width="5" stroke-linecap="round"><path d="M110 8v14M110 102v14M56 62h14M150 62h14M72 24l10 10M138 90l10 10M72 100l10-10M138 34l10-10"/></g><circle cx="110" cy="62" r="32" fill="#ffda75"/></g><g class="zw-moon"><path d="M128 17a45 45 0 1 0 39 69A45 45 0 0 1 128 17" fill="#fff3bd"/><g fill="#fff"><circle cx="45" cy="30" r="2"/><circle cx="177" cy="30" r="3"/><circle cx="170" cy="56" r="2"/><circle cx="58" cy="70" r="2"/></g></g><g class="zw-cloud" fill="#eaf7ff"><path d="M48 91a23 23 0 0 1 3-46 34 34 0 0 1 64-7 30 30 0 0 1 48 18 18 18 0 0 1-3 35Z"/><path opacity=".6" d="M93 105a16 16 0 0 1 1-31 23 23 0 0 1 42-7 22 22 0 0 1 34 13 13 13 0 0 1-3 25Z"/></g><g class="zw-rain" stroke="#75dcff" stroke-width="4" stroke-linecap="round"><path d="m75 102-8 15m30-15-8 15m30-15-8 15m30-15-8 15m30-15-8 15"/></g><g class="zw-snow" fill="#fff"><circle cx="75" cy="110" r="4"/><circle cx="100" cy="121" r="4"/><circle cx="130" cy="108" r="4"/><circle cx="155" cy="123" r="4"/></g><path class="zw-lightning" d="m116 87-18 25h15l-9 24 30-34h-17l10-15Z" fill="#ffdc72"/><g class="zw-fog" stroke="#edf9ff" stroke-width="7" stroke-linecap="round"><path d="M40 77h140M54 95h112M37 114h144"/></g></svg></div><div class="zw-place">Scegli una località</div><div class="zw-temp">—°</div><div class="zw-condition">Scopri le previsioni</div><div class="zw-metrics"></div></div>
<button type="button" class="zw-btn zw-locate">⌖ Usa posizione attuale</button>
<form class="zw-search"><label for="zwCity">Cerca un’altra città</label><div><input id="zwCity" maxlength="100" placeholder="Es. Roma" required><button type="submit" class="zw-btn">Cerca</button></div></form><div class="zw-results"></div>
<p class="zw-status" role="status" aria-live="polite"></p><div class="zw-risk" hidden></div>
<div class="zw-forecast" hidden><h3>Prossime ore</h3><div class="zw-hours"></div><h3>Prossimi 7 giorni</h3><div class="zw-days"></div><small>Orari mostrati nel fuso del dispositivo. Valori previsionali, non osservazioni in tempo reale.</small></div>
<div class="zw-alerts"><h3>Avvisi temporali</h3><p>Ricevi notifiche gratuite per una località confermata, anche quando l’app è chiusa, se le notifiche sono attive. Non segue automaticamente i tuoi spostamenti.</p><button type="button" class="zw-btn zw-enable" disabled>Attiva avvisi per questa località</button><button type="button" class="zw-btn zw-disable" hidden>Disattiva avvisi</button><p class="zw-alert-state" role="status"></p></div>
<small class="zw-credit">Dati previsionali: <a href="https://www.met.no/" target="_blank" rel="noopener noreferrer">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Rielaborazione Zyro 360. Ricerca città: <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">GeoNames</a> (CC BY 4.0), archivio locale rielaborato. Il meteo non sostituisce le allerte ufficiali. Le coordinate arrotondate sono inviate al fornitore meteo; possono essere memorizzate nella cache temporanea delle previsioni; sono associate al tuo account solo per gli avvisi attivati.</small></div></details>`;
const nav=modes.querySelector('.zyro-modes-quicknav');if(nav?.parentElement===modes)nav.after(section);else modes.append(section);
const $=s=>section.querySelector(s),details=$('details'),status=$('.zw-status'),results=$('.zw-results'),enable=$('.zw-enable'),disable=$('.zw-disable'),alertState=$('.zw-alert-state');
const back=$('.zw-back'),summary=details.querySelector('summary');
let ownDetail=false,modeBack=null,modeFrame=0;
// Older installed Android builds implement the mode selector outside this module.
// Recognize the visible "Tutte le modalità" control, excluding our own back button.
function isModeBack(node){
 return !section.contains(node)&&/^tutte le modalit[àa]$/i.test((node.textContent||'').trim().replace(/^[\s‹«←❮⟵<]+/u,'').trim());
}
function visibleModeBack(){
 if(!modeBack?.isConnected||!modes.contains(modeBack)){
  modeBack=[...modes.querySelectorAll('button,a,[role="button"]')].find(isModeBack)||null;
 }
 if(!modeBack)return false;
 // A visible generated menu takes precedence over a stale back control.
 const menu=window.ZyroModesMenuParent;
 const first=menu?.querySelector('.zyro-sos-tile1211');
 if(menu&&modes.contains(menu)&&first&&first.getClientRects().length>0&&getComputedStyle(first).visibility!=='hidden')return false;
 return modeBack.getClientRects().length>0&&getComputedStyle(modeBack).visibility!=='hidden';
}
function syncModeVisibility(){
 modeFrame=0;
 if(modes.classList.contains('hidden')||modes.hidden){if(ownDetail)closeWeatherMode(false);return;}
 if(ownDetail)return;
 const other=visibleModeBack();
 if(modes.hasAttribute('data-zw-other-mode')!==other)modes.toggleAttribute('data-zw-other-mode',other);
}
function scheduleModeVisibility(){
 if(!modeFrame)modeFrame=requestAnimationFrame(syncModeVisibility);
}
function openWeatherMode(){
 if(ownDetail||visibleModeBack())return;
 ownDetail=true;if(section.parentElement!==modes)modes.append(section);modes.removeAttribute('data-zw-other-mode');modes.setAttribute('data-zw-detail','');
 back.hidden=false;details.open=true;summary.setAttribute('aria-expanded','true');
 section.scrollIntoView({block:'start',behavior:'instant'});
}
function closeWeatherMode(restore=true){
 if(!ownDetail)return;
 ownDetail=false;details.open=false;back.hidden=true;summary.setAttribute('aria-expanded','false');
 modes.removeAttribute('data-zw-detail');
 modes.dispatchEvent(new Event('zyro:weather-closed'));
 if(restore){section.scrollIntoView({block:'nearest',behavior:'instant'});summary.focus({preventScroll:true});}
 scheduleModeVisibility();
}
summary.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(ownDetail)closeWeatherMode();else openWeatherMode();});
back.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();closeWeatherMode();});
modes.addEventListener('click',event=>{if(!section.contains(event.target))scheduleModeVisibility();},true);
document.addEventListener('click',event=>{if(ownDetail&&event.target.closest?.('.bottom-nav .nav-item'))closeWeatherMode(false);},true);
new MutationObserver(records=>{
 if(records.some(r=>!section.contains(r.target)&&(r.target===modes||r.type==='childList'&&!modeBack?.isConnected||modeBack&&(r.target===modeBack||r.target.contains(modeBack)))))scheduleModeVisibility();
}).observe(modes,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','style','aria-hidden']});
scheduleModeVisibility();
let selected=null,serial=0,loaded=false,epoch=0;
const appScreen=document.getElementById('appScreen');
if(appScreen)new MutationObserver(()=>{if(!appScreen.classList.contains('hidden'))return;epoch++;serial++;selected=null;loaded=false;closeWeatherMode(false);details.open=false;enable.disabled=true;disable.hidden=true;status.textContent='';alertState.textContent='';results.replaceChildren();$('#zwCity').value='';$('.zw-place').textContent='Scegli una località';$('.zw-temp').textContent='—°';$('.zw-condition').textContent='Scopri le previsioni';$('.zw-metrics').textContent='';$('.zw-hero').dataset.sky='clear';$('.zw-forecast').hidden=true;$('.zw-hours').replaceChildren();$('.zw-days').replaceChildren();$('.zw-risk').hidden=true;}).observe(appScreen,{attributes:true,attributeFilter:['class']});
const call=async(path,data)=>{const response=await fetch('/api/weather/'+path,{credentials:'same-origin',cache:'no-store',...(data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});let json={};try{json=await response.json();}catch{}if(!response.ok)throw Error(json.error||'Meteo non disponibile.');return json;};
const kind=s=>/thunder/i.test(s)?'storm':/snow|sleet/i.test(s)?'snow':/rain/i.test(s)?'rain':/fog/i.test(s)?'fog':/partlycloudy|fair/i.test(s)?(/night/.test(s)?'partlynight':'partly'): /cloudy/i.test(s)?'cloud':/night/.test(s)?'night':/clearsky/.test(s)?'clear':'unknown';
const names={storm:'Temporali',snow:'Neve o nevischio',rain:'Pioggia',fog:'Nebbia',partly:'Parzialmente nuvoloso',partlynight:'Parzialmente nuvoloso',cloud:'Nuvoloso',night:'Sereno',clear:'Sereno',unknown:'Non disponibile'};
const icons={storm:'⛈️',snow:'❄️',rain:'🌧️',fog:'🌫️',partly:'🌤️',partlynight:'☁️',cloud:'☁️',night:'🌙',clear:'☀️',unknown:'—'};
const degrees=v=>Number.isFinite(v)?Math.round(v)+'°':'—';
const localTime=t=>new Date(t).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
const dayKey=t=>new Date(t).toLocaleDateString('sv-SE');
function cell(parent,values){const e=document.createElement('div');for(const v of values){const span=document.createElement('span');span.textContent=v;e.append(span);}parent.append(e);}
function draw(d,place){const c=d.current,k=kind(c.symbol);$('.zw-hero').dataset.sky=k;$('.zw-place').textContent=place.label;$('.zw-place').title=place.label;$('.zw-temp').textContent=degrees(c.temp);$('.zw-condition').textContent=names[k];$('.zw-metrics').textContent='Umidità '+(Number.isFinite(c.humidity)?Math.round(c.humidity)+'%':'—')+' · Vento '+(Number.isFinite(c.wind)?Math.round(c.wind*3.6)+' km/h':'—');
const risk=$('.zw-risk');risk.hidden=!d.risk;risk.textContent=d.risk?'⛈ Possibili temporali nelle prossime 24 ore · '+localTime(d.risk.time)+'. Non è un’allerta ufficiale.':'';
const hours=$('.zw-hours'),days=$('.zw-days');hours.replaceChildren();days.replaceChildren();d.forecast.slice(0,12).forEach(x=>cell(hours,[localTime(x.time),icons[kind(x.symbol)],degrees(x.temp)]));
const grouped=new Map();for(const x of d.forecast){const key=dayKey(x.time);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(x);}
for(const xs of [...grouped.values()].slice(0,7)){const temps=xs.map(x=>x.temp).filter(Number.isFinite);const mid=xs.find(x=>new Date(x.time).getHours()>=12)||xs[0];cell(days,[new Date(xs[0].time).toLocaleDateString('it-IT',{weekday:'short',day:'numeric'}),icons[kind(mid.symbol)],temps.length?degrees(Math.min(...temps))+' / '+degrees(Math.max(...temps)):'—']);}
$('.zw-forecast').hidden=false;status.textContent=d.updated?'Previsioni aggiornate dal fornitore: '+new Date(d.updated).toLocaleString('it-IT'):'Previsioni disponibili';}
async function show(place){const id=++serial;selected=null;enable.disabled=true;status.textContent='Caricamento previsioni…';try{const d=await call('forecast',place);if(id!==serial)return;const resolved=place.resolveCity&&d.locality?.label?{lat:place.lat,lon:place.lon,label:d.locality.label}: {lat:place.lat,lon:place.lon,label:place.label};draw(d,resolved);selected=resolved;enable.disabled=false;}catch(e){if(id===serial)status.textContent=e.message;}}
async function refreshAlerts(){const session=epoch;try{const a=await call('alerts');if(session!==epoch)return;disable.hidden=!a.enabled;alertState.textContent=a.enabled?'Avvisi attivi: '+a.place.label:'Avvisi disattivati.';}catch(e){if(session===epoch)alertState.textContent=e.message;}}
details.addEventListener('toggle',()=>{if(details.open&&!loaded){loaded=true;void refreshAlerts();}});
$('.zw-locate').addEventListener('click',()=>{if(!navigator.geolocation){status.textContent='Posizione non disponibile.';return;}if(!window.confirm('Usare la posizione approssimata per consultare le previsioni? Non verrà attivata la condivisione GPS.'))return;const session=epoch,request=++serial;selected=null;enable.disabled=true;status.textContent='Ricerca posizione…';navigator.geolocation.getCurrentPosition(p=>{if(session!==epoch||request!==serial)return;void show({lat:+p.coords.latitude.toFixed(2),lon:+p.coords.longitude.toFixed(2),label:'Località GPS (nome non disponibile)',resolveCity:true});},()=>{if(session!==epoch||request!==serial)return;status.textContent='Posizione non disponibile. Cerca una città.';},{enableHighAccuracy:false,maximumAge:60000,timeout:12000});});
$('.zw-search').addEventListener('submit',async e=>{e.preventDefault();const session=epoch,q=$('#zwCity').value.trim(),request=++serial;selected=null;enable.disabled=true;results.replaceChildren();status.textContent='Ricerca città…';try{const d=await call('search',{query:q});if(session!==epoch||request!==serial)return;status.textContent=d.items.length?'Seleziona la località.':'Nessuna località trovata.';for(const p of d.items){const button=document.createElement('button');button.type='button';button.className='zw-result';button.textContent=p.label;button.addEventListener('click',()=>{results.replaceChildren();void show(p);});results.append(button);}}catch(e){if(session===epoch&&request===serial)status.textContent=e.message;}});
enable.addEventListener('click',async()=>{if(!selected)return;if(!window.confirm('Salvare questa località per ricevere gli avvisi di rischio temporali? Puoi disattivarli in qualsiasi momento.'))return;const session=epoch;enable.disabled=true;try{await call('alerts',{...selected,enabled:true});if(session===epoch)await refreshAlerts();}catch(e){if(session===epoch)alertState.textContent=e.message;}finally{enable.disabled=!selected;}});
disable.addEventListener('click',async()=>{const session=epoch;disable.disabled=true;try{await call('alerts',{enabled:false});if(session===epoch)await refreshAlerts();}catch(e){if(session===epoch)alertState.textContent=e.message;}finally{disable.disabled=false;}});
})();