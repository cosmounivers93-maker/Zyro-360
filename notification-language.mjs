// Translate only recognized, server-generated notification templates.
// Preserve user names, place labels and addresses; never translate arbitrary messages.
export const notificationLanguages=new Set(['it','en','es','fr']);
const rows=[
 ['sos','🆘 Richiesta SOS','🆘 SOS request','🆘 Solicitud SOS','🆘 Demande SOS',/^(.+) ha attivato un SOS\. Apri Zyro 360\.$/,n=>`${n} activated an SOS. Open Zyro 360.`,n=>`${n} activó un SOS. Abre Zyro 360.`,n=>`${n} a déclenché un SOS. Ouvrez Zyro 360.`],
 ['pickpocket','🚨 Possibile furto','🚨 Possible theft','🚨 Posible robo','🚨 Vol possible',/^(.+): possibile furto rilevato\. Verifica e contatta la persona\.$/,n=>`${n}: possible theft detected. Check and contact the person.`,n=>`${n}: posible robo detectado. Comprueba la situación y contacta con la persona.`,n=>`${n} : vol possible détecté. Vérifiez la situation et contactez la personne.`],
 ['sos','🆘 SOS automatico • Check-in','🆘 Automatic SOS • Check-in','🆘 SOS automático • Check-in','🆘 SOS automatique • Check-in',/^(.+) non ha confermato il check-in entro l'orario previsto\. Verifica subito che stia bene e apri Zyro 360\.$/,n=>`${n} did not check in by the deadline. Check on them now and open Zyro 360.`,n=>`${n} no confirmó a tiempo. Comprueba ahora que esté bien y abre Zyro 360.`,n=>`${n} n’a pas confirmé à temps. Vérifiez immédiatement que cette personne va bien et ouvrez Zyro 360.`],
 ['sos','🆘 SOS automatico • Accompagnami','🆘 Automatic SOS • Walk with me','🆘 SOS automático • Acompáñame','🆘 SOS automatique • Accompagnez-moi',/^(.+?) non ha confermato l'arrivo a (.+) entro l'orario previsto\. Verifica subito che stia bene e apri Zyro 360\.$/,(n,p)=>`${n} did not confirm arrival at ${p} by the deadline. Check on them now and open Zyro 360.`,(n,p)=>`${n} no confirmó su llegada a ${p} a tiempo. Comprueba ahora que esté bien y abre Zyro 360.`,(n,p)=>`${n} n’a pas confirmé son arrivée à ${p} à temps. Vérifiez immédiatement que cette personne va bien et ouvrez Zyro 360.`],
 ['chat','💬 Nuovo messaggio Zyro 360','💬 New Zyro 360 message','💬 Nuevo mensaje de Zyro 360','💬 Nouveau message Zyro 360',/^(.+) ti ha inviato un messaggio\.$/,n=>`${n} sent you a message.`,n=>`${n} te envió un mensaje.`,n=>`${n} vous a envoyé un message.`],
 ['chat','Nuovo messaggio Zyro 360','New Zyro 360 message','Nuevo mensaje de Zyro 360','Nouveau message Zyro 360',/^(.+) ti ha inviato un messaggio\.$/,n=>`${n} sent you a message.`,n=>`${n} te envió un mensaje.`,n=>`${n} vous a envoyé un message.`],
 ['chat','Invito I miei luoghi • Zyro 360','My places invitation • Zyro 360','Invitación Mis lugares • Zyro 360','Invitation Mes lieux • Zyro 360',/^(.+) ti chiede di ricevere gli avvisi di un luogo\. Apri la chat\.$/,n=>`${n} invites you to receive place alerts. Open the chat.`,n=>`${n} te invita a recibir avisos de un lugar. Abre el chat.`,n=>`${n} vous invite à recevoir des alertes de lieu. Ouvrez la discussion.`],
 ['places','Zyro 360 · I miei luoghi','Zyro 360 · My places','Zyro 360 · Mis lugares','Zyro 360 · Mes lieux',/^(.+?) è arrivato\/a a (.+)\.$/,(n,p)=>`${n} arrived at ${p}.`,(n,p)=>`${n} llegó a ${p}.`,(n,p)=>`${n} est arrivé(e) à ${p}.`],
 ['places','Zyro 360 · I miei luoghi','Zyro 360 · My places','Zyro 360 · Mis lugares','Zyro 360 · Mes lieux',/^(.+?) ha lasciato (.+)\.$/,(n,p)=>`${n} left ${p}.`,(n,p)=>`${n} salió de ${p}.`,(n,p)=>`${n} a quitté ${p}.`],
 ['journey','Richiesta Accompagnami • Zyro 360','Walk with me request • Zyro 360','Solicitud Acompáñame • Zyro 360','Demande Accompagnez-moi • Zyro 360',/^(.+) ti ha inviato una richiesta in chat\. Apri Zyro 360 per rispondere\.$/,n=>`${n} sent you a chat request. Open Zyro 360 to respond.`,n=>`${n} te envió una solicitud en el chat. Abre Zyro 360 para responder.`,n=>`${n} vous a envoyé une demande dans la discussion. Ouvrez Zyro 360 pour répondre.`],
 ['journey','Accompagnami avviato • Zyro 360','Walk with me started • Zyro 360','Acompáñame iniciado • Zyro 360','Accompagnez-moi démarré • Zyro 360',/^(.+) ha iniziato il viaggio\.$/,n=>`${n} started the journey.`,n=>`${n} inició el viaje.`,n=>`${n} a commencé le trajet.`],
 ['checkin','Richiesta Check-in • Zyro 360','Check-in request • Zyro 360','Solicitud de Check-in • Zyro 360','Demande de Check-in • Zyro 360',/^(.+) ti chiede di accettare un Check-in\. Apri Zyro 360 per rispondere\.$/,n=>`${n} asks you to accept a check-in. Open Zyro 360 to respond.`,n=>`${n} te pide aceptar un check-in. Abre Zyro 360 para responder.`,n=>`${n} vous demande d’accepter un check-in. Ouvrez Zyro 360 pour répondre.`],
 ['checkin','Check-in confermato • Zyro 360','Check-in confirmed • Zyro 360','Check-in confirmado • Zyro 360','Check-in confirmé • Zyro 360',/^(.+) ha confermato di stare bene\.$/,n=>`${n} confirmed they are OK.`,n=>`${n} confirmó que está bien.`,n=>`${n} a confirmé que tout va bien.`],
 ['checkin','Check-in annullato • Zyro 360','Check-in cancelled • Zyro 360','Check-in cancelado • Zyro 360','Check-in annulé • Zyro 360',/^(.+) ha annullato il Check-in\.$/,n=>`${n} cancelled the check-in.`,n=>`${n} canceló el check-in.`,n=>`${n} a annulé le check-in.`],
 ['general','🔔 Test notifiche Zyro 360','🔔 Zyro 360 notification test','🔔 Prueba de notificaciones Zyro 360','🔔 Test de notification Zyro 360',/^Questa è una notifica di prova\. Nessuna emergenza è stata attivata\.$/,()=> 'This is a test notification. No emergency has been activated.',()=> 'Esta es una notificación de prueba. No se ha activado ninguna emergencia.',()=> 'Ceci est une notification de test. Aucune urgence n’a été déclenchée.'],
 ['general','🔔 Test ZYRO 360','🔔 ZYRO 360 test','🔔 Prueba ZYRO 360','🔔 Test ZYRO 360',/^(.+) ti ha inviato una notifica di prova\. Nessuna emergenza\.$/,n=>`${n} sent you a test notification. No emergency.`,n=>`${n} te envió una notificación de prueba. No hay emergencia.`,n=>`${n} vous a envoyé une notification de test. Aucune urgence.`]
];
const manual=[
 ['SOS:','needs help','Open Zyro 360 to view the map.','Address unavailable; GPS','GPS location not yet available'],
 ['SOS:','pide ayuda','Abre Zyro 360 para ver el mapa.','Dirección no disponible; GPS','Ubicación GPS aún no disponible'],
 ['SOS :','demande de l’aide','Ouvrez Zyro 360 pour afficher la carte.','Adresse indisponible ; GPS','Position GPS pas encore disponible']
];
export function localizeEventPush(language,title,body,kind){
 const index=['en','es','fr'].indexOf(language);
 if(index<0||typeof title!=='string'||typeof body!=='string')return {title,body};
 if(kind==='sos'){
  const m=/^🆘 SOS: (.+) chiede aiuto$/.exec(title);
  if(m){
   const name=m[1],prefix=name+' chiede aiuto! ',suffix='. Apri Zyro 360 per visualizzare la mappa.';
   if(body.startsWith(prefix)&&body.endsWith(suffix)){
    let where=body.slice(prefix.length,-suffix.length);
    const [label,help,open,noAddress,noGps]=manual[index];
    if(where==='Posizione GPS non ancora disponibile')where=noGps;
    else if(/^Indirizzo non disponibile; GPS -?\d+\.\d+, -?\d+\.\d+$/.test(where))where=where.replace('Indirizzo non disponibile; GPS',noAddress);
    return {title:`🆘 ${label} ${name} ${help}`,body:`${name} ${help}! ${where}. ${open}`};
   }
  }
 }
 for(const row of rows){
  if(row[0]!==kind||row[1]!==title)continue;
  const match=row[5].exec(body);if(match)return {title:row[2+index],body:row[6+index](...match.slice(1))};
 }
 return {title,body};
}
