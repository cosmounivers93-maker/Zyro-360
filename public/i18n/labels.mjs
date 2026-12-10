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
  ],

  "pick.enable": [
    "Attiva Pick Pocket",
    "Enable Pick Pocket",
    "Activar Pick Pocket",
    "Activer Pick Pocket"
  ],
  "pick.disable": [
    "Disattiva Pick Pocket",
    "Disable Pick Pocket",
    "Desactivar Pick Pocket",
    "Désactiver Pick Pocket"
  ],
  "pick.alarm": [
    "🚨 Movimento sospetto rilevato. Inserisci la password nella schermata di allarme.",
    "🚨 Suspicious movement detected. Enter your password on the alarm screen.",
    "🚨 Movimiento sospechoso detectado. Introduce la contraseña en la pantalla de alarma.",
    "🚨 Mouvement suspect détecté. Saisissez votre mot de passe sur l’écran d’alarme."
  ],
  "pick.background": [
    "Protezione attiva anche in background e a schermo spento. Monitoraggio Android in esecuzione.",
    "Protection active in the background and with the screen off. Android monitoring is running.",
    "Protección activa en segundo plano y con la pantalla apagada. Monitorización de Android en ejecución.",
    "Protection active en arrière-plan et écran éteint. Surveillance Android en cours."
  ],
  "pick.unconfirmed": [
    "Attivazione non confermata. Controlla le autorizzazioni e le impostazioni batteria.",
    "Activation not confirmed. Check permissions and battery settings.",
    "Activación no confirmada. Comprueba los permisos y los ajustes de batería.",
    "Activation non confirmée. Vérifiez les autorisations et les paramètres de batterie."
  ],
  "pick.foreground": [
    "Protezione attiva con l’app aperta. Il monitoraggio può interrompersi quando l’app è in background.",
    "Protection active while the app is open. Monitoring may stop when the app is in the background.",
    "Protección activa con la aplicación abierta. La monitorización puede interrumpirse en segundo plano.",
    "Protection active lorsque l’application est ouverte. La surveillance peut s’interrompre en arrière-plan."
  ],
  "pick.off": [
    "Protezione disattivata. Attiva solo quando serve: il monitoraggio usa batteria e sensori.",
    "Protection disabled. Enable only when needed: monitoring uses battery and sensors.",
    "Protección desactivada. Actívala solo cuando sea necesario: la monitorización utiliza batería y sensores.",
    "Protection désactivée. Activez-la uniquement si nécessaire : la surveillance utilise la batterie et les capteurs."
  ],
  "journey.accepted": [
    "Richiesta accettata · puoi partire",
    "Request accepted · you can leave",
    "Solicitud aceptada · puedes salir",
    "Demande acceptée · vous pouvez partir"
  ],
  "request.pending": [
    "Richiesta inviata · in attesa di risposta",
    "Request sent · awaiting response",
    "Solicitud enviada · esperando respuesta",
    "Demande envoyée · en attente de réponse"
  ],
  "journey.rejected": [
    "Nessun destinatario ha accettato · annulla e riprova",
    "No recipient accepted · cancel and try again",
    "Ningún destinatario ha aceptado · cancela y vuelve a intentarlo",
    "Aucun destinataire n’a accepté · annulez et réessayez"
  ],
  "journey.late.sos": [
    "Orario scaduto · SOS creato",
    "Deadline passed · SOS created",
    "Plazo vencido · SOS creado",
    "Délai dépassé · SOS créé"
  ],
  "journey.late.noSOS": [
    "Orario scaduto · SOS non attivato",
    "Deadline passed · SOS not activated",
    "Plazo vencido · SOS no activado",
    "Délai dépassé · SOS non activé"
  ],
  "journey.active": [
    "Accompagnami attivo",
    "Accompany Me active",
    "Acompáñame activo",
    "Accompagnez-moi actif"
  ],
  "checkin.late.sos": [
    "Check-in scaduto · SOS automatico attivato",
    "Check-in expired · automatic SOS activated",
    "Check-in vencido · SOS automático activado",
    "Check-in expiré · SOS automatique activé"
  ],
  "checkin.late.noSOS": [
    "Check-in scaduto · SOS non attivato",
    "Check-in expired · SOS not activated",
    "Check-in vencido · SOS no activado",
    "Check-in expiré · SOS non activé"
  ],
  "checkin.active": [
    "Check-in attivo",
    "Check-in active",
    "Check-in activo",
    "Check-in actif"
  ],
  "toast.sos.already": [
    "SOS già attivo.",
    "SOS already active.",
    "SOS ya activo.",
    "SOS déjà actif."
  ],
  "toast.sos.ended": [
    "Allarme SOS terminato.",
    "SOS alarm ended.",
    "Alarma SOS finalizada.",
    "Alarme SOS terminée."
  ],
  "toast.sos.noPush": [
    "SOS registrato, ma il servizio notifiche non è disponibile. In emergenza chiama il 112.",
    "SOS recorded, but the notification service is unavailable. In an emergency, call 112.",
    "SOS registrado, pero el servicio de notificaciones no está disponible. En caso de emergencia, llama al 112.",
    "SOS enregistré, mais le service de notification est indisponible. En cas d’urgence, appelez le 112."
  ],
  "toast.sos.noRecipients": [
    "SOS attivo, ma non hai selezionato destinatari. Apri Persone invitate.",
    "SOS active, but you have not selected recipients. Open Invited people.",
    "SOS activo, pero no has seleccionado destinatarios. Abre Personas invitadas.",
    "SOS actif, mais vous n’avez sélectionné aucun destinataire. Ouvrez Personnes invitées."
  ],
  "toast.sos.pushFailed": [
    "SOS registrato, ma il servizio notifiche non ha accettato l’invio.",
    "SOS recorded, but the notification service did not accept the send request.",
    "SOS registrado, pero el servicio de notificaciones no ha aceptado el envío.",
    "SOS enregistré, mais le service de notification n’a pas accepté l’envoi."
  ],
  "toast.pick.off": [
    "Pick Pocket disattivata.",
    "Pick Pocket disabled.",
    "Pick Pocket desactivado.",
    "Pick Pocket désactivé."
  ],
  "toast.pick.on": [
    "Pick Pocket attivata. Muovi il telefono con prudenza: può generare falsi allarmi.",
    "Pick Pocket enabled. Move the phone carefully: false alarms are possible.",
    "Pick Pocket activado. Mueve el teléfono con cuidado: puede generar falsas alarmas.",
    "Pick Pocket activé. Manipulez le téléphone avec prudence : de fausses alertes sont possibles."
  ],
  "toast.pick.ended": [
    "Allarme antifurto terminato dal proprietario.",
    "Anti-theft alarm ended by the owner.",
    "Alarma antirrobo finalizada por el propietario.",
    "Alarme antivol arrêtée par le propriétaire."
  ],
  "toast.siren": [
    "Sirena attiva per 2 secondi. Nessun avviso inviato.",
    "Siren active for 2 seconds. No alert sent.",
    "Sirena activa durante 2 segundos. No se ha enviado ninguna alerta.",
    "Sirène active pendant 2 secondes. Aucune alerte envoyée."
  ],
  "toast.photo": [
    "Foto profilo aggiornata.",
    "Profile photo updated.",
    "Foto de perfil actualizada.",
    "Photo de profil mise à jour."
  ],
  "toast.name": [
    "Nome aggiornato.",
    "Name updated.",
    "Nombre actualizado.",
    "Nom mis à jour."
  ],
  "toast.circle.left": [
    "Hai lasciato la cerchia.",
    "You left the circle.",
    "Has salido del círculo.",
    "Vous avez quitté le cercle."
  ],
  "toast.circle.deleted": [
    "Cerchia eliminata.",
    "Circle deleted.",
    "Círculo eliminado.",
    "Cercle supprimé."
  ],
  "toast.request.cancelled": [
    "Richiesta annullata.",
    "Request cancelled.",
    "Solicitud cancelada.",
    "Demande annulée."
  ],
  "sos.description": [
    "Prepara la lista dei destinatari. L’invio SOS rapido richiede l’abbonamento unico ZYRO 360 attivo; il GPS può essere condiviso solo con i destinatari durante l’allarme.",
    "Prepare your recipient list. Quick SOS requires an active ZYRO 360 subscription; GPS may be shared only with recipients during the alarm.",
    "Prepara la lista de destinatarios. El SOS rápido requiere una suscripción ZYRO 360 activa; el GPS solo puede compartirse con los destinatarios durante la alarma.",
    "Préparez la liste des destinataires. Le SOS rapide nécessite un abonnement ZYRO 360 actif ; le GPS ne peut être partagé qu’avec les destinataires pendant l’alarme."
  ],
  "checkin.description": [
    "Imposta un orario entro cui premere «Tutto bene». Se non confermi entro la scadenza, il server tenta un SOS automatico ai contatti selezionati e autorizzati. Dopo la conferma ogni destinatario può rimuovere la scheda conclusa con la X accanto al nickname. La mancata risposta non dimostra da sola un’emergenza.",
    "Set a time by which to press “I'm OK”. If you do not confirm by the deadline, the server attempts an automatic SOS to selected and authorized contacts. After confirmation each recipient can remove the completed card with the X next to the nickname. Failure to respond alone does not establish an emergency.",
    "Establece una hora límite para pulsar «Todo bien». Si no confirmas a tiempo, el servidor intenta enviar un SOS automático a los contactos seleccionados y autorizados. Tras confirmar, cada destinatario puede quitar la tarjeta finalizada con la X junto al nombre. La falta de respuesta por sí sola no demuestra una emergencia.",
    "Fixez une heure limite pour appuyer sur « Tout va bien ». Sans confirmation avant l’échéance, le serveur tente d’envoyer un SOS automatique aux contacts sélectionnés et autorisés. Après confirmation, chaque destinataire peut retirer la fiche terminée avec le X à côté du pseudo. L’absence de réponse ne prouve pas à elle seule une urgence."
  ],
  "checkin.recipients": [
    "Chi deve ricevere il SOS se non confermi?",
    "Who should receive the SOS if you don't confirm?",
    "¿Quién debe recibir el SOS si no confirmas?",
    "Qui doit recevoir le SOS si vous ne confirmez pas ?"
  ],
  "checkin.note": [
    "Prima abilita questi contatti alla ricezione SOS in Profilo → Persone invitate. La protezione automatica richiede notifiche configurate e un server sempre attivo.",
    "First authorize these contacts to receive SOS in Profile → Invited people. Automatic protection requires configured notifications and an always-on server.",
    "Primero autoriza a estos contactos a recibir SOS en Perfil → Personas invitadas. La protección automática requiere notificaciones configuradas y un servidor siempre activo.",
    "Autorisez d’abord ces contacts à recevoir les SOS dans Profil → Personnes invitées. La protection automatique nécessite des notifications configurées et un serveur toujours actif."
  ],
  "journey.recipients": [
    "Chi può seguire il tuo percorso?",
    "Who can follow your journey?",
    "¿Quién puede seguir tu trayecto?",
    "Qui peut suivre votre trajet ?"
  ],
  "journey.deadline": [
    "Per il controllo alla scadenza scegli data e ora (almeno 5 minuti da adesso, anche nei mesi successivi). Se l’arrivo non è stato confermato o rilevato dal GPS, il server tenterà un SOS automatico. Servono database persistente, notifiche configurate e server sempre attivo. Il GPS può non funzionare in background; l’avviso non sostituisce il 112.",
    "For the deadline check, choose a date and time (at least 5 minutes from now, including future months). If arrival has not been confirmed or detected by GPS, the server will attempt an automatic SOS. A persistent database, configured notifications and an always-on server are required. GPS may not work in the background; the alert does not replace 112.",
    "Para el control al vencimiento, elige fecha y hora (al menos 5 minutos desde ahora, incluso en meses posteriores). Si la llegada no se ha confirmado ni detectado por GPS, el servidor intentará un SOS automático. Se necesitan una base de datos persistente, notificaciones configuradas y un servidor siempre activo. El GPS puede no funcionar en segundo plano; el aviso no sustituye al 112.",
    "Pour le contrôle à l’échéance, choisissez une date et une heure (au moins 5 minutes à partir de maintenant, y compris les mois suivants). Si l’arrivée n’a pas été confirmée ni détectée par GPS, le serveur tentera un SOS automatique. Une base de données persistante, des notifications configurées et un serveur toujours actif sont nécessaires. Le GPS peut ne pas fonctionner en arrière-plan ; l’alerte ne remplace pas le 112."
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
