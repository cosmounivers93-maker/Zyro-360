/* Explicit keyed UI labels only. No global document language, CSS, layout, observer or text matching. */
(() => {
 'use strict';
 const rows={
  "language": [
    "Lingua",
    "Language",
    "Idioma",
    "Langue"
  ],
  "languageDesc": [
    "Scegli la lingua dell’app",
    "Choose app language",
    "Elige el idioma",
    "Choisissez la langue"
  ],
  "preview": [
    "Anteprima: traduzione parziale, altre schermate restano in italiano.",
    "Preview: partial translation, other screens remain in Italian.",
    "Vista previa: traducción parcial, otras pantallas siguen en italiano.",
    "Aperçu : traduction partielle, autres écrans en italien."
  ],
  "selected": [
    "Selezionata",
    "Selected",
    "Seleccionado",
    "Sélectionnée"
  ],
  "settings": [
    "Impostazioni",
    "Settings",
    "Ajustes",
    "Paramètres"
  ],
  "back": [
    "‹ Tutte le impostazioni",
    "‹ All settings",
    "‹ Todos los ajustes",
    "‹ Tous les paramètres"
  ],
  "additional": [
    "Impostazioni aggiuntive",
    "More settings",
    "Más ajustes",
    "Autres paramètres"
  ],
  "home": [
    "Home",
    "Home",
    "Inicio",
    "Accueil"
  ],
  "circles": [
    "Cerchie",
    "Circles",
    "Círculos",
    "Cercles"
  ],
  "modes": [
    "Modalità",
    "Modes",
    "Modos",
    "Modes"
  ],
  "chats": [
    "Chat",
    "Chat",
    "Chat",
    "Chat"
  ],
  "profile": [
    "Profilo",
    "Profile",
    "Perfil",
    "Profil"
  ],
  "help": [
    "Come funziona l'app",
    "How the app works",
    "Cómo funciona la app",
    "Fonctionnement de l’app"
  ],
  "quickSos": [
    "SOS rapido",
    "Quick SOS",
    "SOS rápido",
    "SOS rapide"
  ],
  "premium": [
    "Abbonamenti",
    "Subscriptions",
    "Suscripciones",
    "Abonnements"
  ],
  "emergency": [
    "Numeri di emergenza",
    "Emergency numbers",
    "Números de emergencia",
    "Numéros d’urgence"
  ],
  "invitees": [
    "Persone invitate",
    "Invited people",
    "Personas invitadas",
    "Personnes invitées"
  ],
  "permissions": [
    "Abilita permessi",
    "Enable permissions",
    "Habilitar permisos",
    "Activer les autorisations"
  ],
  "notifications": [
    "Notifiche e avvisi SOS",
    "Notifications and SOS alerts",
    "Notificaciones y alertas SOS",
    "Notifications et alertes SOS"
  ],
  "privacy": [
    "Privacy",
    "Privacy",
    "Privacidad",
    "Confidentialité"
  ],
  "reports": [
    "Segnala un utente",
    "Report a user",
    "Denunciar a un usuario",
    "Signaler un utilisateur"
  ],
  "deletion": [
    "Elimina account",
    "Delete account",
    "Eliminar cuenta",
    "Supprimer le compte"
  ],
  "logout": [
    "Esci dall'account",
    "Sign out",
    "Cerrar sesión",
    "Se déconnecter"
  ],
  "helpDesc": [
    "Guida a cerchie, SOS e protezioni remote",
    "Guide to circles, SOS and remote protection",
    "Guía de círculos, SOS y protección remota",
    "Guide des cercles, SOS et protection à distance"
  ],
  "quickSosDesc": [
    "Pulsante nella tendina delle Impostazioni rapide",
    "Quick Settings button",
    "Botón de ajustes rápidos",
    "Bouton des paramètres rapides"
  ],
  "premiumDesc": [
    "Piano unico · 2,99 €/mese",
    "Single plan · €2.99/month",
    "Plan único · 2,99 €/mes",
    "Offre unique · 2,99 €/mois"
  ],
  "emergencyDesc": [
    "Chiama il 112",
    "Call 112",
    "Llama al 112",
    "Appelez le 112"
  ],
  "inviteesDesc": [
    "GPS, SOS, microfono e controllo remoto",
    "GPS, SOS, microphone and remote control",
    "GPS, SOS, micrófono y control remoto",
    "GPS, SOS, micro et contrôle à distance"
  ],
  "permissionsDesc": [
    "Notifiche, GPS, microfono e sensori",
    "Notifications, GPS, microphone and sensors",
    "Notificaciones, GPS, micrófono y sensores",
    "Notifications, GPS, micro et capteurs"
  ],
  "notificationsDesc": [
    "Gestisci le notifiche",
    "Manage notifications",
    "Gestiona las notificaciones",
    "Gérer les notifications"
  ],
  "privacyDesc": [
    "Posizione, audio e consenso",
    "Location, audio and consent",
    "Ubicación, audio y consentimiento",
    "Position, audio et consentement"
  ],
  "reportsDesc": [
    "Invia una segnalazione privata",
    "Send a private report",
    "Envía un aviso privado",
    "Envoyer un signalement privé"
  ],
  "deletionDesc": [
    "Cancella account e dati associati",
    "Delete account and associated data",
    "Elimina la cuenta y sus datos",
    "Supprimer le compte et ses données"
  ],
  "logoutDesc": [
    "Disconnetti il dispositivo",
    "Sign out of this device",
    "Desconecta este dispositivo",
    "Déconnecter cet appareil"
  ]
};
 Object.assign(rows,window.ZyroLanguageCatalogV2||{});
 const byItalian=new Map(Object.entries(window.ZyroLanguageCatalogV2||{}).map(([key,row])=>[row[0],key]));
 const dynamic=new Map();
 const codes=['it','en','es','fr'], names=['Italiano','English','Español','Français'];
 let locale='it',owner=null,notificationSync=null,lastSynced=null;
 const t=(key)=>rows[key]?.[codes.indexOf(locale)]??key;
 function label(el,key){
   if(!el)return;
   const node=Array.from(el.childNodes).find(n=>n.nodeType===3&&n.data.trim());
   if(node&&rows[key]){const raw=node.data;node.data=(raw.match(/^\s*/)?.[0]||'')+t(key)+(raw.match(/\s*$/)?.[0]||'');}
 }
 function translateMessage(value){if(typeof value!=='string')return value;const key=byItalian.get(value);return key?t(key):value;}
 function display(el,value){if(!el)return;dynamic.set(el,value);el.textContent=translateMessage(value);}
 function refresh(){
   for(const el of document.querySelectorAll('[data-zyro-i18n]'))label(el,el.dataset.zyroI18n);
   for(const attr of ['placeholder','aria-label','title'])for(const el of document.querySelectorAll('[data-zyro-i18n-'+attr+']')){const key=el.getAttribute('data-zyro-i18n-'+attr);if(rows[key])el.setAttribute(attr,t(key));}
   for(const [el,value] of dynamic){if(!el.isConnected){dynamic.delete(el);continue;}el.textContent=translateMessage(value);}
   const item=document.querySelector('[data-settings-target="language"]');
   if(item)item.hidden=!owner;
   for(const b of document.querySelectorAll('[data-language-choice]')){
     const selected=b.dataset.languageChoice===locale;
     b.setAttribute('aria-pressed',String(selected));
     const mark=b.querySelector('small');if(mark)mark.textContent=selected?'✓ '+t('selected'):'';
   }
   const drawer=document.getElementById('profileSettingsDrawer');
   if(drawer?.dataset.section==='language')document.getElementById('settingsDrawerHeading').textContent=t('language');
 }
 function syncNotifications(){
   if(!owner||typeof post!=='function'||typeof current==='undefined'||current?.me?.id!==owner||current.me.isOwner!==true||notificationSync)return;
   const id=owner,language=locale;
   if(lastSynced?.id===id&&lastSynced.language===language&&Date.now()-lastSynced.at<300000)return;
   notificationSync={id,language};
   Promise.resolve().then(()=>{if(owner!==id||current?.me?.id!==id)return;return post('/api/settings/notification-language',{userId:id,language}).then(()=>{if(owner===id)lastSynced={id,language,at:Date.now()};});}).catch(()=>{}).finally(()=>{notificationSync=null;if(owner&&(owner!==id||locale!==language))syncNotifications();});
 }
 function setOwner(me){
   const id=me?.isOwner===true?me.id:null;
   if(id===owner){syncNotifications();return;}
   owner=id;locale='it';lastSynced=null;
   if(owner){try{const saved=localStorage.getItem('zyro.language.v2.'+owner);if(codes.includes(saved))locale=saved;}catch{}}
   refresh();syncNotifications();
 }
 function choose(code){
   if(!owner||!codes.includes(code))return;
   locale=code;try{localStorage.setItem('zyro.language.v2.'+owner,code);}catch{}
   refresh();syncNotifications();
 }
 function build(pane){
   const card=document.createElement('section');card.className='zyro-permission-card';
   const head=document.createElement('div');head.className='zyro-permission-top';
   const icon=document.createElement('span');icon.className='zyro-permission-icon';icon.setAttribute('aria-hidden','true');icon.textContent='◎';
   const titles=document.createElement('div');titles.className='zyro-permission-head';
   const heading=document.createElement('h4');heading.dataset.zyroI18n='language';heading.textContent=t('language');
   const description=document.createElement('p');description.dataset.zyroI18n='preview';description.textContent=t('preview');
   titles.append(heading,description);head.append(icon,titles);card.append(head);
   const choices=document.createElement('nav');choices.className='zyro-drawer-menu';
   for(let i=0;i<codes.length;i++){
     const b=document.createElement('button');b.type='button';b.dataset.languageChoice=codes[i];
     const glyph=document.createElement('span');glyph.className='zyro-settings-glyph';glyph.textContent=codes[i].toUpperCase();
     const text=document.createElement('span');text.textContent=names[i];const small=document.createElement('small');text.append(small);
     const arrow=document.createElement('b');arrow.textContent='›';b.append(glyph,text,arrow);
     b.addEventListener('click',()=>choose(codes[i]));choices.append(b);
   }
   card.append(choices);pane.append(card);
 }
 window.ZyroLanguageV2={build,setOwner,choose,t,refresh,display,translateMessage};
})();
