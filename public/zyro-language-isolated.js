/* Isolated language pilot: text nodes only, no layout, account data or safety logic. */
(() => {
 'use strict';
 const languages=[['it','Italiano'],['en','English'],['es','Español'],['fr','Français']];
 const supported=new Set(languages.map(([code])=>code));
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
 
 rows.push(...[["Lingua dell’app","App language","Idioma de la aplicación","Langue de l’application"],["La lingua scelta viene salvata su questo dispositivo.","Your selected language is saved on this device.","El idioma elegido se guarda en este dispositivo.","La langue choisie est enregistrée sur cet appareil."],["Selezionata","Selected","Seleccionado","Sélectionnée"],["Scegli una lingua","Choose a language","Elige un idioma","Choisissez une langue"],["Foto profilo aggiornata.","Profile photo updated.","Foto de perfil actualizada.","Photo de profil mise à jour."],["Foto profilo rimossa.","Profile photo removed.","Foto de perfil eliminada.","Photo de profil supprimée."],["✓ Profilo salvato.","✓ Profile saved.","✓ Perfil guardado.","✓ Profil enregistré."]]);
 rows.push(...[["Mappa pronta. Attiva la posizione per vedere il tuo punto.","Map ready. Enable location to see your position.","Mapa listo. Activa la ubicación para ver tu posición.","Carte prête. Activez la localisation pour voir votre position."],["Cartografia non disponibile","Map unavailable","Mapa no disponible","Carte indisponible"],["Impossibile caricare la cartografia. Controlla Internet e riprova.","Could not load the map. Check your internet connection and try again.","No se pudo cargar el mapa. Comprueba Internet e inténtalo de nuevo.","Impossible de charger la carte. Vérifiez votre connexion et réessayez."],["Riprova","Try again","Reintentar","Réessayer"],["SOS attivo","SOS active","SOS activo","SOS actif"],["Avviso inviato ai contatti selezionati","Alert sent to selected contacts","Aviso enviado a los contactos seleccionados","Alerte envoyée aux contacts sélectionnés"],["SOS IN CORSO","SOS IN PROGRESS","SOS EN CURSO","SOS EN COURS"],["Audio SOS: non attivo","SOS audio: inactive","Audio SOS: inactivo","Audio SOS : inactif"],["Chiama 112 in emergenza reale","Call 112 in a real emergency","Llama al 112 en una emergencia real","Appelez le 112 en cas d’urgence réelle"],["La condivisione GPS è indipendente dall'SOS.","GPS sharing is independent of SOS.","Compartir el GPS es independiente del SOS.","Le partage GPS est indépendant du SOS."],["Cerchia di gruppo · fino a 20 persone","Group circle · up to 20 people","Círculo de grupo · hasta 20 personas","Cercle de groupe · jusqu’à 20 personnes"],["Singola persona · tu e un contatto","One person · you and a contact","Una persona · tú y un contacto","Une personne · vous et un contact"],["Fino a 20 persone nella stessa cerchia. Ognuno decide se condividere il GPS e con quali contatti autorizzati.","Up to 20 people in one circle. Everyone chooses whether to share GPS and with which authorized contacts.","Hasta 20 personas en un círculo. Cada persona decide si comparte el GPS y con qué contactos autorizados.","Jusqu’à 20 personnes dans un cercle. Chacun choisit de partager ou non sa position GPS et avec quels contacts autorisés."],["Singola persona · invito privato","One person · private invitation","Una persona · invitación privada","Une personne · invitation privée"],["Aggiungi a una cerchia di gruppo","Add to a group circle","Añadir a un círculo de grupo","Ajouter à un cercle de groupe"],["Entra in una cerchia di gruppo","Join a group circle","Unirse a un círculo de grupo","Rejoindre un cercle de groupe"],["Codice della cerchia ricevuto","Received circle code","Código del círculo recibido","Code du cercle reçu"],["Entra","Join","Unirse","Rejoindre"],["Codice di gruppo","Group code","Código de grupo","Code de groupe"],["Copia codice","Copy code","Copiar código","Copier le code"],["Condividi","Share","Compartir","Partager"],["Revoca codice","Revoke code","Revocar código","Révoquer le code"],["Ciao,","Hi,","Hola,","Bonjour,"],["Condivisione disattivata","Sharing disabled","Uso compartido desactivado","Partage désactivé"],["Le protezioni più importanti, sempre a portata di mano.","Your most important protections, always within reach.","Las protecciones más importantes, siempre a mano.","Vos protections essentielles, toujours à portée de main."],["AVVISO D'EMERGENZA","EMERGENCY ALERT","ALERTA DE EMERGENCIA","ALERTE D’URGENCE"],["Monitoraggio Android","Android monitoring","Supervisión de Android","Surveillance Android"],["Stato reale del GPS e dei sensori in background","Actual status of GPS and background sensors","Estado real del GPS y los sensores en segundo plano","État réel du GPS et des capteurs en arrière-plan"],["Controlla se Android ha avviato il servizio.","Check whether Android has started the service.","Comprueba si Android ha iniciado el servicio.","Vérifiez si Android a démarré le service."],["Scegli come farti accompagnare e restare in contatto.","Choose how to be accompanied and stay in touch.","Elige cómo recibir acompañamiento y mantener el contacto.","Choisissez comment être accompagné et rester en contact."],["Percorso in corso","Journey in progress","Trayecto en curso","Trajet en cours"],["Nessuna destinazione confermata","No destination confirmed","Ningún destino confirmado","Aucune destination confirmée"],["Orario previsto di arrivo (facoltativo)","Expected arrival time (optional)","Hora prevista de llegada (opcional)","Heure d’arrivée prévue (facultatif)"],["La tua rete di fiducia","Your trusted network","Tu red de confianza","Votre réseau de confiance"],["Persone della cerchia","Circle members","Personas del círculo","Membres du cercle"],["Vedi contatti, posizione e aggiornamenti","See contacts, location and updates","Ver contactos, ubicación y novedades","Voir les contacts, leur position et les mises à jour"],["Le persone della tua cerchia","People in your circle","Personas de tu círculo","Les personnes de votre cercle"],["Posizione e aggiornamenti condivisi","Shared location and updates","Ubicación y novedades compartidas","Position et mises à jour partagées"],["Abbonamento ZYRO 360","ZYRO 360 subscription","Suscripción ZYRO 360","Abonnement ZYRO 360"],["Piano unico 2,99 € / mese","Single plan €2.99 / month","Plan único 2,99 € / mes","Offre unique 2,99 € / mois"],["Le basi restano gratuite","Basic features remain free","Las funciones básicas siguen siendo gratuitas","Les fonctionnalités de base restent gratuites"],["Mappa, posizione condivisa, cerchie e chat.","Map, shared location, circles and chats.","Mapa, ubicación compartida, círculos y chats.","Carte, position partagée, cercles et discussions."],["PIANO UNICO · TUTTO INCLUSO","SINGLE PLAN · ALL INCLUDED","PLAN ÚNICO · TODO INCLUIDO","OFFRE UNIQUE · TOUT INCLUS"],["Protezione completa per te e la tua cerchia.","Complete protection for you and your circle.","Protección completa para ti y tu círculo.","Protection complète pour vous et votre cercle."],["/ mese","/ month","/ mes","/ mois"],["SOS manuale","Manual SOS","SOS manual","SOS manuel"],["dalla Home ai contatti fidati autorizzati","from Home to authorized trusted contacts","desde Inicio a los contactos de confianza autorizados","depuis l’accueil vers les contacts de confiance autorisés"],["dal pannello rapido Android","from Android Quick Settings","desde los ajustes rápidos de Android","depuis les paramètres rapides Android"],["con scuotimento del telefono","by shaking your phone","agitando el teléfono","en secouant le téléphone"],["sui dispositivi compatibili","on compatible devices","en dispositivos compatibles","sur les appareils compatibles"],["Verifica del tuo piano…","Checking your plan…","Comprobando tu plan…","Vérification de votre offre…"],["Informazioni sul piano unico","Single plan information","Información del plan único","Informations sur l’offre unique"],["Le tue chat private e di gruppo, sempre qui.","Your private and group chats, always here.","Tus chats privados y de grupo, siempre aquí.","Vos discussions privées et de groupe, toujours ici."],["Conversazione","Conversation","Conversación","Conversation"],["Solo membri autorizzati","Authorized members only","Solo miembros autorizados","Membres autorisés uniquement"],["＋ Invita","＋ Invite","＋ Invitar","＋ Inviter"],["Copia","Copy","Copiar","Copier"],["Account personale","Personal account","Cuenta personal","Compte personnel"],["Verifica salvataggio del profilo…","Checking profile storage…","Comprobando el guardado del perfil…","Vérification de l’enregistrement du profil…"],["Un volto familiare per chi fa parte della tua cerchia.","A familiar face for people in your circle.","Un rostro familiar para las personas de tu círculo.","Un visage familier pour les membres de votre cercle."],["Connessione...","Connecting...","Conectando...","Connexion..."],["Collegato","Connected","Conectado","Connecté"],["Non collegato","Disconnected","Desconectado","Déconnecté"]]);
 rows.push(...[["Con il collegamento singolo la cerchia privata si crea automaticamente soltanto quando l’invito viene accettato.","A private circle is created automatically only when the one-to-one invitation is accepted.","El círculo privado se crea automáticamente solo cuando se acepta la invitación individual.","Le cercle privé est créé automatiquement uniquement lorsque l’invitation individuelle est acceptée."],["Un codice specifico per la cerchia ti collega alla stessa mappa e alla stessa chat, fino a 20 persone.","A circle-specific code connects you to the same map and chat, for up to 20 people.","Un código específico del círculo te conecta al mismo mapa y chat, hasta 20 personas.","Un code propre au cercle vous connecte à la même carte et discussion, jusqu’à 20 personnes."],["Entrando accetti di far parte della cerchia. La tua posizione non viene condivisa automaticamente: gestisci GPS e permessi per ogni contatto.","By joining, you agree to be part of the circle. Your location is not shared automatically: manage GPS and permissions for each contact.","Al unirte aceptas formar parte del círculo. Tu ubicación no se comparte automáticamente: gestiona el GPS y los permisos de cada contacto.","En rejoignant le cercle, vous acceptez d’en faire partie. Votre position n’est pas partagée automatiquement : gérez le GPS et les autorisations de chaque contact."],["CODICE DELLA CERCHIA · PIÙ PERSONE · 24 ORE","CIRCLE CODE · MULTIPLE PEOPLE · 24 HOURS","CÓDIGO DEL CÍRCULO · VARIAS PERSONAS · 24 HORAS","CODE DU CERCLE · PLUSIEURS PERSONNES · 24 HEURES"],["Il codice può essere usato da più persone. Generandone uno nuovo, quello precedente viene revocato.","Multiple people can use the code. Generating a new one revokes the previous code.","Varias personas pueden usar el código. Al generar uno nuevo, se revoca el anterior.","Plusieurs personnes peuvent utiliser le code. En générer un nouveau révoque le précédent."],["Prepara la lista dei destinatari. L’invio SOS rapido richiede l’abbonamento unico ZYRO 360 attivo; il GPS può essere condiviso solo con i destinatari durante l’allarme.","Prepare your recipient list. Quick SOS requires an active ZYRO 360 subscription; GPS may be shared only with recipients during the alert.","Prepara la lista de destinatarios. El SOS rápido requiere una suscripción ZYRO 360 activa; el GPS solo puede compartirse con los destinatarios durante la alerta.","Préparez la liste des destinataires. Le SOS rapide nécessite un abonnement ZYRO 360 actif ; le GPS ne peut être partagé qu’avec les destinataires pendant l’alerte."],["Utenti: piano da 2,99 €/mese. Account creatore autorizzato: accesso gratuito. Prima seleziona i destinatari SOS.","Users: €2.99/month plan. Authorized creator account: free access. Select SOS recipients first.","Usuarios: plan de 2,99 €/mes. Cuenta de creador autorizada: acceso gratuito. Selecciona primero los destinatarios SOS.","Utilisateurs : offre à 2,99 €/mois. Compte créateur autorisé : accès gratuit. Sélectionnez d’abord les destinataires SOS."],["Rileva uno strappo brusco con i sensori del telefono e prova ad avviare una sirena.","Detect a sudden snatch using the phone's sensors and attempt to trigger a siren.","Detecta un tirón brusco mediante los sensores del teléfono e intenta activar una sirena.","Détecte un arrachement brusque grâce aux capteurs du téléphone et tente de déclencher une sirène."],["Protezione disattivata. Attiva Pick Pocket e autorizza i sensori. Nell’app Android il monitoraggio continua anche in background e a schermo spento.","Protection disabled. Enable Pick Pocket and authorize sensors. In the Android app, monitoring continues in the background and with the screen off.","Protección desactivada. Activa Pick Pocket y autoriza los sensores. En Android, la supervisión continúa en segundo plano y con la pantalla apagada.","Protection désactivée. Activez Pick Pocket et autorisez les capteurs. Sur Android, la surveillance continue en arrière-plan et écran éteint."],["Invia una richiesta in chat. Quando almeno un contatto accetta, avvia Accompagnami. Puoi confermare l’arrivo o annullare in qualsiasi momento.","Send a chat request. When at least one contact accepts, start Accompany Me. You can confirm arrival or cancel at any time.","Envía una solicitud por chat. Cuando al menos un contacto acepte, inicia Acompáñame. Puedes confirmar la llegada o cancelar en cualquier momento.","Envoyez une demande par discussion. Lorsqu’au moins un contact accepte, lancez Accompagnez-moi. Vous pouvez confirmer votre arrivée ou annuler à tout moment."],["Il destinatario riceve la richiesta in chat. Il monitoraggio del viaggio e l’eventuale controllo SOS iniziano solo dopo Avvia accompagnami.","The recipient receives the request in chat. Journey monitoring and any SOS check begin only after you start Accompany Me.","El destinatario recibe la solicitud por chat. El seguimiento del trayecto y el posible control SOS empiezan solo al iniciar Acompáñame.","Le destinataire reçoit la demande par discussion. Le suivi du trajet et l’éventuel contrôle SOS ne commencent qu’après le lancement d’Accompagnez-moi."],["Prima abilita questi contatti alla ricezione SOS in Profilo → Persone invitate. La protezione automatica richiede notifiche configurate e un server sempre attivo.","First allow these contacts to receive SOS under Profile → Invited people. Automatic protection requires configured notifications and an always-on server.","Primero habilita la recepción SOS para estos contactos en Perfil → Personas invitadas. La protección automática requiere notificaciones configuradas y un servidor siempre activo.","Autorisez d’abord ces contacts à recevoir les SOS dans Profil → Personnes invitées. La protection automatique nécessite des notifications configurées et un serveur toujours actif."],["Controlla le persone collegate senza affollare la schermata.","Check connected people without cluttering the screen.","Consulta las personas conectadas sin saturar la pantalla.","Consultez les personnes connectées sans encombrer l’écran."],["Prezzi e strumenti aggiuntivi, solo quando ti servono.","Pricing and extra tools, only when you need them.","Precios y herramientas adicionales, solo cuando los necesites.","Tarifs et outils supplémentaires, uniquement lorsque vous en avez besoin."],["Navigazione SOS verso il contatto in difficoltà, con GPS e consenso","SOS navigation to a contact in distress, with GPS and consent","Navegación SOS hacia el contacto en dificultades, con GPS y consentimiento","Navigation SOS vers le contact en difficulté, avec GPS et consentement"],["Pick Pocket avanzata e blocco schermo locale con permessi Android","Advanced Pick Pocket and local screen lock with Android permissions","Pick Pocket avanzado y bloqueo local de pantalla con permisos Android","Pick Pocket avancé et verrouillage local de l’écran avec les autorisations Android"],["Audio SOS soltanto con consenso esplicito","SOS audio only with explicit consent","Audio SOS solo con consentimiento explícito","Audio SOS uniquement avec consentement explicite"],["Accompagnami e Check-in","Accompany Me and Check-in","Acompáñame y Check-in","Accompagnez-moi et Check-in"],["Squillo e blocco da remoto soltanto con autorizzazione del proprietario e permessi Android","Remote ringing and locking only with owner authorization and Android permissions","Timbre y bloqueo remotos solo con autorización del propietario y permisos Android","Sonnerie et verrouillage à distance uniquement avec l’autorisation du propriétaire et les permissions Android"],["Apri Google Play · piano unico 2,99 €/mese","Open Google Play · single plan €2.99/month","Abrir Google Play · plan único 2,99 €/mes","Ouvrir Google Play · offre unique 2,99 €/mois"],["Emergenza? Chiama il","Emergency? Call","¿Emergencia? Llama al","Urgence ? Appelez le"],["sempre gratuito ↗","always free ↗","siempre gratuito ↗","toujours gratuit ↗"],["CODICE GRUPPO · PIÙ PERSONE · 24 ORE","GROUP CODE · MULTIPLE PEOPLE · 24 HOURS","CÓDIGO DE GRUPO · VARIAS PERSONAS · 24 HORAS","CODE DE GROUPE · PLUSIEURS PERSONNES · 24 HEURES"],["Rigenerando il codice, quello precedente non sarà più valido.","Regenerating the code invalidates the previous one.","Al regenerar el código, el anterior dejará de ser válido.","La régénération du code invalide le précédent."],["✅ Sono arrivato","✅ I've arrived","✅ He llegado","✅ Je suis arrivé"],["🏠 Sto tornando","🏠 I'm heading back","🏠 Estoy volviendo","🏠 Je rentre"],["❤️ Tutto bene","❤️ All good","❤️ Todo bien","❤️ Tout va bien"],["📞 Chiamami","📞 Call me","📞 Llámame","📞 Appelle-moi"],["Scegli dalla galleria","Choose from gallery","Elegir de la galería","Choisir dans la galerie"],["Le tue foto preferite","Your favorite photos","Tus fotos favoritas","Vos photos préférées"],["Solo le persone delle tue cerchie vedranno questa foto.","Only people in your circles will see this photo.","Solo las personas de tus círculos verán esta foto.","Seules les personnes de vos cercles verront cette photo."],["Avvisi SOS","SOS alerts","Alertas SOS","Alertes SOS"],["Ricevi notifiche se una persona della tua cerchia chiede aiuto","Receive notifications when someone in your circle asks for help","Recibe notificaciones cuando alguien de tu círculo pide ayuda","Recevez des notifications lorsqu’une personne de votre cercle demande de l’aide"],["Attiva notifiche","Enable notifications","Activar notificaciones","Activer les notifications"],["Le notifiche dipendono dal supporto del browser e dalle impostazioni del dispositivo.","Notifications depend on browser support and device settings.","Las notificaciones dependen del navegador y los ajustes del dispositivo.","Les notifications dépendent de la compatibilité du navigateur et des paramètres de l’appareil."],["🔔 Prova notifiche con un contatto","🔔 Test notifications with a contact","🔔 Probar notificaciones con un contacto","🔔 Tester les notifications avec un contact"],["Invia un semplice avviso di verifica. Non avvia SOS, non invia la posizione e non apre il microfono.","Send a simple test alert. It does not activate SOS, send location or turn on the microphone.","Envía una alerta de prueba. No activa el SOS, no envía la ubicación ni abre el micrófono.","Envoyez une simple alerte de test. Elle ne déclenche pas de SOS, n’envoie pas la position et n’active pas le microphone."],["Scegli chi deve riceverlo","Choose who should receive it","Elige quién debe recibirlo","Choisissez qui doit le recevoir"],["Nessun contatto nella cerchia","No contacts in the circle","No hay contactos en el círculo","Aucun contact dans le cercle"],["Invia notifica di prova","Send test notification","Enviar notificación de prueba","Envoyer une notification de test"],["Richiede due account collegati in una cerchia e le notifiche abilitate sul telefono destinatario.","Requires two accounts connected in a circle and notifications enabled on the recipient's phone.","Requiere dos cuentas conectadas en un círculo y notificaciones activadas en el teléfono del destinatario.","Nécessite deux comptes liés dans un cercle et les notifications activées sur le téléphone du destinataire."],["Posizione e audio sono controllati da te.","You control location and audio.","Tú controlas la ubicación y el audio.","Vous contrôlez la position et l’audio."],["In Italia e nell'UE il numero unico è 112","In Italy and the EU, the emergency number is 112","En Italia y la UE, el número de emergencias es el 112","En Italie et dans l’UE, le numéro d’urgence est le 112"],["Segnala un abuso","Report abuse","Denunciar un abuso","Signaler un abus"],["Puoi segnalare un membro della tua cerchia per un comportamento scorretto. La segnalazione è riservata all’amministratore.","You can report a circle member for misconduct. Only the administrator can see the report.","Puedes denunciar a un miembro de tu círculo por conducta indebida. Solo el administrador puede ver la denuncia.","Vous pouvez signaler un membre de votre cercle pour comportement inapproprié. Seul l’administrateur peut consulter le signalement."],["Utente da segnalare","User to report","Usuario que denunciar","Utilisateur à signaler"],["Seleziona un contatto","Select a contact","Selecciona un contacto","Sélectionnez un contact"],["Motivo della segnalazione","Reason for report","Motivo de la denuncia","Motif du signalement"],["Invia segnalazione","Submit report","Enviar denuncia","Envoyer le signalement"],["Le mie segnalazioni","My reports","Mis denuncias","Mes signalements"],["Aggiorna messaggi","Refresh messages","Actualizar mensajes","Actualiser les messages"],["Caricamento messaggi…","Loading messages…","Cargando mensajes…","Chargement des messages…"],["ACCESSO ESCLUSIVO","EXCLUSIVE ACCESS","ACCESO EXCLUSIVO","ACCÈS EXCLUSIF"],["Centro amministratore","Admin center","Centro de administración","Centre d’administration"],["Segnalazioni","Reports","Denuncias","Signalements"],["Utenti registrati","Registered users","Usuarios registrados","Utilisateurs inscrits"],["🔐 Recupero credenziali","🔐 Account recovery","🔐 Recuperación de credenciales","🔐 Récupération des identifiants"],["Aggiorna elenco","Refresh list","Actualizar lista","Actualiser la liste"],["Casi archiviati","Archived cases","Casos archivados","Dossiers archivés"],["Da esaminare","To review","Por revisar","À examiner"],["Archivia tutte le schede","Archive all records","Archivar todas las fichas","Archiver toutes les fiches"],["Registro attività amministrative","Admin activity log","Registro de actividad administrativa","Journal des activités administratives"],["Il tuo ID profilo","Your profile ID","Tu ID de perfil","Votre identifiant de profil"],["Condividilo per ricevere richieste di invito. L’ID interno dell’account rimane privato.","Share it to receive invitations. Your internal account ID remains private.","Compártelo para recibir invitaciones. El ID interno de la cuenta sigue siendo privado.","Partagez-le pour recevoir des invitations. L’identifiant interne du compte reste privé."],["Copia ID profilo","Copy profile ID","Copiar ID de perfil","Copier l’identifiant de profil"],["Conferma la password di ZYRO 360","Confirm your ZYRO 360 password","Confirma tu contraseña de ZYRO 360","Confirmez votre mot de passe ZYRO 360"],["Scrivi ELIMINA per confermare","Type ELIMINA to confirm","Escribe ELIMINA para confirmar","Saisissez ELIMINA pour confirmer"],["Elimina definitivamente il mio account","Permanently delete my account","Eliminar definitivamente mi cuenta","Supprimer définitivement mon compte"],["Esci dal mio account","Sign out of my account","Cerrar sesión de mi cuenta","Me déconnecter de mon compte"],["SOS rapido Android","Android Quick SOS","SOS rápido Android","SOS rapide Android"],["Piano unico 2,99 €/mese per gli account personali","Single plan €2.99/month for personal accounts","Plan único 2,99 €/mes para cuentas personales","Offre unique 2,99 €/mois pour les comptes personnels"],["Consenti SOS rapido dalla tendina Android","Allow Quick SOS from Android Quick Settings","Permitir SOS rápido desde los ajustes rápidos de Android","Autoriser le SOS rapide depuis les paramètres rapides Android"],["Leggi come funziona","Read how it works","Lee cómo funciona","Découvrez le fonctionnement"],["LA TUA GUIDA","YOUR GUIDE","TU GUÍA","VOTRE GUIDE"],["Scopri ZYRO 360","Discover ZYRO 360","Descubre ZYRO 360","Découvrez ZYRO 360"],["Ogni funzione, spiegata passo dopo passo.","Every feature explained step by step.","Cada función explicada paso a paso.","Chaque fonctionnalité expliquée étape par étape."],["Inizia da qui","Start here","Empieza aquí","Commencez ici"],["Home: mappa e posizione","Home: map and location","Inicio: mapa y ubicación","Accueil : carte et position"],["Collegamento privato tramite ID profilo","Private connection via profile ID","Conexión privada mediante ID de perfil","Connexion privée par identifiant de profil"],["Cerchia di gruppo: famiglia e amici","Group circle: family and friends","Círculo de grupo: familia y amigos","Cercle de groupe : famille et amis"],["Persone invitate: scegli i permessi per ogni contatto","Invited people: choose permissions for each contact","Personas invitadas: elige los permisos de cada contacto","Personnes invitées : choisissez les autorisations de chaque contact"],["Chat riservata","Private chat","Chat privado","Discussion privée"],["SOS rapido: invia un avviso ai tuoi contatti","Quick SOS: send an alert to your contacts","SOS rápido: envía una alerta a tus contactos","SOS rapide : envoyez une alerte à vos contacts"],["SOS con posizione e indirizzo","SOS with location and address","SOS con ubicación y dirección","SOS avec position et adresse"],["Audio SOS: come attivare il microfono","SOS audio: how to enable the microphone","Audio SOS: cómo activar el micrófono","Audio SOS : comment activer le microphone"],["Pick Pocket: allarme e blocco automatico","Pick Pocket: alarm and automatic lock","Pick Pocket: alarma y bloqueo automático","Pick Pocket : alarme et verrouillage automatique"],["Allarme antifurto attivo","Anti-theft alarm active","Alarma antirrobo activa","Alarme antivol active"],["Movimento sospetto rilevato. Potrebbe trattarsi di un falso allarme.","Suspicious movement detected. This may be a false alarm.","Movimiento sospechoso detectado. Puede ser una falsa alarma.","Mouvement suspect détecté. Il peut s’agir d’une fausse alerte."],["Disattiva sirena e allarme","Turn off siren and alarm","Desactivar sirena y alarma","Désactiver la sirène et l’alarme"],["Verifica la destinazione sulla mappa","Check destination on the map","Comprueba el destino en el mapa","Vérifiez la destination sur la carte"],["Imposta","Set","Establecer","Définir"],["Hai un nuovo messaggio","You have a new message","Tienes un nuevo mensaje","Vous avez un nouveau message"],["Apri e rispondi","Open and reply","Abrir y responder","Ouvrir et répondre"],["Ho letto","I've read it","Lo he leído","J’ai lu"],["Più tardi","Later","Más tarde","Plus tard"],["🎧 Audio SOS in diretta","🎧 Live SOS audio","🎧 Audio SOS en directo","🎧 Audio SOS en direct"],["Imposta data e ora","Set date and time","Establecer fecha y hora","Définir la date et l’heure"],["Scegli quando prevedi di arrivare.","Choose when you expect to arrive.","Elige cuándo esperas llegar.","Choisissez votre heure d’arrivée prévue."],["Mese precedente","Previous month","Mes anterior","Mois précédent"],["Mese successivo","Next month","Mes siguiente","Mois suivant"]]);
 rows.push(...[["Per il controllo alla scadenza scegli data e ora (almeno 5 minuti da adesso, anche nei mesi successivi). Se l’arrivo non è stato confermato o rilevato dal GPS, il server tenterà un SOS automatico. Servono database persistente, notifiche configurate e server sempre attivo. Il GPS può non funzionare in background; l’avviso non sostituisce il 112.","For a deadline check, choose a date and time (at least 5 minutes from now, including future months). If arrival is not confirmed or detected by GPS, the server will attempt an automatic SOS. Persistent storage, configured notifications and an always-on server are required. GPS may not work in the background; the alert does not replace 112.","Para controlar el plazo, elige fecha y hora (al menos 5 minutos desde ahora, incluso en meses posteriores). Si la llegada no se confirma ni se detecta por GPS, el servidor intentará enviar un SOS automático. Se requieren almacenamiento persistente, notificaciones configuradas y un servidor siempre activo. El GPS puede no funcionar en segundo plano; el aviso no sustituye al 112.","Pour le contrôle à échéance, choisissez une date et une heure (au moins 5 minutes à partir de maintenant, y compris les mois suivants). Si l’arrivée n’est ni confirmée ni détectée par GPS, le serveur tentera un SOS automatique. Un stockage persistant, des notifications configurées et un serveur toujours actif sont nécessaires. Le GPS peut ne pas fonctionner en arrière-plan ; l’alerte ne remplace pas le 112."],["Imposta un orario entro cui premere «Tutto bene». Se non confermi entro la scadenza, il server tenta un SOS automatico ai contatti selezionati e autorizzati. Dopo la conferma ogni destinatario può rimuovere la scheda conclusa con la X accanto al nickname. La mancata risposta non dimostra da sola un’emergenza.","Set a deadline for pressing “All good”. If you do not confirm by then, the server attempts an automatic SOS to selected authorized contacts. After confirmation, recipients can dismiss the completed card with the X next to the nickname. No response alone does not establish an emergency.","Establece una hora límite para pulsar «Todo bien». Si no confirmas a tiempo, el servidor intenta enviar un SOS automático a los contactos seleccionados y autorizados. Tras confirmar, cada destinatario puede quitar la tarjeta finalizada con la X junto al apodo. La falta de respuesta por sí sola no demuestra una emergencia.","Fixez une heure limite pour appuyer sur « Tout va bien ». Sans confirmation avant l’échéance, le serveur tente un SOS automatique aux contacts sélectionnés et autorisés. Après confirmation, chaque destinataire peut fermer la fiche terminée avec le X à côté du pseudo. L’absence de réponse ne prouve pas à elle seule une urgence."],["Crea il tuo account, scegli nome e foto dal Profilo e apri «Abilita permessi». Autorizza soltanto le funzioni che vuoi usare: posizione per il GPS, notifiche per gli avvisi, microfono per l’audio SOS e sensori per Pick Pocket. I permessi da soli non avviano la condivisione né il microfono.","Create your account, choose a name and photo in Profile and open “Enable permissions”. Authorize only the features you want to use: location for GPS, notifications for alerts, microphone for SOS audio and sensors for Pick Pocket. Permissions alone do not start sharing or activate the microphone.","Crea tu cuenta, elige nombre y foto en Perfil y abre «Habilitar permisos». Autoriza solo las funciones que quieras usar: ubicación para GPS, notificaciones para avisos, micrófono para audio SOS y sensores para Pick Pocket. Los permisos por sí solos no activan el uso compartido ni el micrófono.","Créez votre compte, choisissez votre nom et votre photo dans Profil et ouvrez « Activer les autorisations ». Autorisez uniquement les fonctions souhaitées : localisation pour le GPS, notifications pour les alertes, microphone pour l’audio SOS et capteurs pour Pick Pocket. Les autorisations seules ne démarrent ni le partage ni le microphone."],["Ogni account dispone di un ID pubblico univoco, associato al nome di registrazione. In Cerchie scegli «Singola persona», inserisci l’ID e invia la richiesta. Non devi creare prima una cerchia: il destinatario può accettare, rifiutare oppure bloccare ulteriori inviti.","Every account has a unique public ID linked to its registration name. In Circles, choose “One person”, enter the ID and send the request. You do not need to create a circle first: the recipient can accept, decline or block further invitations.","Cada cuenta tiene un ID público único asociado al nombre de registro. En Círculos, elige «Una persona», introduce el ID y envía la solicitud. No tienes que crear un círculo primero: el destinatario puede aceptar, rechazar o bloquear futuras invitaciones.","Chaque compte possède un identifiant public unique associé au nom d’inscription. Dans Cercles, choisissez « Une personne », saisissez l’identifiant et envoyez la demande. Il n’est pas nécessaire de créer un cercle auparavant : le destinataire peut accepter, refuser ou bloquer les invitations suivantes."],["Soltanto dopo l’accettazione","Only after acceptance","Solo después de la aceptación","Uniquement après acceptation"],["viene creata automaticamente una cerchia privata fra voi due, con chat individuale. Nessuna richiesta accende automaticamente GPS, SOS o microfono.","a private circle is created automatically between you two, with an individual chat. No request automatically activates GPS, SOS or the microphone.","se crea automáticamente un círculo privado entre vosotros, con chat individual. Ninguna solicitud activa automáticamente el GPS, SOS o micrófono.","un cercle privé est créé automatiquement entre vous deux, avec une discussion individuelle. Aucune demande n’active automatiquement le GPS, le SOS ou le microphone."],["Uscire dalla cerchia:","Leaving the circle:","Salir del círculo:","Quitter le cercle :"],["se non fate più parte di nessun’altra cerchia in comune, vengono revocati i permessi GPS, SOS, ascolto audio e controllo remoto concessi a quel contatto.","if you no longer share any other circle, the GPS, SOS, audio listening and remote control permissions granted to that contact are revoked.","si ya no compartís ningún otro círculo, se revocan los permisos GPS, SOS, escucha de audio y control remoto concedidos a ese contacto.","si vous n’avez plus aucun autre cercle en commun, les autorisations GPS, SOS, écoute audio et contrôle à distance accordées à ce contact sont révoquées."],["Apri Chat e scegli una conversazione con un amico o con la famiglia. Puoi inviare messaggi, fotografie e risposte rapide, per esempio «Sono arrivato/a» o «Puoi chiamarmi?». Le conversazioni sono riservate ai partecipanti autorizzati.","Open Chats and select a conversation with a friend or family. You can send messages, photos and quick replies, such as “I've arrived” or “Can you call me?”. Conversations are restricted to authorized participants.","Abre Chats y elige una conversación con un amigo o la familia. Puedes enviar mensajes, fotos y respuestas rápidas, como «He llegado» o «¿Puedes llamarme?». Las conversaciones están reservadas a participantes autorizados.","Ouvrez Discussions et choisissez une conversation avec un ami ou votre famille. Vous pouvez envoyer des messages, photos et réponses rapides, par exemple « Je suis arrivé(e) » ou « Peux-tu m’appeler ? ». Les conversations sont réservées aux participants autorisés."],["L’arrivo effettivo della notifica non è garantito","Actual notification delivery is not guaranteed","La entrega efectiva de la notificación no está garantizada","La réception effective de la notification n’est pas garantie"],["e dipende da rete, server, notifiche e dispositivo. La chiamata al 112 resta la soluzione per un pericolo reale.","and depends on the network, server, notifications and device. Calling 112 remains the appropriate response to a real emergency.","y depende de la red, el servidor, las notificaciones y el dispositivo. Llamar al 112 sigue siendo la respuesta adecuada ante un peligro real.","et dépend du réseau, du serveur, des notifications et de l’appareil. Appeler le 112 reste la réponse adaptée à un danger réel."],["Dalla Home premi «Invia SOS» per attivare rapidamente l’allarme sul server.","From Home, press “Send SOS” to quickly activate the alert on the server.","En Inicio, pulsa «Enviar SOS» para activar rápidamente la alarma en el servidor.","Depuis l’accueil, appuyez sur « Envoyer un SOS » pour activer rapidement l’alerte sur le serveur."],["SOS rapido è compreso nel piano unico ZYRO 360 da 2,99 €/mese.","Quick SOS is included in the ZYRO 360 single plan at €2.99/month.","El SOS rápido está incluido en el plan único ZYRO 360 de 2,99 €/mes.","Le SOS rapide est inclus dans l’offre unique ZYRO 360 à 2,99 €/mois."],["La ricerca invia l'indirizzo inserito al fornitore di geocodifica. Dati cartografici © OpenStreetMap contributors.","The search sends the entered address to the geocoding provider. Map data © OpenStreetMap contributors.","La búsqueda envía la dirección introducida al proveedor de geocodificación. Datos cartográficos © OpenStreetMap contributors.","La recherche envoie l’adresse saisie au fournisseur de géocodage. Données cartographiques © OpenStreetMap contributors."],["Conferme, aggiornamenti e risposte private dall'Amministrazione Zyro 360.","Confirmations, updates and private replies from Zyro 360 Administration.","Confirmaciones, novedades y respuestas privadas de la Administración de Zyro 360.","Confirmations, mises à jour et réponses privées de l’administration Zyro 360."],["Le comunicazioni sono private. Non viene mostrato al segnalato chi ha inviato la segnalazione.","Communications are private. The reported person is not shown who submitted the report.","Las comunicaciones son privadas. No se muestra a la persona denunciada quién envió la denuncia.","Les communications sont privées. L’identité de l’auteur du signalement n’est pas affichée à la personne signalée."],["Scegli quali funzioni autorizzare sul tuo telefono. I permessi non attivano automaticamente la condivisione della posizione o del microfono.","Choose which features to authorize on your phone. Permissions do not automatically start location sharing or activate the microphone.","Elige qué funciones autorizar en tu teléfono. Los permisos no activan automáticamente el uso compartido de ubicación ni el micrófono.","Choisissez les fonctions à autoriser sur votre téléphone. Les autorisations n’activent pas automatiquement le partage de position ni le microphone."],["Messaggi, richieste SOS e avvisi importanti.","Messages, SOS requests and important alerts.","Mensajes, solicitudes SOS y avisos importantes.","Messages, demandes SOS et alertes importantes."],["Verifica notifiche","Check notifications","Comprobar notificaciones","Vérifier les notifications"],["Riprova collegamento","Retry connection","Reintentar conexión","Réessayer la connexion"],["Verifica posizione","Check location","Comprobar ubicación","Vérifier la localisation"],["Verifica microfono","Check microphone","Comprobar micrófono","Vérifier le microphone"],["Verifica sensori","Check sensors","Comprobar sensores","Vérifier les capteurs"],["Permesso GPS da verificare.","GPS permission needs checking.","Permiso GPS por comprobar.","Autorisation GPS à vérifier."],["Autorizzazione da verificare.","Permission needs checking.","Autorización por comprobar.","Autorisation à vérifier."],["Autorizza i sensori per attivare la funzione.","Authorize sensors to enable this feature.","Autoriza los sensores para activar la función.","Autorisez les capteurs pour activer la fonction."]]);
 rows.push(...[["Da qui puoi decidere chi e cosa vuoi abilitare della tua cerchia.","Here you can choose who and what to authorize in your circle.","Aquí puedes decidir a quién y qué autorizar en tu círculo.","Ici, vous pouvez choisir qui et quoi autoriser dans votre cercle."],["Nessuna persona collegata. Invita amici e familiari dalla sezione Cerchie.","No connected people. Invite friends and family from Circles.","No hay personas conectadas. Invita a amigos y familiares desde Círculos.","Aucune personne connectée. Invitez vos amis et votre famille depuis Cercles."],["Condividi la tua posizione soltanto con i contatti che autorizzi.","Share your location only with contacts you authorize.","Comparte tu ubicación solo con los contactos que autorices.","Partagez votre position uniquement avec les contacts que vous autorisez."],["Disattiva GPS LIVE","Turn off LIVE GPS","Desactivar GPS en directo","Désactiver le GPS en direct"],["Attiva GPS LIVE","Enable LIVE GPS","Activar GPS en directo","Activer le GPS en direct"],["Posizione LIVE attiva","LIVE location enabled","Ubicación en directo activa","Position en direct activée"],["Posizione LIVE disattivata","LIVE location disabled","Ubicación en directo desactivada","Position en direct désactivée"],["I permessi dei contatti non attivano automaticamente il GPS LIVE.","Contact permissions do not automatically enable LIVE GPS.","Los permisos de contactos no activan automáticamente el GPS en directo.","Les autorisations des contacts n’activent pas automatiquement le GPS en direct."],["Invitato da te","Invited by you","Invitado por ti","Invité par vous"],["Nella cerchia","In your circle","En tu círculo","Dans votre cercle"],["Nascondi opzioni","Hide options","Ocultar opciones","Masquer les options"],["Abilita tutte le opzioni","Enable all options","Habilitar todas las opciones","Activer toutes les options"],["Oppure disattivale tutte. Le opzioni sotto restano modificabili singolarmente.","Or disable them all. You can still change individual options below.","O desactívalas todas. Las opciones de abajo se pueden modificar individualmente.","Ou désactivez-les toutes. Les options ci-dessous restent modifiables individuellement."],["Può vedere il mio GPS","Can see my GPS","Puede ver mi GPS","Peut voir mon GPS"],["Solo quando attivo la posizione LIVE.","Only when I enable LIVE location.","Solo cuando activo la ubicación en directo.","Uniquement lorsque j’active la position en direct."],["Riceve i miei SOS","Receives my SOS alerts","Recibe mis alertas SOS","Reçoit mes alertes SOS"],["Notifiche di emergenza selezionate da te.","Emergency alerts selected by you.","Alertas de emergencia seleccionadas por ti.","Alertes d’urgence sélectionnées par vous."],["Può ascoltare il mio microfono durante SOS","Can listen to my microphone during SOS","Puede escuchar mi micrófono durante SOS","Peut écouter mon microphone pendant un SOS"],["Può far squillare il mio telefono","Can ring my phone","Puede hacer sonar mi teléfono","Peut faire sonner mon téléphone"],["Può bloccare il mio telefono da remoto","Can remotely lock my phone","Puede bloquear mi teléfono a distancia","Peut verrouiller mon téléphone à distance"],["Controllo delle notifiche…","Checking notifications…","Comprobando notificaciones…","Vérification des notifications…"],["🔔 Invia notifica di prova a questo telefono","🔔 Send a test notification to this phone","🔔 Enviar una notificación de prueba a este teléfono","🔔 Envoyer une notification de test à ce téléphone"],["Trova la tua posizione e condividila solo quando decidi tu.","Find your location and share it only when you choose.","Encuentra tu ubicación y compártela solo cuando tú decidas.","Trouvez votre position et partagez-la uniquement quand vous le décidez."],["Autorizza il microfono. L’audio si avvia solo durante un SOS, con una tua conferma.","Authorize the microphone. Audio starts only during an SOS with your confirmation.","Autoriza el micrófono. El audio solo se inicia durante un SOS con tu confirmación.","Autorisez le microphone. L’audio démarre uniquement pendant un SOS avec votre confirmation."],["Nell’app Android Pick Pocket rileva movimenti sospetti anche in background e a schermo spento, con il servizio di protezione attivo e i permessi necessari. Controlla che le impostazioni batteria consentano il funzionamento in background.","In the Android app, Pick Pocket detects suspicious movements in the background and with the screen off when the protection service is active and required permissions are granted. Check that battery settings allow background operation.","En Android, Pick Pocket detecta movimientos sospechosos en segundo plano y con la pantalla apagada si el servicio de protección está activo y dispone de los permisos necesarios. Comprueba que los ajustes de batería permitan el funcionamiento en segundo plano.","Sur Android, Pick Pocket détecte les mouvements suspects en arrière-plan et écran éteint lorsque le service de protection est actif et les autorisations nécessaires accordées. Vérifiez que les paramètres de batterie autorisent le fonctionnement en arrière-plan."],["Le autorizzazioni sono gestite da Android. Se hai negato un permesso, puoi riattivarlo dalle impostazioni del telefono. Zyro 360 non sostituisce i servizi di emergenza.","Permissions are managed by Android. If you denied a permission, you can re-enable it in your phone settings. Zyro 360 does not replace emergency services.","Android gestiona los permisos. Si denegaste un permiso, puedes volver a habilitarlo en los ajustes del teléfono. Zyro 360 no sustituye a los servicios de emergencia.","Android gère les autorisations. Si vous avez refusé une autorisation, vous pouvez la réactiver dans les paramètres du téléphone. Zyro 360 ne remplace pas les services d’urgence."],["Inserisci l’ID: la cerchia privata tra voi due nasce soltanto se l’altra persona accetta.","Enter the ID: a private circle between you is created only if the other person accepts.","Introduce el ID: el círculo privado entre vosotros solo se crea si la otra persona acepta.","Saisissez l’identifiant : un cercle privé entre vous est créé uniquement si l’autre personne accepte."],["Scegli una cerchia di gruppo. I nuovi membri entrano soltanto dopo aver accettato. GPS e SOS restano autorizzazioni individuali.","Choose a group circle. New members join only after accepting. GPS and SOS permissions remain individual.","Elige un círculo de grupo. Los nuevos miembros solo se unen después de aceptar. Los permisos GPS y SOS siguen siendo individuales.","Choisissez un cercle de groupe. Les nouveaux membres ne rejoignent le cercle qu’après acceptation. Les autorisations GPS et SOS restent individuelles."],["Crea prima una cerchia di gruppo con posti disponibili.","First create a group circle with available places.","Crea primero un círculo de grupo con plazas disponibles.","Créez d’abord un cercle de groupe avec des places disponibles."],["💬 Chat privata","💬 Private chat","💬 Chat privado","💬 Discussion privée"],["💬 Chat di gruppo","💬 Group chat","💬 Chat de grupo","💬 Discussion de groupe"],["Limite membri raggiunto","Member limit reached","Límite de miembros alcanzado","Nombre maximal de membres atteint"],["✚ Invita tramite ID","✚ Invite via ID","✚ Invitar mediante ID","✚ Inviter par identifiant"],["Condividi GPS con i membri","Share GPS with members","Compartir GPS con los miembros","Partager le GPS avec les membres"],["🔑 Genera codice cerchia","🔑 Generate circle code","🔑 Generar código del círculo","🔑 Générer un code de cercle"],["Elimina cerchia","Delete circle","Eliminar círculo","Supprimer le cercle"],["Esci dalla cerchia","Leave circle","Salir del círculo","Quitter le cercle"],["Privata","Private","Privado","Privé"],["Ancora nessuna cerchia","No circles yet","Todavía no hay círculos","Aucun cercle pour le moment"],["Crea una cerchia e invita persone tramite il loro ID profilo.","Create a circle and invite people using their profile ID.","Crea un círculo e invita a personas mediante su ID de perfil.","Créez un cercle et invitez des personnes avec leur identifiant de profil."],["Nessuna cerchia disponibile","No circles available","No hay círculos disponibles","Aucun cercle disponible"],["Assistenza prioritaria Zyro 360","Zyro 360 priority support","Asistencia prioritaria Zyro 360","Assistance prioritaire Zyro 360"],["Problemi tecnici, richieste e risposte","Technical issues, requests and replies","Problemas técnicos, solicitudes y respuestas","Problèmes techniques, demandes et réponses"],["Segnalazioni e utenti registrati","Reports and registered users","Denuncias y usuarios registrados","Signalements et utilisateurs inscrits"],["Segnalazioni, messaggi ufficiali e gestione account. Accesso riservato al creatore e agli amministratori autorizzati.","Reports, official messages and account management. Access restricted to the creator and authorized administrators.","Denuncias, mensajes oficiales y gestión de cuentas. Acceso reservado al creador y a los administradores autorizados.","Signalements, messages officiels et gestion des comptes. Accès réservé au créateur et aux administrateurs autorisés."],["Caricamento gestione riservata…","Loading restricted management…","Cargando gestión restringida…","Chargement de la gestion réservée…"],["gestisci gli abbonamenti","manage subscriptions","gestionar suscripciones","gérer les abonnements"],["Eliminazione dal web e assistenza","Web account deletion and support","Eliminación desde la web y asistencia","Suppression depuis le web et assistance"],["Autorizza il comando nativo quando sei autenticato. L’allarme viene avviato solo dopo che tocchi ZYRO SOS nelle Impostazioni rapide Android.","Authorize the native control while signed in. The alert starts only after you tap ZYRO SOS in Android Quick Settings.","Autoriza el control nativo cuando hayas iniciado sesión. La alerta solo se inicia al tocar ZYRO SOS en los ajustes rápidos de Android.","Autorisez la commande native lorsque vous êtes connecté. L’alerte démarre uniquement lorsque vous touchez ZYRO SOS dans les paramètres rapides Android."],["Verifica abbonamento e supporto Android…","Checking subscription and Android support…","Comprobando suscripción y compatibilidad con Android…","Vérification de l’abonnement et de la compatibilité Android…"],["Segnalazione di sicurezza","Security alert","Alerta de seguridad","Alerte de sécurité"],["Verifica dell'invio ai contatti selezionati…","Checking delivery to selected contacts…","Comprobando el envío a los contactos seleccionados…","Vérification de l’envoi aux contacts sélectionnés…"],["Password del proprietario","Owner's password","Contraseña del propietario","Mot de passe du propriétaire"],["Possibili falsi allarmi. Non blocca Android. In caso di emergenza reale chiama il 112.","False alarms are possible. Does not lock Android. In a real emergency, call 112.","Posibles falsas alarmas. No bloquea Android. En una emergencia real llama al 112.","Fausses alertes possibles. Ne verrouille pas Android. En cas d’urgence réelle, appelez le 112."],["Il puntino viola resta fisso sull’indirizzo trovato: premi Imposta per confermare.","The purple dot remains on the address found: press Set to confirm.","El punto morado permanece en la dirección encontrada: pulsa Establecer para confirmar.","Le point violet reste sur l’adresse trouvée : appuyez sur Définir pour confirmer."],["Questo messaggio è personale. Puoi rispondere in «Le mie segnalazioni».","This message is personal. You can reply in “My reports”.","Este mensaje es personal. Puedes responder en «Mis denuncias».","Ce message est personnel. Vous pouvez répondre dans « Mes signalements »."],["ACCOMPAGNAMI","ACCOMPANY ME","ACOMPÁÑAME","ACCOMPAGNEZ-MOI"],["Notifiche e funzionamento in background","Notifications and background operation","Notificaciones y funcionamiento en segundo plano","Notifications et fonctionnement en arrière-plan"],["Profilo, privacy e segnalazioni","Profile, privacy and reports","Perfil, privacidad y denuncias","Profil, confidentialité et signalements"],["Emergenze e assistenza","Emergencies and support","Emergencias y asistencia","Urgences et assistance"],["Piano unico ZYRO 360","ZYRO 360 single plan","Plan único ZYRO 360","Offre unique ZYRO 360"],["Check-in: conferma che va tutto bene","Check-in: confirm you're safe","Check-in: confirma que todo va bien","Check-in : confirmez que tout va bien"],["Accompagnami: condividi un percorso","Accompany Me: share a journey","Acompáñame: comparte un trayecto","Accompagnez-moi : partagez un trajet"],["Pick Pocket: squillo e blocco da remoto","Pick Pocket: remote ringing and locking","Pick Pocket: timbre y bloqueo remotos","Pick Pocket : sonnerie et verrouillage à distance"],["Segui il percorso: SOS e possibile furto","Follow the route: SOS and possible theft","Sigue la ruta: SOS y posible robo","Suivre le trajet : SOS et vol possible"],["Navigazione SOS: raggiungi un contatto in difficoltà","SOS navigation: reach a contact in distress","Navegación SOS: llega a un contacto en dificultades","Navigation SOS : rejoignez un contact en difficulté"],["SOS rapido: come aggiungere il pulsante alla tendina Android","Quick SOS: add the button to Android Quick Settings","SOS rápido: añade el botón a los ajustes rápidos de Android","SOS rapide : ajouter le bouton aux paramètres rapides Android"],["Le funzioni richiedono i relativi permessi e una connessione disponibile. Non usare ZYRO 360 come unico strumento di emergenza.","Features require the corresponding permissions and an available connection. Do not rely on ZYRO 360 as your only emergency tool.","Las funciones requieren los permisos correspondientes y una conexión disponible. No utilices ZYRO 360 como única herramienta de emergencia.","Les fonctionnalités nécessitent les autorisations correspondantes et une connexion disponible. N’utilisez pas ZYRO 360 comme seul outil d’urgence."]]);
 const table=new Map(rows.map(([it,en,es,fr])=>[it,{it,en,es,fr}]));
 const records=new Map();
 let locale='it',owner=null,button,panel;
 const choices=new Map();
 const selectors=['#zyroSettingsTitle','#profileSettingsClose','#zyroSettingsMenu [data-settings-target]','#settingsDrawerBack','.bottom-nav > button','#profileMore','#settingsView .profile-heading','#settingsView .profile-id-caption','#settingsView .profile-avatar-camera','#settingsView #avatarRemove','#homeView #mapZoomControls','#homeView .zyro-atlas-legend','#homeView .zyro-command-btn','#homeView #stopSOS','#circlesView .page-heading','#circlesView .zyro-circle-create','#modesView .mode-heading','#modesView [data-mode-target]','#modesView .zyro-heading-copy','#modesView .zyro-mode-summary-label','#modesView .sos-section-heading','#modesView #saveSOSRecipients','#modesView .emergency-card','#modesView .pick-section-heading','#chatsView .chat-hero-copy','#chatsView .chat-heading-row','#chatsView .chat-filter-bar','#chatsView .chat-tools-row','#chatsView .chat-search','#chatsView .chat-security-note','#homeView .greeting .eyebrow','#homeView .greeting > div > p','#connectionText','#pickArm','#checkinStatus','#journeyStatus','#journeyDueText','#profileStorageStatus','#pushButton','#toast','#chatSubtitle','#zyroSettingsPanels [data-pane="permissions"] .zyro-permission-panel','#zyroSettingsPanels [data-pane="help"] #zyroHelp','#zyroSettingsPanels [data-pane="privacy"] h2','#zyroSettingsPanels [data-pane="privacy"] .setting-description','#zyroSettingsPanels [data-pane="emergency"] h2','#zyroSettingsPanels [data-pane="notifications"] h2','#zyroSettingsPanels [data-pane="logout"] h2','#zyroSettingsPanels [data-pane="logout"] button','#zyroSettingsPanels [data-pane="deletion"] h2','#zyroSettingsPanels [data-pane="deletion"] button','#modesView #journeyPanel h3','#modesView #journeyPanel .zyro-v15-field','#modesView #journeyPanel button','#modesView #checkinPanel .zyro-v15-field','#modesView #checkinPanel button','#modesView #zyroQuickSos2006 h3','#modesView #zyroQuickSos2006 p','#modesView #zyroQuickSos2006 label','#zyroPlacesEntry .zp-entry','#zyroPlacesPage .zp-heading','#zyroPlacesPage .zp-back','#zyroPlacesPage .zp-list-title','#zyroPlacesPage > .zp-primary','#zyroPlacesPage > .zp-btn','#zyroPlacesPage .zp-form > label','#zyroPlacesPage .zp-form > button','#zyroPlacesPage .zp-contacts > legend'];
 selectors.push(...["#mapStatus","#mapUnavailable","#sosCard","#sosInactiveNote","#sosActiveActions","#circlesView .zyro-id-invites .panel-title","#circlesView .zyro-id-invites label","#circlesView .zyro-id-invites button","#circlesView .zyro-id-invites .setting-description","#circlesView .zyro-group-code-heading","#circlesView .zyro-group-code-panel label","#circlesView .zyro-group-code-panel button","#circlesView .zyro-group-code-panel .setting-description","#modesView .greeting h1","#modesView .greeting .eyebrow","#modesView .greeting > div > p","#modesView .circle-location-status .panel-title","#modesView .zyro-modes-group-title","#modesView .zyro-heading-description","#sosRecipientsPanel .setting-description","#zyroQuickSosModeCard label","#zyroQuickSosModeCard p","#zyroQuickSosModeCard button","#pickStatus","#zyroNativeMonitor","#pickTest","#pickPanel .pick-select-line","#pickPanel .pick-check-line","#pickPanel .setting-description","#journeyPanel .zyro-v15-note","#journeyPanel .zyro-v15-subhead","#checkinPanel .zyro-v15-note","#checkinPanel .zyro-v15-subhead","#checkinPanel button","#zyroOpenSubscriptionPlans","#premiumPanel","#settingsView .profile-photo-heading","#settingsView .profile-photo-actions","#settingsView .photo-privacy-note","#profileAccessLabel","#settingsView .panel-title","#copyMyId","#zyroSettingsPanels [data-pane=\"notifications\"] .panel-title","#zyroSettingsPanels [data-pane=\"notifications\"] .setting-description","#zyroSettingsPanels [data-pane=\"notifications\"] button","#zyroSettingsPanels [data-pane=\"notifications\"] label","#zyroSettingsPanels [data-pane=\"privacy\"] .panel-title","#zyroSettingsPanels [data-pane=\"emergency\"] .panel","#zyroSettingsPanels [data-pane=\"reports\"] .panel-title","#zyroSettingsPanels [data-pane=\"reports\"] label","#zyroSettingsPanels [data-pane=\"reports\"] button","#zyroMyReports .panel-title","#zyroMyReportsRefresh","#zyroAdminPanel .zyro-admin-toolbar","#zyroAdminPanel .zyro-admin-tabs","#adminListHeading","#adminArchiveAll","#zyroAdminPanel summary","#deleteAccountPanel","#zyroQuickSosSettings","#zyroHelp","#theftOverlay","#journeyMapTitle","#journeyMapHint","#journeyPreviewCancel","#journeyPreviewSet","#zyroOfficialNoticeTitle","#zyroOfficialNoticeReply","#zyroOfficialNoticeRead","#zyroOfficialNoticeLater","#audioDock > span","#closeListen","#zyroJourneyDueDialog .zyro-due-head","#zyroJourneyDueDialog .zyro-due-month-header button","#zyroJourneyDueDialog .zyro-due-time label","#zyroJourneyDueDialog .zyro-due-actions"]);
 selectors.push(...["#zyroSettingsPanels [data-pane=\"invitees\"] > .setting-description","#savedInvitees .zyro-invitees-empty","#savedInvitees .zyro-invitees-intro","#savedInvitees .zyro-invitee-flag","#savedInvitees .zyro-invitee-expand","#savedInvitees .zyro-access-toggle","#profileInviteInfo","#circlesList .circle-actions","#circlesList .status-chip","#circlesList > .empty-state","#zyroAdminPanel > header","#adminStatus","#zyroOfficialNotice .zyro-official-notice-privacy"]);
 const attrs=new Map();
 function translateAttributes(root){
   for(const el of [root,...root.querySelectorAll('[aria-label],[title],[placeholder]')]){
     for(const name of ['aria-label','title','placeholder']){
       const value=el.getAttribute(name);
       if(value===null)continue;
       let byName=attrs.get(el);
       if(!byName){byName=new Map();attrs.set(el,byName);}
       let record=byName.get(name);
       if(!record||record.last!==value){
         if(!table.has(value)){byName.delete(name);continue;}
         record={key:value,last:value};byName.set(name,record);
       }
       const next=table.get(record.key)[locale];
       if(value!==next)el.setAttribute(name,next);
       record.last=next;
     }
   }
 }
 function translateText(root){
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){
     const node=walker.currentNode, raw=node.data;
     if(node.parentElement?.closest('svg,script,style,input,textarea,select,#greetingName,#profileName,#profileEmail,#myAccountId,#chatTitle,#zyroOfficialNoticeText'))continue;
     let item=records.get(node);
     if(!item||item.last!==raw){
       const key=raw.trim();
       if(!table.has(key)){records.delete(node);continue;}
       item={key,lead:raw.match(/^\s*/)[0],tail:raw.match(/\s*$/)[0],last:raw};
       records.set(node,item);
     }
     const next=item.lead+table.get(item.key)[locale]+item.tail;
     if(raw!==next)node.data=next;
     item.last=next;
   }
 }
 function apply(){
   for(const node of records.keys())if(!node.isConnected)records.delete(node);
   for(const el of attrs.keys())if(!el.isConnected)attrs.delete(el);
   for(const selector of selectors)for(const el of document.querySelectorAll(selector)){translateText(el);translateAttributes(el);}
   if(panel){translateText(panel);translateAttributes(panel);}
   const drawer=document.getElementById('profileSettingsDrawer'),heading=document.getElementById('settingsDrawerHeading');
   const paneName=drawer?.dataset.section;
   if(paneName&&heading){
     const menuButton=Array.from(document.querySelectorAll('#zyroSettingsMenu [data-settings-target]')).find(el=>el.dataset.settingsTarget===paneName);
     const title=menuButton?.querySelector('span:nth-child(2)')?.firstChild?.textContent?.trim();
     if(title&&heading.textContent!==title)heading.textContent=title;
   }
   for(const [code,choice] of choices){
     const selected=code===locale;
     if(choice.getAttribute('aria-pressed')!==String(selected))choice.setAttribute('aria-pressed',String(selected));
     const check=choice.querySelector('.zyro-language-check'),mark=selected?'✓':'';
     if(check.textContent!==mark)check.textContent=mark;
   }
 }
 function sync(){
   const next=typeof current!=='undefined'&&current?.me?.isOwner===true?current.me.id:null;
   if(next!==owner){
     if(owner){locale='it';apply();}owner=next;
     if(owner)try{const saved=localStorage.getItem('zyro.language.pilot.v2:'+owner);if(supported.has(saved))locale=saved;}catch{}
   }
   if(button.hidden!==!owner)button.hidden=!owner;
   if(owner)apply();
 }
 function init(){
   const menu=document.getElementById('zyroSettingsMenu'),host=document.getElementById('zyroSettingsPanels');
   if(!menu||!host)return;
   button=document.createElement('button');button.type='button';button.dataset.settingsTarget='language';button.hidden=true;
   button.innerHTML='<span class="zyro-settings-glyph" aria-hidden="true">◎</span><span>Lingua<small>Scegli la lingua dell’app</small></span><b>›</b>';
   panel=document.createElement('section');panel.className='zyro-settings-pane';panel.dataset.pane='language';panel.hidden=true;
   const card=document.createElement('div');card.className='zyro-language-card zyro-permission-panel';
   const title=document.createElement('h4');title.textContent='Lingua dell’app';
   const info=document.createElement('p');info.className='setting-description';info.textContent='La lingua scelta viene salvata su questo dispositivo.';
   const group=document.createElement('div');group.className='zyro-language-options';group.setAttribute('role','group');group.setAttribute('aria-label','Scegli una lingua');
   for(const [code,name] of languages){
     const choice=document.createElement('button');choice.type='button';choice.className='zyro-language-choice';choice.dataset.language=code;
     const text=document.createElement('span');text.textContent=name;const check=document.createElement('span');check.className='zyro-language-check';check.setAttribute('aria-hidden','true');
     choice.append(text,check);group.append(choice);choices.set(code,choice);
     choice.addEventListener('click',()=>{if(!owner||!supported.has(code))return;locale=code;try{localStorage.setItem('zyro.language.pilot.v2:'+owner,locale);}catch{}apply();});
   }
   card.append(title,info,group);panel.append(card);host.append(panel);menu.append(button);
   button.addEventListener('click',()=>{if(owner&&typeof showProfileSettingsPane==='function'){showProfileSettingsPane('language');apply();}});
   window.addEventListener('zyro:presence-state',sync);
   let pending=false;
   const refresh=()=>{if(pending)return;pending=true;queueMicrotask(()=>{pending=false;if(owner)apply();});};
   const observer=new MutationObserver(refresh);
   for(const id of ['connectionText','pickArm','checkinStatus','journeyStatus','journeyDueText','toast','zyroPlacesEntry','zyroPlacesPage','savedInvitees','zyroNotifState','zyroGpsState','zyroMicState','zyroSensorState','profileInviteInfo','circlesList','pickStatus','adminStatus']){
     const element=document.getElementById(id);
     if(element)observer.observe(element,{childList:true,characterData:true,subtree:true});
   }
   document.querySelector('.bottom-nav')?.addEventListener('click',refresh);
   document.getElementById('profileMore')?.addEventListener('click',refresh);
   document.getElementById('profileSettingsDrawer')?.addEventListener('click',refresh);
   // Observe only authentication visibility, not the live app DOM.
   const auth=document.getElementById('authScreen');
   if(auth)new MutationObserver(sync).observe(auth,{attributes:true,attributeFilter:['class']});
   sync();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
