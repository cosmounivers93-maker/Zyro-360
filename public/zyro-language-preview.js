/* Zyro language preview. Only known, static interface labels are localized.
   No account data, chat content, GPS or native bridge commands are modified. */
(() => {
 'use strict';
 const languages = [['it','Italiano'],['en','English'],['es','Español'],['fr','Français']];
 const supported = new Set(languages.map(([code]) => code));
 const key = 'zyro.ui.language.v1';
 const rows = [
 ["Lingua","Language","Idioma","Langue"],
 ["Scegli la lingua dell’app","Choose the app language","Elige el idioma de la aplicación","Choisissez la langue de l’application"],
 ["Impostazioni","Settings","Ajustes","Paramètres"],
 ["Chiudi impostazioni","Close settings","Cerrar ajustes","Fermer les paramètres"],
 ["Sezioni impostazioni","Settings sections","Secciones de ajustes","Sections des paramètres"],
 ["‹ Tutte le impostazioni","‹ All settings","‹ Todos los ajustes","‹ Tous les paramètres"],
 ["Navigazione principale","Main navigation","Navegación principal","Navigation principale"],
 ["Impostazioni aggiuntive","Additional settings","Ajustes adicionales","Paramètres supplémentaires"],
 ["Come funziona l'app","How the app works","Cómo funciona la aplicación","Comment fonctionne l’application"],
 ["Guida a cerchie, SOS e protezioni remote","Guide to circles, SOS and remote protection","Guía de círculos, SOS y protección remota","Guide des cercles, du SOS et de la protection à distance"],
 ["SOS rapido","Quick SOS","SOS rápido","SOS rapide"],
 ["Pulsante nella tendina delle Impostazioni rapide","Button in the Quick Settings panel","Botón en el panel de ajustes rápidos","Bouton dans le volet des paramètres rapides"],
 ["Abbonamenti","Subscriptions","Suscripciones","Abonnements"],
 ["Piano unico · 2,99 €/mese","Single plan · €2.99/month","Plan único · 2,99 €/mes","Offre unique · 2,99 €/mois"],
 ["Invita un amico","Invite a friend","Invita a un amigo","Inviter un ami"],
 ["Condividi Zyro 360 con chi vuoi","Share Zyro 360 with anyone you choose","Comparte Zyro 360 con quien quieras","Partagez Zyro 360 avec qui vous voulez"],
 ["Numeri di emergenza","Emergency numbers","Números de emergencia","Numéros d’urgence"],
 ["Chiama il 112","Call 112","Llama al 112","Appeler le 112"],
 ["Persone invitate","Invited people","Personas invitadas","Personnes invitées"],
 ["GPS, SOS, microfono e controllo remoto","GPS, SOS, microphone and remote control","GPS, SOS, micrófono y control remoto","GPS, SOS, microphone et contrôle à distance"],
 ["Abilita permessi","Enable permissions","Habilitar permisos","Activer les autorisations"],
 ["Notifiche, GPS, microfono e sensori","Notifications, GPS, microphone and sensors","Notificaciones, GPS, micrófono y sensores","Notifications, GPS, microphone et capteurs"],
 ["Notifiche e avvisi SOS","Notifications and SOS alerts","Notificaciones y alertas SOS","Notifications et alertes SOS"],
 ["Gestisci le notifiche","Manage notifications","Gestionar notificaciones","Gérer les notifications"],
 ["Privacy","Privacy","Privacidad","Confidentialité"],
 ["Posizione, audio e consenso","Location, audio and consent","Ubicación, audio y consentimiento","Position, audio et consentement"],
 ["Segnala un utente","Report a user","Denunciar a un usuario","Signaler un utilisateur"],
 ["Invia una segnalazione privata","Send a private report","Enviar un informe privado","Envoyer un signalement privé"],
 ["Elimina account","Delete account","Eliminar cuenta","Supprimer le compte"],
 ["Cancella account e dati associati","Delete your account and associated data","Elimina tu cuenta y los datos asociados","Supprimez votre compte et les données associées"],
 ["Esci dall'account","Sign out","Cerrar sesión","Se déconnecter"],
 ["Disconnetti il dispositivo","Sign out of this device","Cierra sesión en este dispositivo","Déconnectez cet appareil"],
 ["Home","Home","Inicio","Accueil"],
 ["Cerchie","Circles","Círculos","Cercles"],
 ["Modalità","Modes","Modos","Modes"],
 ["Chat","Chats","Chats","Discussions"],
 ["Profilo","Profile","Perfil","Profil"],
 ["LA SICUREZZA È PIÙ BELLA INSIEME","SAFETY IS BETTER TOGETHER","LA SEGURIDAD ES MEJOR EN COMPAÑÍA","LA SÉCURITÉ, C’EST MIEUX ENSEMBLE"],
 ["La tua cerchia.","Your circle.","Tu círculo.","Votre cercle."],
 ["La tua tranquillità.","Your peace of mind.","Tu tranquilidad.","Votre tranquillité."],
 ["Resta in contatto con le persone di cui ti fidi. In caso di bisogno, un gesto basta per chiedere aiuto.","Stay in touch with the people you trust. When you need help, you can ask for it in one step.","Mantén el contacto con las personas de confianza. Si necesitas ayuda, puedes pedirla con un solo gesto.","Restez en contact avec vos proches de confiance. En cas de besoin, un geste suffit pour demander de l’aide."],
 ["Accedi","Sign in","Iniciar sesión","Se connecter"],
 ["Registrati","Sign up","Registrarse","S’inscrire"],
 ["Il tuo nome","Your name","Tu nombre","Votre nom"],
 ["Password","Password","Contraseña","Mot de passe"],
 ["Come vuoi essere chiamato","What should we call you?","¿Cómo quieres que te llamemos?","Comment souhaitez-vous être appelé ?"],
 ["Almeno 10 caratteri","At least 10 characters","Al menos 10 caracteres","Au moins 10 caractères"],
 ["Entra nella tua cerchia","Enter your circle","Entra en tu círculo","Rejoignez votre cercle"],
 ["Crea il mio account","Create my account","Crear mi cuenta","Créer mon compte"],
 ["🔒 Solo le persone autorizzate possono vedere la tua posizione.","🔒 Only authorized people can see your location.","🔒 Solo las personas autorizadas pueden ver tu ubicación.","🔒 Seules les personnes autorisées peuvent voir votre position."],
 ["Un aiuto tra persone fidate. Non sostituisce i soccorsi d'emergenza.","Support among trusted people. Does not replace emergency services.","Ayuda entre personas de confianza. No sustituye a los servicios de emergencia.","Une aide entre personnes de confiance. Ne remplace pas les services d’urgence."],
 ["LE PERSONE DI CUI TI FIDI","THE PEOPLE YOU TRUST","LAS PERSONAS EN LAS QUE CONFÍAS","LES PERSONNES DE CONFIANCE"],
 ["Le tue cerchie","Your circles","Tus círculos","Vos cercles"],
 ["Le mie cerchie","My circles","Mis círculos","Mes cercles"],
 ["Crea una cerchia di gruppo","Create a group circle","Crear un círculo de grupo","Créer un cercle de groupe"],
 ["Collegati tramite ID profilo","Connect using a profile ID","Conectar mediante ID de perfil","Se connecter par identifiant de profil"],
 ["PROTEZIONE PERSONALIZZATA","PERSONALIZED PROTECTION","PROTECCIÓN PERSONALIZADA","PROTECTION PERSONNALISÉE"],
 ["Tutte le protezioni e i contatti d'emergenza in un unico posto.","All your protection features and emergency contacts in one place.","Todas las funciones de protección y contactos de emergencia en un solo lugar.","Toutes vos protections et tous vos contacts d’urgence au même endroit."],
 ["Contatti","Contacts","Contactos","Contacts"],
 ["Antifurto","Anti-theft","Antirrobo","Antivol"],
 ["Accompagnami","Walk with me","Acompáñame","Accompagnez-moi"],
 ["Percorso","Route","Ruta","Itinéraire"],
 ["Conferma","Confirm","Confirmar","Confirmer"],
 ["UNO SPAZIO DI FIDUCIA","A TRUSTED SPACE","UN ESPACIO DE CONFIANZA","UN ESPACE DE CONFIANCE"],
 ["La tua sicurezza è la nostra priorità.","Your safety is our priority.","Tu seguridad es nuestra prioridad.","Votre sécurité est notre priorité."],
 ["Persone fidate","Trusted people","Personas de confianza","Personnes de confiance"],
 ["La mia posizione","My location","Mi ubicación","Ma position"],
 ["Emergenza e antifurto","Emergency and anti-theft","Emergencia y antirrobo","Urgence et antivol"],
 ["Percorsi e conferme","Routes and check-ins","Rutas y confirmaciones","Itinéraires et confirmations"],
 ["Piani e abbonamenti","Plans and subscriptions","Planes y suscripciones","Offres et abonnements"],
 ["UNO SPAZIO SOLO VOSTRO","A SPACE JUST FOR YOU","UN ESPACIO SOLO PARA VOSOTROS","UN ESPACE RIEN QU’À VOUS"],
 ["Restiamo","Stay","Sigamos","Restons"],
 ["vicini.","close.","cerca.","proches."],
 ["Le persone importanti, sempre a un messaggio di distanza.","The people who matter, always a message away.","Las personas importantes, siempre a un mensaje de distancia.","Les personnes qui comptent, toujours à un message de vous."],
 ["I TUOI MESSAGGI","YOUR MESSAGES","TUS MENSAJES","VOS MESSAGES"],
 ["Conversazioni","Conversations","Conversaciones","Conversations"],
 ["Tutte","All","Todas","Toutes"],
 ["Chat singole","Private chats","Chats privados","Discussions privées"],
 ["Chat di gruppo","Group chats","Chats de grupo","Discussions de groupe"],
 ["Gestisci cerchie","Manage circles","Gestionar círculos","Gérer les cercles"],
 ["IL TUO ACCOUNT","YOUR ACCOUNT","TU CUENTA","VOTRE COMPTE"],
 ["Il tuo profilo","Your profile","Tu perfil","Votre profil"],
 ["La tua identità, protetta e riconoscibile da chi ami.","Your identity, protected and recognizable by loved ones.","Tu identidad, protegida y reconocible por tus seres queridos.","Votre identité, protégée et reconnaissable par vos proches."],
 ["ACCOUNT PERSONALE","PERSONAL ACCOUNT","CUENTA PERSONAL","COMPTE PERSONNEL"],
 ["La tua immagine","Your picture","Tu imagen","Votre photo"],
 ["La tua privacy","Your privacy","Tu privacidad","Votre confidentialité"],
 ["I miei luoghi","My places","Mis lugares","Mes lieux"],
 ["Funzione in anteprima: alcuni testi, avvisi e schermate sono ancora in italiano.","Preview feature: some text, alerts and screens are still in Italian.","Función en versión preliminar: algunos textos, avisos y pantallas siguen en italiano.","Fonction en aperçu : certains textes, alertes et écrans sont encore en italien."]
 ];
 const table = new Map(rows.map(([it,en,es,fr]) => [it,{it,en,es,fr}]));
 function detected(){ const locale = (navigator.language || 'it').toLowerCase().split('-')[0];return supported.has(locale)?locale:'en'; }
 function read(){try{const v=localStorage.getItem(key);if(supported.has(v))return v;}catch{}return detected();}
 let locale=read();
 const t=(value)=>table.get(value)?.[locale] ?? value;
 const records=[];
 const seen=new WeakSet();
 const attrRecords=[];
 // Only static headings and explicitly scoped controls; capture before translations.
 function capture(root){
   if(!root || seen.has(root))return;
   seen.add(root);
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){
     const node=walker.currentNode, raw=node.data, value=raw.trim();
     if(!table.has(value))continue;
     records.push({node,value,leading:raw.match(/^\s*/)[0],trailing:raw.match(/\s*$/)[0],last:raw});
   }
   for(const node of [root,...root.querySelectorAll('[aria-label],[placeholder],[title]')]){
     for(const attr of ['aria-label','placeholder','title']){
       const value=node.getAttribute(attr);if(table.has(value))attrRecords.push({node,attr,value,last:value});
     }
   }
 }
 const scopes=['#authScreen .eyebrow','#authScreen h1','#authScreen .auth-copy','#authScreen .auth-tabs','#authForm label','#authScreen .auth-note','#authScreen .tiny-auth','#zyroSettingsTitle','#profileSettingsClose','#zyroSettingsMenu','#settingsDrawerBack','.bottom-nav','#circlesView h2','#circlesView .eyebrow','#modesView h2','#modesView .eyebrow','#modesView .mode-card-title','#chatsView h1','#chatsView h2','#chatsView .eyebrow','#settingsView h1','#settingsView .eyebrow','#settingsView h2','#profileMore'];
 function apply(){
   document.documentElement.lang=locale;
   for(const r of records){
     if(!r.node.isConnected||r.node.data!==r.last)continue;
     r.last=r.leading+t(r.value)+r.trailing;r.node.data=r.last;
   }
   for(const r of attrRecords){
     if(!r.node.isConnected||r.node.getAttribute(r.attr)!==r.last)continue;
     r.last=t(r.value);r.node.setAttribute(r.attr,r.last);
   }
   syncAuth();
   const heading=document.getElementById('settingsDrawerHeading');
   const drawer=document.getElementById('profileSettingsDrawer');
   if(heading&&drawer?.dataset.section==='language')heading.textContent=t('Lingua');
   for(const select of document.querySelectorAll('[data-zyro-language-select]'))select.value=locale;
 }
 function syncAuth(){
   const submit=document.getElementById('authSubmit');
   if(!submit)return;
   for(const node of submit.childNodes){
     if(node.nodeType!==Node.TEXT_NODE)continue;
     const raw=node.data;const text=raw.trim();
     const source=['Entra nella tua cerchia','Crea il mio account'].find(s=>Object.values(table.get(s)).includes(text));
     if(source)node.data=raw.replace(text,t(source));
   }
 }
 function change(value){
   if(!supported.has(value))return;
   locale=value;try{localStorage.setItem(key,value);}catch{}
   apply();
 }
 function makeSelect(){
   const select=document.createElement('select');select.dataset.zyroLanguageSelect='1';
   select.style.cssText='max-width:100%;padding:12px;border-radius:12px;font:inherit;width:100%';
   for(const [code,label] of languages){const option=document.createElement('option');option.value=code;option.textContent=label;select.append(option);}
   select.value=locale;select.addEventListener('change',()=>change(select.value));return select;
 }
 function init(){
   const menu=document.getElementById('zyroSettingsMenu'),host=document.getElementById('zyroSettingsPanels');
   if(!menu||!host)return;
   const button=document.createElement('button');button.type='button';button.dataset.settingsTarget='language';
   button.innerHTML='<span class="zyro-settings-glyph" aria-hidden="true">◎</span><span>Lingua<small>Scegli la lingua dell’app</small></span><b>›</b>';
   const panel=document.createElement('section');panel.className='zyro-settings-pane';panel.dataset.pane='language';panel.hidden=true;
   const label=document.createElement('label');label.className='field';
   const title=document.createElement('span');title.textContent='Lingua';
   label.append(title,makeSelect());
   const info=document.createElement('p');info.className='setting-description';info.textContent='Funzione in anteprima: alcuni testi, avvisi e schermate sono ancora in italiano.';
   panel.append(label,info);host.append(panel);menu.prepend(button);
   button.addEventListener('click',()=>{if(typeof showProfileSettingsPane==='function')showProfileSettingsPane('language');});
   const auth=document.querySelector('#authScreen .auth-card');
   if(auth){const field=document.createElement('label');field.className='field';const title=document.createElement('span');title.textContent='Lingua';field.append(title,makeSelect());auth.append(field);capture(field);}
   // Capture only after app setup so its Italian text-based setup lookups remain intact.
   for(const selector of scopes)for(const element of document.querySelectorAll(selector))capture(element);
   capture(panel);
   document.querySelector('.auth-tabs')?.addEventListener('click',()=>queueMicrotask(syncAuth));
   apply();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();