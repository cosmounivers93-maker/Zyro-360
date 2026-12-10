/* Zyro language preview. Only known, static interface labels are localized.
   No account data, chat content, GPS or native bridge commands are modified. */
(() => {
 'use strict';
 const languages = [['it','Italiano'],['en','English'],['es','Español'],['fr','Français']];
 const supported = new Set(languages.map(([code]) => code));
 const creatorPilot=document.currentScript?.dataset.creatorPilot==='1';
 const key = creatorPilot?'zyro.ui.language.creator.v1':'zyro.ui.language.v1';
 let pilotOwner=null,pilotButton=null;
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
 rows.push(...[
 [
  "Attiva",
  "Enable",
  "Activar",
  "Activer"
 ],
 [
  "posizione",
  "location",
  "ubicación",
  "position"
 ],
 [
  "Trova la mia",
  "Find my",
  "Encontrar mi",
  "Trouver ma"
 ],
 [
  "Invia",
  "Send",
  "Enviar",
  "Envoyer"
 ],
 [
  "AIUTO",
  "HELP",
  "AYUDA",
  "AIDE"
 ],
 [
  "Tu",
  "You",
  "Tú",
  "Vous"
 ],
 [
  "Cerchia",
  "Circle",
  "Círculo",
  "Cercle"
 ],
 [
  "Controlli mappa",
  "Map controls",
  "Controles del mapa",
  "Commandes de la carte"
 ],
 [
  "Ingrandisci la mappa",
  "Zoom in on the map",
  "Ampliar el mapa",
  "Zoom avant sur la carte"
 ],
 [
  "Riduci la mappa",
  "Zoom out on the map",
  "Reducir el mapa",
  "Zoom arrière sur la carte"
 ],
 [
  "Ingrandisci",
  "Zoom in",
  "Ampliar",
  "Zoom avant"
 ],
 [
  "Riduci",
  "Zoom out",
  "Reducir",
  "Zoom arrière"
 ],
 [
  "Legenda GPS, cerchia e SOS",
  "GPS, circle and SOS legend",
  "Leyenda de GPS, círculo y SOS",
  "Légende GPS, cercle et SOS"
 ],
 [
  "Centra la mappa sul mio GPS",
  "Center the map on my location",
  "Centrar el mapa en mi ubicación",
  "Centrer la carte sur ma position"
 ],
 [
  "Attiva o disattiva la condivisione GPS con le tue cerchie",
  "Turn GPS sharing with your circles on or off",
  "Activa o desactiva la ubicación GPS compartida con tus círculos",
  "Activez ou désactivez le partage GPS avec vos cercles"
 ],
 [
  "Condividi la posizione in tempo reale con le mie cerchie",
  "Share my live location with my circles",
  "Compartir mi ubicación en tiempo real con mis círculos",
  "Partager ma position en temps réel avec mes cercles"
 ],
 [
  "Invia una richiesta SOS ai contatti selezionati",
  "Send an SOS request to selected contacts",
  "Enviar una solicitud SOS a los contactos seleccionados",
  "Envoyer une demande SOS aux contacts sélectionnés"
 ],
 [
  "Avvisa i contatti SOS che hai selezionato",
  "Alert your selected SOS contacts",
  "Avisar a los contactos SOS seleccionados",
  "Alerter les contacts SOS sélectionnés"
 ],
 [
  "Termina SOS",
  "End SOS",
  "Finalizar SOS",
  "Terminer le SOS"
 ],
 [
  "Chiama 112",
  "Call 112",
  "Llamar al 112",
  "Appeler le 112"
 ],
 [
  "Crea un gruppo privato, invita amici e familiari e decidi con chi condividere la posizione.",
  "Create a private group, invite friends and family, and choose who can see your location.",
  "Crea un grupo privado, invita a amigos y familiares y elige con quién compartir tu ubicación.",
  "Créez un groupe privé, invitez vos proches et choisissez avec qui partager votre position."
 ],
 [
  "Uno spazio comune per famiglia e amici: mappa, chat e autorizzazioni condivise.",
  "A shared space for family and friends: map, chat and shared permissions.",
  "Un espacio común para familiares y amigos: mapa, chat y permisos compartidos.",
  "Un espace commun pour la famille et les amis : carte, discussion et autorisations partagées."
 ],
 [
  "Modalità della cerchia",
  "Circle type",
  "Tipo de círculo",
  "Type de cercle"
 ],
 [
  "Nome della cerchia di gruppo",
  "Group circle name",
  "Nombre del círculo de grupo",
  "Nom du cercle de groupe"
 ],
 [
  "Nome cerchia",
  "Circle name",
  "Nombre del círculo",
  "Nom du cercle"
 ],
 [
  "Es. La mia famiglia",
  "E.g. My family",
  "Ej. Mi familia",
  "Ex. Ma famille"
 ],
 [
  "Crea",
  "Create",
  "Crear",
  "Créer"
 ],
 [
  "Invia una richiesta privata a una persona oppure aggiungila a una cerchia di gruppo.",
  "Send someone a private request or invite them to a group circle.",
  "Envía una solicitud privada a una persona o invítala a un círculo de grupo.",
  "Envoyez une demande privée à une personne ou invitez-la dans un cercle de groupe."
 ],
 [
  "Come vuoi collegarti?",
  "How would you like to connect?",
  "¿Cómo quieres conectar?",
  "Comment souhaitez-vous vous connecter ?"
 ],
 [
  "Cerchia di destinazione",
  "Destination circle",
  "Círculo de destino",
  "Cercle de destination"
 ],
 [
  "Seleziona la cerchia",
  "Select a circle",
  "Selecciona el círculo",
  "Sélectionnez le cercle"
 ],
 [
  "ID pubblico del destinatario",
  "Recipient's public ID",
  "ID público del destinatario",
  "Identifiant public du destinataire"
 ],
 [
  "ID profilo da invitare",
  "Profile ID to invite",
  "ID del perfil que quieres invitar",
  "Identifiant du profil à inviter"
 ],
 [
  "Invia richiesta",
  "Send request",
  "Enviar solicitud",
  "Envoyer la demande"
 ],
 [
  "Singole o di gruppo · gli inviti richiedono sempre l’accettazione",
  "Individual or group circles · invitations always require acceptance",
  "Individuales o de grupo · las invitaciones siempre requieren aceptación",
  "Individuels ou de groupe · les invitations doivent toujours être acceptées"
 ],
 [
  "Filtra le conversazioni",
  "Filter conversations",
  "Filtrar conversaciones",
  "Filtrer les conversations"
 ],
 [
  "Le chat private e di gruppo compaiono quando entri in una cerchia.",
  "Private and group chats appear when you join a circle.",
  "Los chats privados y de grupo aparecen al unirte a un círculo.",
  "Les discussions privées et de groupe apparaissent lorsque vous rejoignez un cercle."
 ],
 [
  "Cerca una persona o un gruppo",
  "Search for a person or group",
  "Busca una persona o un grupo",
  "Rechercher une personne ou un groupe"
 ],
 [
  "Chat riservata ai partecipanti.",
  "Chat restricted to participants.",
  "Chat reservado a los participantes.",
  "Discussion réservée aux participants."
 ],
 [
  "Apri impostazioni aggiuntive",
  "Open additional settings",
  "Abrir ajustes adicionales",
  "Ouvrir les paramètres supplémentaires"
 ],
 [
  "Cambia foto dalla galleria",
  "Change photo from gallery",
  "Cambiar foto desde la galería",
  "Changer la photo depuis la galerie"
 ],
 [
  "Cambia la tua foto profilo",
  "Change your profile picture",
  "Cambia tu foto de perfil",
  "Changer votre photo de profil"
 ],
 [
  "Rimuovi la foto attuale",
  "Remove current picture",
  "Eliminar la foto actual",
  "Supprimer la photo actuelle"
 ],
 [
  "Destinatari SOS",
  "SOS recipients",
  "Destinatarios SOS",
  "Destinataires SOS"
 ],
 [
  "Gestisci destinatari SOS",
  "Manage SOS recipients",
  "Gestionar destinatarios SOS",
  "Gérer les destinataires SOS"
 ],
 [
  "Seleziona chi riceverà gli avvisi d’emergenza",
  "Choose who will receive emergency alerts",
  "Selecciona quién recibirá las alertas de emergencia",
  "Choisissez qui recevra les alertes d’urgence"
 ],
 [
  "Persone da avvisare",
  "People to alert",
  "Personas a las que avisar",
  "Personnes à alerter"
 ],
 [
  "Solo i contatti che hai scelto riceveranno l'avviso.",
  "Only your selected contacts will receive the alert.",
  "Solo los contactos que hayas elegido recibirán la alerta.",
  "Seuls les contacts que vous avez choisis recevront l’alerte."
 ],
 [
  "Salva destinatari SOS",
  "Save SOS recipients",
  "Guardar destinatarios SOS",
  "Enregistrer les destinataires SOS"
 ],
 [
  "Emergenza immediata?",
  "Immediate emergency?",
  "¿Emergencia inmediata?",
  "Urgence immédiate ?"
 ],
 [
  "Per un pericolo reale contatta sempre i soccorsi.",
  "In a real emergency, always contact emergency services.",
  "Ante un peligro real, contacta siempre con los servicios de emergencia.",
  "En cas de danger réel, contactez toujours les secours."
 ],
 [
  "Modalità Pick Pocket",
  "Pick Pocket mode",
  "Modo Pick Pocket",
  "Mode Pick Pocket"
 ],
 [
  "PROTEZIONE ANTIFURTO",
  "ANTI-THEFT PROTECTION",
  "PROTECCIÓN ANTIRROBO",
  "PROTECTION ANTIVOL"
 ],
 [
  "Stato della protezione",
  "Protection status",
  "Estado de la protección",
  "État de la protection"
 ],
 [
  "Gestisci la protezione e la sirena",
  "Manage protection and siren",
  "Gestionar la protección y la sirena",
  "Gérer la protection et la sirène"
 ],
 [
  "Personalizza Pick Pocket",
  "Customize Pick Pocket",
  "Personalizar Pick Pocket",
  "Personnaliser Pick Pocket"
 ],
 [
  "Sensibilità, contatti da avvisare e preferenze",
  "Sensitivity, contacts to alert and preferences",
  "Sensibilidad, contactos a los que avisar y preferencias",
  "Sensibilité, contacts à alerter et préférences"
 ]
]);
 rows.push(...[
 [
  "Attiva Pick Pocket",
  "Enable Pick Pocket",
  "Activar Pick Pocket",
  "Activer Pick Pocket"
 ],
 [
  "Disattiva Pick Pocket",
  "Disable Pick Pocket",
  "Desactivar Pick Pocket",
  "Désactiver Pick Pocket"
 ],
 [
  "Ascolta la sirena",
  "Listen to the siren",
  "Escuchar la sirena",
  "Écouter la sirène"
 ],
 [
  "Rilevamento",
  "Detection",
  "Detección",
  "Détection"
 ],
 [
  "Regola la risposta ai movimenti improvvisi.",
  "Adjust the response to sudden movements.",
  "Ajusta la respuesta a los movimientos bruscos.",
  "Réglez la réaction aux mouvements brusques."
 ],
 [
  "Sensibilità ai movimenti",
  "Motion sensitivity",
  "Sensibilidad al movimiento",
  "Sensibilité aux mouvements"
 ],
 [
  "Normale (consigliata)",
  "Normal (recommended)",
  "Normal (recomendada)",
  "Normale (recommandée)"
 ],
 [
  "Alta · più falsi allarmi",
  "High · more false alarms",
  "Alta · más falsas alarmas",
  "Élevée · plus de fausses alertes"
 ],
 [
  "Molto alta · può aumentare i falsi allarmi",
  "Very high · may increase false alarms",
  "Muy alta · puede aumentar las falsas alarmas",
  "Très élevée · peut augmenter les fausses alertes"
 ],
 [
  "Avvisi ai contatti",
  "Contact alerts",
  "Alertas a contactos",
  "Alertes aux contacts"
 ],
 [
  "Decidi se informare le persone fidate.",
  "Choose whether to notify trusted people.",
  "Decide si quieres avisar a las personas de confianza.",
  "Choisissez si vous souhaitez prévenir vos proches de confiance."
 ],
 [
  "Avvisa i miei contatti se scatta l'allarme",
  "Notify my contacts if the alarm is triggered",
  "Avisar a mis contactos si se activa la alarma",
  "Prévenir mes contacts si l’alarme se déclenche"
 ],
 [
  "Invia un avviso e la posizione solo ai destinatari scelti, quando la connessione è disponibile.",
  "Send an alert and location only to the selected recipients when a connection is available.",
  "Envía una alerta y la ubicación solo a los destinatarios elegidos cuando haya conexión.",
  "Envoyez une alerte et la position uniquement aux destinataires choisis lorsqu’une connexion est disponible."
 ],
 [
  "Scegli chi avvisare:",
  "Choose whom to alert:",
  "Elige a quién avisar:",
  "Choisissez qui alerter :"
 ],
 [
  "Attiva SOS rapido",
  "Enable Quick SOS",
  "Activar SOS rápido",
  "Activer le SOS rapide"
 ],
 [
  "Aggiungi ZYRO SOS alla tendina",
  "Add ZYRO SOS to Quick Settings",
  "Añadir ZYRO SOS a los ajustes rápidos",
  "Ajouter ZYRO SOS aux paramètres rapides"
 ],
 [
  "SOS rapido · tendina Android",
  "Quick SOS · Android Quick Settings",
  "SOS rápido · ajustes rápidos de Android",
  "SOS rapide · paramètres rapides Android"
 ],
 [
  "Invia l'allarme ai contatti SOS autorizzati dalla tendina del tuo telefono, senza cercare il pulsante nell'app.",
  "Send an alert to authorized SOS contacts from your phone’s Quick Settings without opening the app to find the button.",
  "Envía la alerta a los contactos SOS autorizados desde los ajustes rápidos del teléfono, sin buscar el botón en la aplicación.",
  "Envoyez une alerte aux contacts SOS autorisés depuis les paramètres rapides de votre téléphone, sans chercher le bouton dans l’application."
 ],
 [
  "Verifica servizio Android",
  "Check Android service",
  "Comprobar el servicio de Android",
  "Vérifier le service Android"
 ],
 [
  "Impostazioni batteria del telefono",
  "Phone battery settings",
  "Ajustes de batería del teléfono",
  "Paramètres de batterie du téléphone"
 ],
 [
  "Con lo schermo spento il servizio può essere limitato da Android. Lo stato verrà aggiornato quando riapri Zyro 360.",
  "Android may restrict the service when the screen is off. Status will update when you reopen Zyro 360.",
  "Android puede limitar el servicio con la pantalla apagada. El estado se actualizará al volver a abrir Zyro 360.",
  "Android peut limiter le service lorsque l’écran est éteint. L’état sera actualisé à la réouverture de Zyro 360."
 ],
 [
  "VIAGGIA CON PIÙ TRANQUILLITÀ",
  "TRAVEL WITH MORE PEACE OF MIND",
  "VIAJA CON MÁS TRANQUILIDAD",
  "VOYAGEZ PLUS SEREINEMENT"
 ],
 [
  "Avvia accompagnami",
  "Start Walk with me",
  "Iniciar Acompáñame",
  "Démarrer Accompagnez-moi"
 ],
 [
  "Destinazione raggiunta",
  "Destination reached",
  "Destino alcanzado",
  "Destination atteinte"
 ],
 [
  "Annulla",
  "Cancel",
  "Cancelar",
  "Annuler"
 ],
 [
  "Prepara il percorso",
  "Prepare your route",
  "Preparar la ruta",
  "Préparer l’itinéraire"
 ],
 [
  "Destinazione e contatti fidati",
  "Destination and trusted contacts",
  "Destino y contactos de confianza",
  "Destination et contacts de confiance"
 ],
 [
  "Dove vuoi andare?",
  "Where do you want to go?",
  "¿Adónde quieres ir?",
  "Où souhaitez-vous aller ?"
 ],
 [
  "Cerca e conferma la destinazione oppure usa la posizione attuale.",
  "Find and confirm your destination or use your current location.",
  "Busca y confirma el destino o usa tu ubicación actual.",
  "Recherchez et confirmez la destination ou utilisez votre position actuelle."
 ],
 [
  "Via e numero civico",
  "Street and house number",
  "Calle y número",
  "Rue et numéro"
 ],
 [
  "Città",
  "City",
  "Ciudad",
  "Ville"
 ],
 [
  "CAP",
  "Postal code",
  "Código postal",
  "Code postal"
 ],
 [
  "Cerca percorso",
  "Find route",
  "Buscar ruta",
  "Rechercher un itinéraire"
 ],
 [
  "Conferma percorso",
  "Confirm route",
  "Confirmar ruta",
  "Confirmer l’itinéraire"
 ],
 [
  "Usa posizione attuale",
  "Use current location",
  "Usar ubicación actual",
  "Utiliser la position actuelle"
 ],
 [
  "Conferma posizione attuale",
  "Confirm current location",
  "Confirmar ubicación actual",
  "Confirmer la position actuelle"
 ],
 [
  "Verifica sulla mappa",
  "Check on map",
  "Comprobar en el mapa",
  "Vérifier sur la carte"
 ],
 [
  "Scegli manualmente sulla mappa",
  "Choose manually on the map",
  "Elegir manualmente en el mapa",
  "Choisir manuellement sur la carte"
 ],
 [
  "Chi può seguire il tuo percorso?",
  "Who can follow your route?",
  "¿Quién puede seguir tu ruta?",
  "Qui peut suivre votre itinéraire ?"
 ],
 [
  "Manda richiesta",
  "Send request",
  "Enviar solicitud",
  "Envoyer la demande"
 ],
 [
  "UN CONTROLLO IN PIÙ",
  "AN EXTRA CHECK",
  "UNA COMPROBACIÓN MÁS",
  "UNE VÉRIFICATION SUPPLÉMENTAIRE"
 ],
 [
  "Check-in intelligente",
  "Smart check-in",
  "Check-in inteligente",
  "Check-in intelligent"
 ],
 [
  "Programma il check-in",
  "Schedule check-in",
  "Programar check-in",
  "Programmer le check-in"
 ],
 [
  "Orario di conferma e persone da avvisare",
  "Confirmation time and people to alert",
  "Hora de confirmación y personas a las que avisar",
  "Heure de confirmation et personnes à alerter"
 ],
 [
  "Quando vuoi confermare?",
  "When do you want to check in?",
  "¿Cuándo quieres confirmar?",
  "Quand souhaitez-vous confirmer ?"
 ],
 [
  "Tra 15 minuti",
  "In 15 minutes",
  "En 15 minutos",
  "Dans 15 minutes"
 ],
 [
  "Tra 30 minuti",
  "In 30 minutes",
  "En 30 minutos",
  "Dans 30 minutes"
 ],
 [
  "Tra 1 ora",
  "In 1 hour",
  "En 1 hora",
  "Dans 1 heure"
 ],
 [
  "Tra 2 ore",
  "In 2 hours",
  "En 2 horas",
  "Dans 2 heures"
 ],
 [
  "Tra 4 ore",
  "In 4 hours",
  "En 4 horas",
  "Dans 4 heures"
 ],
 [
  "Tra 8 ore",
  "In 8 hours",
  "En 8 horas",
  "Dans 8 heures"
 ],
 [
  "Chi deve ricevere il SOS se non confermi?",
  "Who should receive the SOS if you do not check in?",
  "¿Quién debe recibir el SOS si no confirmas?",
  "Qui doit recevoir le SOS si vous ne confirmez pas ?"
 ],
 [
  "Imposta check-in",
  "Set check-in",
  "Configurar check-in",
  "Configurer le check-in"
 ],
 [
  "✓ Tutto bene",
  "✓ I'm OK",
  "✓ Estoy bien",
  "✓ Tout va bien"
 ],
 [
  "Check-in in corso",
  "Check-in in progress",
  "Check-in en curso",
  "Check-in en cours"
 ],
 [
  "Check-in attivo",
  "Check-in active",
  "Check-in activo",
  "Check-in actif"
 ],
 [
  "Check-in scaduto · SOS automatico attivato",
  "Check-in expired · automatic SOS activated",
  "Check-in vencido · SOS automático activado",
  "Check-in expiré · SOS automatique activé"
 ],
 [
  "Check-in scaduto · SOS non attivato",
  "Check-in expired · SOS not activated",
  "Check-in vencido · SOS no activado",
  "Check-in expiré · SOS non activé"
 ],
 [
  "Richiesta inviata · in attesa di risposta",
  "Request sent · awaiting response",
  "Solicitud enviada · esperando respuesta",
  "Demande envoyée · en attente de réponse"
 ],
 [
  "Imposta data e ora",
  "Set date and time",
  "Configurar fecha y hora",
  "Définir la date et l’heure"
 ],
 [
  "Seleziona data e ora",
  "Select date and time",
  "Seleccionar fecha y hora",
  "Sélectionner la date et l’heure"
 ],
 [
  "Scegli quando prevedi di arrivare.",
  "Choose when you expect to arrive.",
  "Elige cuándo esperas llegar.",
  "Choisissez votre heure d’arrivée prévue."
 ],
 [
  "Chiudi il calendario",
  "Close calendar",
  "Cerrar calendario",
  "Fermer le calendrier"
 ],
 [
  "Mese precedente",
  "Previous month",
  "Mes anterior",
  "Mois précédent"
 ],
 [
  "Mese successivo",
  "Next month",
  "Mes siguiente",
  "Mois suivant"
 ],
 [
  "Scegli il giorno",
  "Choose the day",
  "Elige el día",
  "Choisissez le jour"
 ],
 [
  "Ora",
  "Hour",
  "Hora",
  "Heure"
 ],
 [
  "Minuti",
  "Minutes",
  "Minutos",
  "Minutes"
 ],
 [
  "Cancella",
  "Clear",
  "Borrar",
  "Effacer"
 ],
 [
  "Imposta",
  "Set",
  "Configurar",
  "Définir"
 ],
 [
  "Puoi scegliere una data futura, anche nei prossimi mesi o anni. L’orario deve essere almeno 5 minuti da adesso.",
  "You can choose a future date, even months or years ahead. The time must be at least 5 minutes from now.",
  "Puedes elegir una fecha futura, incluso dentro de meses o años. La hora debe ser al menos 5 minutos a partir de ahora.",
  "Vous pouvez choisir une date future, même dans plusieurs mois ou années. L’heure doit être au moins 5 minutes après maintenant."
 ],
 [
  "Collegato",
  "Connected",
  "Conectado",
  "Connecté"
 ],
 [
  "Non collegato",
  "Disconnected",
  "Desconectado",
  "Déconnecté"
 ],
 [
  "Connessione...",
  "Connecting...",
  "Conectando...",
  "Connexion..."
 ],
 [
  "I miei luoghi · Avvisi di entrata e uscita ›",
  "My places · Arrival and departure alerts ›",
  "Mis lugares · Avisos de entrada y salida ›",
  "Mes lieux · Alertes d’arrivée et de départ ›"
 ],
 [
  "‹ Modalità",
  "‹ Modes",
  "‹ Modos",
  "‹ Modes"
 ],
 [
  "‹ I miei luoghi",
  "‹ My places",
  "‹ Mis lugares",
  "‹ Mes lieux"
 ],
 [
  "Gestisci i tuoi luoghi e ricevi avvisi di entrata e uscita",
  "Manage your places and receive arrival and departure alerts",
  "Gestiona tus lugares y recibe avisos de entrada y salida",
  "Gérez vos lieux et recevez des alertes d’arrivée et de départ"
 ],
 [
  "I tuoi luoghi",
  "Your places",
  "Tus lugares",
  "Vos lieux"
 ],
 [
  "+  Aggiungi luogo",
  "+  Add place",
  "+  Añadir lugar",
  "+  Ajouter un lieu"
 ],
 [
  "Sospendi avvisi di entrata e uscita",
  "Pause arrival and departure alerts",
  "Pausar avisos de entrada y salida",
  "Suspendre les alertes d’arrivée et de départ"
 ],
 [
  "Attiva avvisi di entrata e uscita",
  "Enable arrival and departure alerts",
  "Activar avisos de entrada y salida",
  "Activer les alertes d’arrivée et de départ"
 ],
 [
  "Nome del luogo",
  "Place name",
  "Nombre del lugar",
  "Nom du lieu"
 ],
 [
  "Cerca indirizzo",
  "Search address",
  "Buscar dirección",
  "Rechercher une adresse"
 ],
 [
  "Scegli i destinatari",
  "Choose recipients",
  "Elige los destinatarios",
  "Choisissez les destinataires"
 ],
 [
  "Salva e invia richieste",
  "Save and send requests",
  "Guardar y enviar solicitudes",
  "Enregistrer et envoyer les demandes"
 ],
 [
  "Elimina luogo",
  "Delete place",
  "Eliminar lugar",
  "Supprimer le lieu"
 ],
 [
  "Nessun luogo salvato. Aggiungi Casa, Scuola o Lavoro.",
  "No saved places. Add Home, School or Work.",
  "No hay lugares guardados. Añade Casa, Escuela o Trabajo.",
  "Aucun lieu enregistré. Ajoutez Maison, École ou Travail."
 ],
 [
  "I miei luoghi è disponibile con l’abbonamento unico Zyro 360. Gli avvisi richiedono posizione LIVE attiva e consenso dei destinatari.",
  "My places is available with the Zyro 360 subscription. Alerts require active LIVE location sharing and recipient consent.",
  "Mis lugares está disponible con la suscripción única Zyro 360. Los avisos requieren ubicación LIVE activa y consentimiento de los destinatarios.",
  "Mes lieux est disponible avec l’abonnement Zyro 360. Les alertes nécessitent le partage de position LIVE actif et le consentement des destinataires."
 ],
 [
  "I destinatari ricevono un invito in chat. Solo chi accetta riceverà gli avvisi di entrata e uscita. Per attivarli anche su un luogo già salvato, salvalo di nuovo e attendi la nuova accettazione. La richiesta non condivide l’indirizzo né la posizione GPS.",
  "Recipients receive an invitation in chat. Only those who accept receive arrival and departure alerts. To activate alerts for an existing place, save it again and wait for renewed acceptance. The request does not share the address or GPS location.",
  "Los destinatarios reciben una invitación en el chat. Solo quienes acepten recibirán avisos de entrada y salida. Para activar los avisos en un lugar ya guardado, guárdalo de nuevo y espera la nueva aceptación. La solicitud no comparte la dirección ni la ubicación GPS.",
  "Les destinataires reçoivent une invitation dans la discussion. Seuls ceux qui acceptent recevront les alertes d’arrivée et de départ. Pour activer les alertes d’un lieu déjà enregistré, enregistrez-le à nouveau et attendez la nouvelle acceptation. La demande ne partage ni l’adresse ni la position GPS."
 ]
]);
 rows.push(...[
 [
  "Accedi prima al tuo account.",
  "Sign in to your account first.",
  "Inicia sesión primero en tu cuenta.",
  "Connectez-vous d’abord à votre compte."
 ],
 [
  "Accedi per continuare.",
  "Sign in to continue.",
  "Inicia sesión para continuar.",
  "Connectez-vous pour continuer."
 ],
 [
  "Connessione Internet assente. Riprova quando sei online.",
  "No internet connection. Try again when online.",
  "Sin conexión a Internet. Inténtalo cuando estés en línea.",
  "Pas de connexion Internet. Réessayez lorsque vous êtes en ligne."
 ],
 [
  "Per questa funzione serve l’abbonamento ZYRO 360.",
  "This feature requires a ZYRO 360 subscription.",
  "Esta función requiere la suscripción ZYRO 360.",
  "Cette fonctionnalité nécessite un abonnement ZYRO 360."
 ],
 [
  "Per attivare SOS rapido serve un piano attivo o un account creatore autorizzato.",
  "Quick SOS requires an active plan or an authorized creator account.",
  "SOS rápido requiere un plan activo o una cuenta de creador autorizada.",
  "Le SOS rapide nécessite une offre active ou un compte créateur autorisé."
 ],
 [
  "Serve l’APK Android aggiornato con il pulsante ZYRO SOS.",
  "The updated Android APK with the ZYRO SOS button is required.",
  "Se necesita el APK de Android actualizado con el botón ZYRO SOS.",
  "L’APK Android à jour avec le bouton ZYRO SOS est requis."
 ],
 [
  "Impossibile salvare il consenso SOS su questo telefono.",
  "Could not save SOS consent on this phone.",
  "No se pudo guardar el consentimiento SOS en este teléfono.",
  "Impossible d’enregistrer le consentement SOS sur ce téléphone."
 ],
 [
  "Attivazione SOS non salvata.",
  "SOS activation was not saved.",
  "No se guardó la activación del SOS.",
  "L’activation du SOS n’a pas été enregistrée."
 ],
 [
  "SOS già attivo.",
  "SOS already active.",
  "SOS ya activo.",
  "SOS déjà actif."
 ],
 [
  "SOS non disponibile: occorre un piano ZYRO 360 attivo o un account creatore autorizzato, e almeno un destinatario autorizzato. In emergenza chiama il 112.",
  "SOS unavailable: an active ZYRO 360 plan or authorized creator account and at least one authorized recipient are required. In an emergency, call 112 where available.",
  "SOS no disponible: se requiere un plan ZYRO 360 activo o una cuenta de creador autorizada y al menos un destinatario autorizado. En caso de emergencia, llama al 112 donde esté disponible.",
  "SOS indisponible : une offre ZYRO 360 active ou un compte créateur autorisé et au moins un destinataire autorisé sont nécessaires. En cas d’urgence, appelez le 112 là où il est disponible."
 ],
 [
  "SOS registrato, ma il servizio notifiche non è disponibile. In emergenza chiama il 112.",
  "SOS recorded, but the notification service is unavailable. In an emergency, call 112 where available.",
  "SOS registrado, pero el servicio de notificaciones no está disponible. En caso de emergencia, llama al 112 donde esté disponible.",
  "SOS enregistré, mais le service de notification est indisponible. En cas d’urgence, appelez le 112 là où il est disponible."
 ],
 [
  "SOS attivo, ma non hai selezionato destinatari. Apri Persone invitate.",
  "SOS active, but no recipients selected. Open Invited people.",
  "SOS activo, pero no has seleccionado destinatarios. Abre Personas invitadas.",
  "SOS actif, mais aucun destinataire sélectionné. Ouvrez Personnes invitées."
 ],
 [
  "SOS sulla mappa, ma nessun telefono dei destinatari risulta registrato alle notifiche.",
  "SOS on the map, but no recipient phone is registered for notifications.",
  "SOS en el mapa, pero ningún teléfono destinatario está registrado para recibir notificaciones.",
  "SOS sur la carte, mais aucun téléphone destinataire n’est inscrit aux notifications."
 ],
 [
  "SOS registrato, ma il servizio notifiche non ha accettato l’invio.",
  "SOS recorded, but the notification service did not accept the send.",
  "SOS registrado, pero el servicio de notificaciones no aceptó el envío.",
  "SOS enregistré, mais le service de notification n’a pas accepté l’envoi."
 ],
 [
  "Allarme SOS terminato.",
  "SOS alert ended.",
  "Alerta SOS finalizada.",
  "Alerte SOS terminée."
 ],
 [
  "Android non concede il permesso microfono.",
  "Android did not grant microphone permission.",
  "Android no ha concedido el permiso del micrófono.",
  "Android n’a pas accordé l’autorisation du microphone."
 ],
 [
  "L’audio SOS non è ancora collegato. Verifica il microfono dell’altro telefono.",
  "SOS audio is not connected yet. Check the other phone’s microphone.",
  "El audio SOS aún no está conectado. Comprueba el micrófono del otro teléfono.",
  "L’audio SOS n’est pas encore connecté. Vérifiez le microphone de l’autre téléphone."
 ],
 [
  "Notifiche bloccate nelle impostazioni del dispositivo.",
  "Notifications are blocked in device settings.",
  "Notificaciones bloqueadas en los ajustes del dispositivo.",
  "Notifications bloquées dans les paramètres de l’appareil."
 ],
 [
  "Consenso alle notifiche non concesso.",
  "Notification permission not granted.",
  "Permiso de notificaciones no concedido.",
  "Autorisation de notification non accordée."
 ],
 [
  "Notifiche SOS abilitate.",
  "SOS notifications enabled.",
  "Notificaciones SOS activadas.",
  "Notifications SOS activées."
 ],
 [
  "Destinatari SOS salvati.",
  "SOS recipients saved.",
  "Destinatarios SOS guardados.",
  "Destinataires SOS enregistrés."
 ],
 [
  "Termina prima il tuo SOS.",
  "End your SOS first.",
  "Finaliza primero tu SOS.",
  "Terminez d’abord votre SOS."
 ],
 [
  "Termina prima la chiamata.",
  "End the call first.",
  "Finaliza primero la llamada.",
  "Terminez d’abord l’appel."
 ],
 [
  "Chiamata non disponibile.",
  "Call unavailable.",
  "Llamada no disponible.",
  "Appel indisponible."
 ],
 [
  "Dispositivo non registrato.",
  "Device not registered.",
  "Dispositivo no registrado.",
  "Appareil non enregistré."
 ],
 [
  "Microfono non disponibile. Controlla i permessi Android.",
  "Microphone unavailable. Check Android permissions.",
  "Micrófono no disponible. Comprueba los permisos de Android.",
  "Microphone indisponible. Vérifiez les autorisations Android."
 ],
 [
  "Test inviato. Controlla la notifica e il suono sul telefono.",
  "Test sent. Check the notification and sound on the phone.",
  "Prueba enviada. Comprueba la notificación y el sonido en el teléfono.",
  "Test envoyé. Vérifiez la notification et le son sur le téléphone."
 ],
 [
  "La notifica di prova non è stata accettata. Verifica il collegamento.",
  "The test notification was not accepted. Check the connection.",
  "La notificación de prueba no fue aceptada. Comprueba la conexión.",
  "La notification de test n’a pas été acceptée. Vérifiez la connexion."
 ],
 [
  "Permessi del contatto aggiornati.",
  "Contact permissions updated.",
  "Permisos del contacto actualizados.",
  "Autorisations du contact mises à jour."
 ],
 [
  "Questa cerchia non è disponibile.",
  "This circle is unavailable.",
  "Este círculo no está disponible.",
  "Ce cercle est indisponible."
 ],
 [
  "Gruppo non disponibile.",
  "Group unavailable.",
  "Grupo no disponible.",
  "Groupe indisponible."
 ],
 [
  "Richiesta annullata.",
  "Request cancelled.",
  "Solicitud cancelada.",
  "Demande annulée."
 ],
 [
  "Hai lasciato la cerchia.",
  "You left the circle.",
  "Has salido del círculo.",
  "Vous avez quitté le cercle."
 ],
 [
  "Cerchia eliminata.",
  "Circle deleted.",
  "Círculo eliminado.",
  "Cercle supprimé."
 ],
 [
  "Foto profilo aggiornata.",
  "Profile photo updated.",
  "Foto de perfil actualizada.",
  "Photo de profil mise à jour."
 ],
 [
  "Codice gruppo non valido.",
  "Invalid group code.",
  "Código de grupo no válido.",
  "Code de groupe invalide."
 ],
 [
  "Scegli prima un contatto nella tua cerchia.",
  "Choose a contact in your circle first.",
  "Elige primero un contacto de tu círculo.",
  "Choisissez d’abord un contact dans votre cercle."
 ],
 [
  "Permesso sensori di movimento negato.",
  "Motion sensor permission denied.",
  "Permiso de sensores de movimiento denegado.",
  "Autorisation des capteurs de mouvement refusée."
 ],
 [
  "Inserisci la password del tuo account per fermare l’allarme.",
  "Enter your account password to stop the alarm.",
  "Introduce la contraseña de tu cuenta para detener la alarma.",
  "Saisissez le mot de passe de votre compte pour arrêter l’alarme."
 ],
 [
  "Lingua o account non valido.",
  "Invalid language or account.",
  "Idioma o cuenta no válidos.",
  "Langue ou compte invalide."
 ],
 [
  "Sessione non valida.",
  "Invalid session.",
  "Sesión no válida.",
  "Session invalide."
 ],
 [
  "Database temporaneamente indisponibile: modifica non confermata.",
  "Database temporarily unavailable: change not confirmed.",
  "Base de datos temporalmente no disponible: cambio no confirmado.",
  "Base de données temporairement indisponible : modification non confirmée."
 ],
 [
  "Seleziona prima almeno un destinatario SOS nella sezione Modalità.",
  "Select at least one SOS recipient in Modes first.",
  "Selecciona primero al menos un destinatario SOS en Modos.",
  "Sélectionnez d’abord au moins un destinataire SOS dans Modes."
 ],
 [
  "SOS non disponibile: serve un abbonamento ZYRO 360 attivo. Nessun avviso inviato. Per un pericolo reale chiama il 112.",
  "SOS unavailable: an active ZYRO 360 subscription is required. No alert sent. In a real emergency, call 112 where available.",
  "SOS no disponible: se requiere una suscripción ZYRO 360 activa. No se ha enviado ninguna alerta. En una emergencia real, llama al 112 donde esté disponible.",
  "SOS indisponible : un abonnement ZYRO 360 actif est requis. Aucune alerte envoyée. En cas d’urgence réelle, appelez le 112 là où il est disponible."
 ]
]);
 const table = new Map(rows.map(([it,en,es,fr]) => [it,{it,en,es,fr}]));
 function detected(){ const locale = (navigator.language || 'it').toLowerCase().split('-')[0];return supported.has(locale)?locale:'en'; }
 function read(){try{const v=localStorage.getItem(key);if(supported.has(v))return v;}catch{}return creatorPilot?'it':detected();}
 let locale=creatorPilot?'it':read();
 const t=(value)=>table.get(value)?.[locale] ?? value;
 const records=[];
 const seen=new WeakSet();
 const seenText=new WeakSet();
 const seenAttrs=new WeakMap();
 const attrRecords=[];
 // Only static headings and explicitly scoped controls; capture before translations.
 function capture(root){
   if(!root || seen.has(root))return;
   seen.add(root);
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){
     const node=walker.currentNode, raw=node.data, value=raw.trim();
     if(!table.has(value)||seenText.has(node))continue;
     seenText.add(node);
     records.push({node,value,leading:raw.match(/^\s*/)[0],trailing:raw.match(/\s*$/)[0],last:raw});
   }
   for(const node of [root,...root.querySelectorAll('[aria-label],[placeholder],[title]')]){
     for(const attr of ['aria-label','placeholder','title']){
       const value=node.getAttribute(attr);if(!table.has(value))continue;
       let captured=seenAttrs.get(node);if(!captured){captured=new Set();seenAttrs.set(node,captured);}
       if(captured.has(attr))continue;captured.add(attr);attrRecords.push({node,attr,value,last:value});
     }
   }
 }
 const scopes=['#authScreen .eyebrow','#authScreen h1','#authScreen .auth-copy','#authScreen .auth-tabs','#authForm label','#authScreen .auth-note','#authScreen .tiny-auth','#zyroSettingsTitle','#profileSettingsClose','#zyroSettingsMenu','#settingsDrawerBack','.bottom-nav','#circlesView h2','#circlesView .eyebrow','#modesView h2','#modesView .eyebrow','#modesView .mode-card-title','#chatsView h1','#chatsView h2','#chatsView .eyebrow','#settingsView h1','#settingsView .eyebrow','#settingsView h2','#profileMore','#homeView #mapZoomControls','#homeView .zyro-atlas-legend','#homeView .zyro-command-btn','#homeView #stopSOS','#circlesView .page-heading','#circlesView .zyro-circle-create','#circlesView .panel-title','#circlesView label[for]','#circleName','#profileInviteCircle','#profileInviteId','#circlesView button[type="submit"]','#circlesView .section-head','#modesView .mode-heading','#modesView [data-mode-target]','#modesView .zyro-heading-copy','#modesView .zyro-mode-summary-label','#modesView .sos-section-heading','#modesView #saveSOSRecipients','#modesView .emergency-card','#modesView .pick-section-heading','#chatsView .chat-hero-copy','#chatsView .chat-heading-row','#chatsView .chat-filter-bar','#chatsView .chat-tools-row','#chatsView .chat-search','#chatsView .chat-security-note','#settingsView .profile-heading','#settingsView .profile-id-caption','#settingsView .profile-avatar-camera','#settingsView #avatarRemove'];
 scopes.push(...["#modesView .pick-select-line","#modesView .pick-check-line","#modesView #pickTest","#modesView #zyroNativeCheck","#modesView #zyroNativeBattery","#modesView .zyro-native-monitor-note","#modesView #zyroQuickSos2006 h3","#modesView #zyroQuickSos2006 p","#modesView #zyroQuickSos2006 label","#modesView #zyroQuickSosAddTileMode","#modesView #journeyPanel h3","#modesView #journeyPanel .zyro-v15-field","#modesView #journeyPanel button","#modesView #journeyPanel .zyro-v15-subhead","#modesView #checkinPanel .zyro-v15-field","#modesView #checkinPanel button","#modesView #checkinPanel .zyro-v15-subhead","#zyroJourneyDueDialog .zyro-due-head","#zyroJourneyDueDialog .zyro-due-month-header button","#zyroJourneyDueDialog #zyroDueDayGrid","#zyroJourneyDueDialog .zyro-due-time label","#zyroJourneyDueDialog .zyro-due-note","#zyroJourneyDueDialog .zyro-due-actions"]);

 // Only app-owned controls, never messages, contact names, address strings or form values.
 const dynamic=[
  ['#connectionText',['Connessione...','Collegato','Non collegato']],
  ['#pickArm',['Attiva Pick Pocket','Disattiva Pick Pocket']],
  ['#checkinStatus',['Check-in in corso','Check-in attivo','Check-in scaduto · SOS automatico attivato','Check-in scaduto · SOS non attivato','Richiesta inviata · in attesa di risposta']],
  ['#journeyDueText',['Seleziona data e ora']],
  ['#zyroPlacesEntry .zp-entry',['I miei luoghi · Avvisi di entrata e uscita ›']],
  ['#zyroPlacesPage .zp-back',['‹ Modalità','‹ I miei luoghi']],
  ['#zyroPlacesPage .zp-heading h2',['I miei luoghi']],
  ['#zyroPlacesPage .zp-heading p',['Gestisci i tuoi luoghi e ricevi avvisi di entrata e uscita']],
  ['#zyroPlacesPage .zp-list-title',['I tuoi luoghi']],
  ['#zyroPlacesPage > .zp-primary',['+  Aggiungi luogo']],
  ['#zyroPlacesPage > .zp-btn',['Sospendi avvisi di entrata e uscita','Attiva avvisi di entrata e uscita','‹ Modalità']],
  ['#zyroPlacesPage .zp-form > label',['Nome del luogo','Via e numero civico','Città','CAP']],
  ['#zyroPlacesPage .zp-form > button',['Cerca indirizzo','Salva e invia richieste','Elimina luogo']],
  ['#zyroPlacesPage .zp-contacts > legend',['Scegli i destinatari']],
  ['#zyroPlacesPage .zp-note',['Nessun luogo salvato. Aggiungi Casa, Scuola o Lavoro.','I miei luoghi è disponibile con l’abbonamento unico Zyro 360. Gli avvisi richiedono posizione LIVE attiva e consenso dei destinatari.','I destinatari ricevono un invito in chat. Solo chi accetta riceverà gli avvisi di entrata e uscita. Per attivarli anche su un luogo già salvato, salvalo di nuovo e attendi la nuova accettazione. La richiesta non condivide l’indirizzo né la posizione GPS.']]
 ];
 function syncDynamic(){
  for(const [selector,keys] of dynamic)for(const element of document.querySelectorAll(selector)){
   for(const node of element.childNodes){
    if(node.nodeType!==Node.TEXT_NODE)continue;
    const raw=node.data,value=raw.trim();
    const source=keys.find(k=>Object.values(table.get(k)||{}).includes(value));
    if(!source)continue;
    const next=raw.replace(value,t(source));if(next!==raw)node.data=next;
   }
  }
 }
 function watchDynamic(){
  if(typeof MutationObserver!=='function')return;
  const observer=new MutationObserver(syncDynamic);
  for(const id of ['connectionText','pickArm','checkinStatus','journeyDueText','zyroPlacesEntry','zyroPlacesPage']){
   const element=document.getElementById(id);
   if(element)observer.observe(element,{childList:true,characterData:true,subtree:true});
  }
 }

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
   syncDynamic();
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
 // Each signed-in device session advertises only its own language.
 let notificationSync=null,lastNotificationSync=null;
 function resetPilot(){
   if(!creatorPilot)return;
   if(pilotOwner){locale='it';apply();}
   pilotOwner=null;
   if(pilotButton){pilotButton.hidden=true;pilotButton.style.display='none';}
 }
 function syncPilot(){
   if(!creatorPilot)return true;
   const owner=typeof current!=='undefined'&&current?.me?.isOwner===true?current.me.id:null;
   if(!owner){resetPilot();return false;}
   if(pilotOwner!==owner){resetPilot();pilotOwner=owner;locale=read();apply();}
   if(pilotButton){pilotButton.hidden=false;pilotButton.style.display='';}
   return true;
 }
 function syncNotificationLanguage(userId,force=false){
   if(!syncPilot())return;
   if(typeof current==='undefined'||current?.me?.id!==userId||!userId||typeof post!=='function')return;
   const desired=locale;
   if(notificationSync)return;
   if(!force&&lastNotificationSync?.userId===userId&&lastNotificationSync.language===desired&&Date.now()-lastNotificationSync.at<300000)return;
   notificationSync={userId,language:desired};
   lastNotificationSync={userId,language:desired,at:Date.now()};
   Promise.resolve().then(()=>{
     if(current?.me?.id!==userId)return;
     return post('/api/settings/notification-language',{userId,language:desired});
   }).catch(()=>{}).finally(()=>{
     notificationSync=null;
     if(current?.me?.id&&(current.me.id!==userId||locale!==desired))syncNotificationLanguage(current.me.id,true);
   });
 }
 function change(value){
   if(creatorPilot&&(!pilotOwner||!syncPilot()))return;
   if(!supported.has(value))return;
   locale=value;try{localStorage.setItem(key,value);}catch{}
   apply();
   if(typeof current!=='undefined'&&current?.me?.id)syncNotificationLanguage(current.me.id,true);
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
   if(creatorPilot){pilotButton=button;button.hidden=true;button.style.display='none';}
   button.addEventListener('click',()=>{if(creatorPilot&&!syncPilot())return;if(typeof showProfileSettingsPane==='function')showProfileSettingsPane('language');});
   const auth=document.querySelector('#authScreen .auth-card');
   if(auth&&!creatorPilot){const field=document.createElement('label');field.className='field';const title=document.createElement('span');title.textContent='Lingua';field.append(title,makeSelect());auth.append(field);capture(field);}
   // Capture only after app setup so its Italian text-based setup lookups remain intact.
   for(const selector of scopes)for(const element of document.querySelectorAll(selector))capture(element);
   capture(panel);
   document.querySelector('.auth-tabs')?.addEventListener('click',()=>queueMicrotask(syncAuth));
   apply();
   watchDynamic();
   if(typeof window!=='undefined')window.ZyroLanguagePreview={syncNotificationLanguage,resetPilot,translateMessage(value){
     if(typeof value!=='string')return value;
     const m=/^SOS attivato\. (\d+) invii accettati dal provider; ricezione non garantita\.$/.exec(value);
     if(m){const n=m[1];return ({en:`SOS activated. ${n} sends accepted by the provider; receipt not guaranteed.`,es:`SOS activado. ${n} envíos aceptados por el proveedor; recepción no garantizada.`,fr:`SOS activé. ${n} envois acceptés par le fournisseur ; réception non garantie.`})[locale]||value;}
     return t(value);
   }};
   if(typeof current!=='undefined'&&current?.me?.id)syncNotificationLanguage(current.me.id,true);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();