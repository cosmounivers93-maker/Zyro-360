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
  ],

  "circles.heading": [
    "Le tue cerchie",
    "Your circles",
    "Tus círculos",
    "Vos cercles"
  ],
  "circles.eyebrow": [
    "LE PERSONE DI CUI TI FIDI",
    "PEOPLE YOU TRUST",
    "PERSONAS DE CONFIANZA",
    "VOS PERSONNES DE CONFIANCE"
  ],
  "circles.description": [
    "Crea un gruppo privato, invita amici e familiari e decidi con chi condividere la posizione.",
    "Create a private group, invite friends and family and choose who can see your location.",
    "Crea un grupo privado, invita a amigos y familiares y decide con quién compartir tu ubicación.",
    "Créez un groupe privé, invitez vos proches et choisissez avec qui partager votre position."
  ],
  "circles.create": [
    "Crea una cerchia di gruppo",
    "Create a group circle",
    "Crea un círculo de grupo",
    "Créer un cercle de groupe"
  ],
  "circles.create.detail": [
    "Uno spazio comune per famiglia e amici: mappa, chat e autorizzazioni condivise.",
    "A shared space for family and friends: map, chat and shared permissions.",
    "Un espacio común para familiares y amigos: mapa, chat y permisos compartidos.",
    "Un espace commun pour vos proches : carte, discussions et autorisations partagées."
  ],
  "circles.name": [
    "Nome della cerchia di gruppo",
    "Group circle name",
    "Nombre del círculo de grupo",
    "Nom du cercle de groupe"
  ],
  "circles.create.button": [
    "Crea",
    "Create",
    "Crear",
    "Créer"
  ],
  "circles.mode": [
    "Come vuoi collegarti?",
    "How do you want to connect?",
    "¿Cómo quieres conectar?",
    "Comment souhaitez-vous vous connecter ?"
  ],
  "circles.destination": [
    "Cerchia di destinazione",
    "Destination circle",
    "Círculo de destino",
    "Cercle de destination"
  ],
  "circles.recipient": [
    "ID pubblico del destinatario",
    "Recipient's public ID",
    "ID público del destinatario",
    "Identifiant public du destinataire"
  ],
  "circles.send": [
    "Invia richiesta",
    "Send request",
    "Enviar solicitud",
    "Envoyer la demande"
  ],
  "circles.join": [
    "Entra in una cerchia di gruppo",
    "Join a group circle",
    "Únete a un círculo de grupo",
    "Rejoindre un cercle de groupe"
  ],
  "circles.code": [
    "Codice della cerchia ricevuto",
    "Received circle code",
    "Código del círculo recibido",
    "Code de cercle reçu"
  ],
  "circles.copy": [
    "Copia codice",
    "Copy code",
    "Copiar código",
    "Copier le code"
  ],
  "circles.share": [
    "Condividi",
    "Share",
    "Compartir",
    "Partager"
  ],
  "circles.revoke": [
    "Revoca codice",
    "Revoke code",
    "Revocar código",
    "Révoquer le code"
  ],
  "modes.title": [
    "Modalità",
    "Modes",
    "Modos",
    "Modes"
  ],
  "modes.eyebrow": [
    "PROTEZIONE PERSONALIZZATA",
    "PERSONALIZED PROTECTION",
    "PROTECCIÓN PERSONALIZADA",
    "PROTECTION PERSONNALISÉE"
  ],
  "modes.description": [
    "Tutte le protezioni e i contatti d'emergenza in un unico posto.",
    "All protections and emergency contacts in one place.",
    "Todas las protecciones y contactos de emergencia en un solo lugar.",
    "Toutes les protections et les contacts d’urgence au même endroit."
  ],
  "modes.sos.contacts": [
    "Contatti",
    "Contacts",
    "Contactos",
    "Contacts"
  ],
  "modes.pick.detail": [
    "Antifurto",
    "Anti-theft",
    "Antirrobo",
    "Antivol"
  ],
  "modes.journey": [
    "Accompagnami",
    "Accompany me",
    "Acompáñame",
    "Accompagnez-moi"
  ],
  "modes.journey.detail": [
    "Percorso",
    "Journey",
    "Trayecto",
    "Trajet"
  ],
  "modes.checkin.detail": [
    "Conferma",
    "Confirm",
    "Confirmar",
    "Confirmation"
  ],
  "sos.recipients": [
    "Destinatari SOS",
    "SOS recipients",
    "Destinatarios SOS",
    "Destinataires SOS"
  ],
  "sos.save": [
    "Salva destinatari SOS",
    "Save SOS recipients",
    "Guardar destinatarios SOS",
    "Enregistrer les destinataires SOS"
  ],
  "pick.heading": [
    "Modalità Pick Pocket",
    "Pick Pocket mode",
    "Modo Pick Pocket",
    "Mode Pick Pocket"
  ],
  "pick.description": [
    "Rileva uno strappo brusco con i sensori del telefono e prova ad avviare una sirena.",
    "Detects a sudden movement using phone sensors and attempts to sound a siren.",
    "Detecta un tirón brusco mediante los sensores del teléfono e intenta activar una sirena.",
    "Détecte un mouvement brusque grâce aux capteurs du téléphone et tente de déclencher une sirène."
  ],
  "pick.test": [
    "Ascolta la sirena",
    "Listen to the siren",
    "Escuchar la sirena",
    "Écouter la sirène"
  ],
  "pick.sensitivity": [
    "Sensibilità ai movimenti",
    "Motion sensitivity",
    "Sensibilidad al movimiento",
    "Sensibilité aux mouvements"
  ],
  "pick.normal": [
    "Normale (consigliata)",
    "Normal (recommended)",
    "Normal (recomendada)",
    "Normale (recommandée)"
  ],
  "pick.high": [
    "Alta · più falsi allarmi",
    "High · more false alarms",
    "Alta · más falsas alarmas",
    "Élevée · plus de fausses alertes"
  ],
  "pick.ultra": [
    "Molto alta · può aumentare i falsi allarmi",
    "Very high · may increase false alarms",
    "Muy alta · puede aumentar las falsas alarmas",
    "Très élevée · peut augmenter les fausses alertes"
  ],
  "journey.heading": [
    "Accompagnami",
    "Accompany me",
    "Acompáñame",
    "Accompagnez-moi"
  ],
  "journey.description": [
    "Invia una richiesta in chat. Quando almeno un contatto accetta, avvia Accompagnami. Puoi confermare l’arrivo o annullare in qualsiasi momento.",
    "Send a request in chat. When at least one contact accepts, start Accompany Me. You can confirm arrival or cancel at any time.",
    "Envía una solicitud en el chat. Cuando al menos un contacto acepte, inicia Acompáñame. Puedes confirmar la llegada o cancelar en cualquier momento.",
    "Envoyez une demande dans la discussion. Lorsqu’au moins un contact accepte, lancez Accompagnez-moi. Vous pouvez confirmer l’arrivée ou annuler à tout moment."
  ],
  "journey.arrived": [
    "Destinazione raggiunta",
    "Destination reached",
    "Destino alcanzado",
    "Destination atteinte"
  ],
  "journey.cancel": [
    "Annulla",
    "Cancel",
    "Cancelar",
    "Annuler"
  ],
  "journey.confirm": [
    "Conferma percorso",
    "Confirm route",
    "Confirmar ruta",
    "Confirmer le trajet"
  ],
  "journey.gpsconfirm": [
    "Conferma posizione attuale",
    "Confirm current location",
    "Confirmar ubicación actual",
    "Confirmer la position actuelle"
  ],
  "journey.map": [
    "Verifica sulla mappa",
    "Check on map",
    "Verificar en el mapa",
    "Vérifier sur la carte"
  ],
  "journey.send": [
    "Manda richiesta",
    "Send request",
    "Enviar solicitud",
    "Envoyer la demande"
  ],
  "checkin.heading": [
    "Check-in intelligente",
    "Smart check-in",
    "Check-in inteligente",
    "Check-in intelligent"
  ],
  "checkin.start": [
    "Imposta check-in",
    "Set check-in",
    "Configurar check-in",
    "Configurer le check-in"
  ],
  "checkin.confirm": [
    "✓ Tutto bene",
    "✓ I'm OK",
    "✓ Todo bien",
    "✓ Tout va bien"
  ],
  "checkin.cancel": [
    "Annulla",
    "Cancel",
    "Cancelar",
    "Annuler"
  ],
  "chat.eyebrow": [
    "I TUOI MESSAGGI",
    "YOUR MESSAGES",
    "TUS MENSAJES",
    "VOS MESSAGES"
  ],
  "chat.title": [
    "Conversazioni",
    "Conversations",
    "Conversaciones",
    "Conversations"
  ],
  "chat.all": [
    "Tutte",
    "All",
    "Todas",
    "Toutes"
  ],
  "chat.direct": [
    "Chat singole",
    "Private chats",
    "Chats individuales",
    "Discussions privées"
  ],
  "chat.group": [
    "Chat di gruppo",
    "Group chats",
    "Chats de grupo",
    "Discussions de groupe"
  ],
  "chat.description": [
    "Le chat private e di gruppo compaiono quando entri in una cerchia.",
    "Private and group chats appear when you join a circle.",
    "Los chats privados y de grupo aparecen al unirte a un círculo.",
    "Les discussions privées et de groupe apparaissent lorsque vous rejoignez un cercle."
  ],
  "chat.footnote": [
    "Le tue chat private e di gruppo, sempre qui.",
    "Your private and group chats, always here.",
    "Tus chats privados y de grupo, siempre aquí.",
    "Vos discussions privées et de groupe, toujours ici."
  ],
  "profile.heading": [
    "Il tuo profilo",
    "Your profile",
    "Tu perfil",
    "Votre profil"
  ],
  "profile.eyebrow": [
    "IL TUO ACCOUNT",
    "YOUR ACCOUNT",
    "TU CUENTA",
    "VOTRE COMPTE"
  ],
  "profile.description": [
    "La tua identità, protetta e riconoscibile da chi ami.",
    "Your identity, protected and recognizable to your loved ones.",
    "Tu identidad, protegida y reconocible para tus seres queridos.",
    "Votre identité, protégée et reconnaissable par vos proches."
  ],
  "profile.photo": [
    "La tua immagine",
    "Your picture",
    "Tu imagen",
    "Votre photo"
  ],
  "profile.photo.detail": [
    "Un volto familiare per chi fa parte della tua cerchia.",
    "A familiar face for the people in your circle.",
    "Un rostro familiar para las personas de tu círculo.",
    "Un visage familier pour les membres de votre cercle."
  ],
  "profile.gallery": [
    "Scegli dalla galleria",
    "Choose from gallery",
    "Elegir de la galería",
    "Choisir dans la galerie"
  ],
  "profile.gallery.detail": [
    "Le tue foto preferite",
    "Your favorite photos",
    "Tus fotos favoritas",
    "Vos photos préférées"
  ],
  "profile.remove": [
    "Rimuovi la foto attuale",
    "Remove current picture",
    "Eliminar foto actual",
    "Supprimer la photo actuelle"
  ],
  "profile.photo.privacy": [
    "Solo le persone delle tue cerchie vedranno questa foto.",
    "Only people in your circles can see this photo.",
    "Solo las personas de tus círculos verán esta foto.",
    "Seules les personnes de vos cercles verront cette photo."
  ],
  "profile.copy": [
    "Copia ID profilo",
    "Copy profile ID",
    "Copiar ID de perfil",
    "Copier l’identifiant du profil"
  ],
  "profile.report": [
    "Invia segnalazione",
    "Submit report",
    "Enviar denuncia",
    "Envoyer le signalement"
  ],
  "profile.logout": [
    "Esci dal mio account",
    "Sign out of my account",
    "Cerrar sesión en mi cuenta",
    "Me déconnecter"
  ],
  "profile.guide": [
    "Scopri ZYRO 360",
    "Discover ZYRO 360",
    "Descubre ZYRO 360",
    "Découvrez ZYRO 360"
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
