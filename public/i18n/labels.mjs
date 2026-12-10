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
