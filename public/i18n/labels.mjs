// Explicit source keys. No DOM-wide scan, observer, CSS, or network access.
export const locales=Object.freeze(['it','en','es','fr']);
const rows={
  "nav.home": [
    "Home",
    "Home",
    "Inicio",
    "Accueil"
  ],
  "nav.circles": [
    "Cerchie",
    "Circles",
    "Círculos",
    "Cercles"
  ],
  "nav.modes": [
    "Modalità",
    "Modes",
    "Modos",
    "Modes"
  ],
  "nav.chats": [
    "Chat",
    "Chats",
    "Chats",
    "Discussions"
  ],
  "nav.profile": [
    "Profilo",
    "Profile",
    "Perfil",
    "Profil"
  ],
  "settings.title": [
    "Impostazioni",
    "Settings",
    "Ajustes",
    "Paramètres"
  ],
  "settings.more": [
    "Impostazioni aggiuntive",
    "Additional settings",
    "Ajustes adicionales",
    "Paramètres supplémentaires"
  ],
  "settings.language": [
    "Lingua",
    "Language",
    "Idioma",
    "Langue"
  ],
  "settings.language.description": [
    "Scegli la lingua dell’app",
    "Choose the app language",
    "Elige el idioma de la aplicación",
    "Choisissez la langue de l’application"
  ],
  "settings.help": [
    "Come funziona l'app",
    "How the app works",
    "Cómo funciona la aplicación",
    "Fonctionnement de l’application"
  ],
  "settings.quickSos": [
    "SOS rapido",
    "Quick SOS",
    "SOS rápido",
    "SOS rapide"
  ],
  "settings.premium": [
    "Abbonamenti",
    "Subscriptions",
    "Suscripciones",
    "Abonnements"
  ],
  "settings.emergency": [
    "Numeri di emergenza",
    "Emergency numbers",
    "Números de emergencia",
    "Numéros d’urgence"
  ],
  "settings.invitees": [
    "Persone invitate",
    "Invited people",
    "Personas invitadas",
    "Personnes invitées"
  ],
  "settings.permissions": [
    "Abilita permessi",
    "Enable permissions",
    "Habilitar permisos",
    "Activer les autorisations"
  ],
  "settings.notifications": [
    "Notifiche e avvisi SOS",
    "Notifications and SOS alerts",
    "Notificaciones y alertas SOS",
    "Notifications et alertes SOS"
  ],
  "settings.privacy": [
    "Privacy",
    "Privacy",
    "Privacidad",
    "Confidentialité"
  ],
  "settings.reports": [
    "Segnala un utente",
    "Report a user",
    "Denunciar a un usuario",
    "Signaler un utilisateur"
  ],
  "settings.deletion": [
    "Elimina account",
    "Delete account",
    "Eliminar cuenta",
    "Supprimer le compte"
  ],
  "settings.logout": [
    "Esci dall'account",
    "Sign out",
    "Cerrar sesión",
    "Se déconnecter"
  ],
  "home.route": [
    "Calcola percorso",
    "Calculate route",
    "Calcular ruta",
    "Calculer l’itinéraire"
  ],
  "home.route.detail": [
    "Distanza e tempo di arrivo",
    "Distance and arrival time",
    "Distancia y hora de llegada",
    "Distance et heure d’arrivée"
  ],
  "home.location.enable": [
    "Attiva posizione",
    "Enable location",
    "Activar ubicación",
    "Activer la position"
  ],
  "home.location.disable": [
    "Disattiva posizione",
    "Disable location",
    "Desactivar ubicación",
    "Désactiver la position"
  ],
  "home.connected": [
    "Collegato",
    "Connected",
    "Conectado",
    "Connecté"
  ],
  "home.disconnected": [
    "Non collegato",
    "Disconnected",
    "Desconectado",
    "Déconnecté"
  ],
  "home.antitheft": [
    "Antifurto",
    "Anti-theft",
    "Antirrobo",
    "Antivol"
  ],

  "settings.help.detail": [
    "Guida a cerchie, SOS e protezioni remote",
    "Guide to circles, SOS and remote protection",
    "Guía de círculos, SOS y protección remota",
    "Guide des cercles, SOS et protections à distance"
  ],
  "settings.quickSos.detail": [
    "Pulsante nella tendina delle Impostazioni rapide",
    "Button in the Quick Settings panel",
    "Botón en el panel de ajustes rápidos",
    "Bouton dans les paramètres rapides"
  ],
  "settings.premium.detail": [
    "Piano unico · 2,99 €/mese",
    "Single plan · €2.99/month",
    "Plan único · 2,99 €/mes",
    "Offre unique · 2,99 €/mois"
  ],
  "settings.emergency.detail": [
    "Chiama il 112",
    "Call 112",
    "Llama al 112",
    "Appelez le 112"
  ],
  "settings.invitees.detail": [
    "GPS, SOS, microfono e controllo remoto",
    "GPS, SOS, microphone and remote control",
    "GPS, SOS, micrófono y control remoto",
    "GPS, SOS, microphone et contrôle à distance"
  ],
  "settings.permissions.detail": [
    "Notifiche, GPS, microfono e sensori",
    "Notifications, GPS, microphone and sensors",
    "Notificaciones, GPS, micrófono y sensores",
    "Notifications, GPS, microphone et capteurs"
  ],
  "settings.notifications.detail": [
    "Gestisci le notifiche",
    "Manage notifications",
    "Gestionar notificaciones",
    "Gérer les notifications"
  ],
  "settings.privacy.detail": [
    "Posizione, audio e consenso",
    "Location, audio and consent",
    "Ubicación, audio y consentimiento",
    "Position, audio et consentement"
  ],
  "settings.deletion.detail": [
    "Cancella account e dati associati",
    "Delete account and associated data",
    "Eliminar cuenta y datos asociados",
    "Supprimer le compte et les données associées"
  ],
  "settings.logout.detail": [
    "Disconnetti il dispositivo",
    "Sign out of this device",
    "Cerrar sesión en este dispositivo",
    "Déconnecter cet appareil"
  ],
  "settings.language.saved": [
    "La lingua viene salvata su questo dispositivo.",
    "The language is saved on this device.",
    "El idioma se guarda en este dispositivo.",
    "La langue est enregistrée sur cet appareil."
  ],
  "settings.back": [
    "‹ Tutte le impostazioni",
    "‹ All settings",
    "‹ Todos los ajustes",
    "‹ Tous les paramètres"
  ],
  "settings.close": [
    "Chiudi impostazioni",
    "Close settings",
    "Cerrar ajustes",
    "Fermer les paramètres"
  ],
  "settings.more.aria": [
    "Apri impostazioni aggiuntive",
    "Open additional settings",
    "Abrir ajustes adicionales",
    "Ouvrir les paramètres supplémentaires"
  ]
};
export function translate(key,locale='it'){
 const row=rows[key];if(!Object.hasOwn(rows,key))throw new Error('Unknown localization key: '+key);
 return row[locales.includes(locale)?locales.indexOf(locale):0];
}
export function renderLabel(node,key,locale){
 // Call only from the component that owns this display label. Do not pass an element.
 if(!node||node.nodeType!==3)return false;
 const value=translate(key,locale);
 if(node.data!==value)node.data=value;
 return true;
}
export function keys(){return Object.keys(rows);}
