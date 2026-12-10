// New channel IDs only for devices which explicitly advertise the new sound pack.
export function notificationProfile(entry,kind){
 if(kind==='places'&&!['zyro-v2107','zyro-v2151'].includes(entry?.channels))kind='chat';
 const modern=['zyro-v2007','zyro-v2009','zyro-v2010','zyro-v2107','zyro-v2151'].includes(entry?.channels);
 const old=kind==='sos'?'zyro_sos_alarm_v1062':kind==='pickpocket'?'zyro_sos_v2':kind==='chat'?'zyro_chat_v2':'zyro_updates';
 const sounds={sos:['zyro_sos_v2007','zyro_sos_alarm_1s',[0,420,140,420]],pickpocket:['zyro_theft_v2007','zyro_theft_alarm',[0,250,120,250,120,250]],chat:['zyro_chat_v2007','zyro_message_chime',[0,90,70,130]]};
 const latest=['zyro-v2107','zyro-v2151'].includes(entry?.channels);
 const extra=latest&&(kind==='places'?['zyro_places_v2107','zyro_places_chime',[0,90,70,120]]:(kind==='journey'||kind==='recovery-consent')?['zyro_journey_v2107','zyro_warning_chime',[0,110,80,150]]:!sounds[kind]?['zyro_updates_v2107','zyro_warning_chime',[0,100,80,150]]:null);
 let spec=extra||(modern&&sounds[kind]);
 if(spec&&entry?.channels==='zyro-v2151')spec=[spec[0].replace(/_v(?:2007|2107)$/,'_v2151'),spec[1],spec[2]];
 return {channelId:spec?spec[0]:old,priority:(['sos','pickpocket'].includes(kind)||(latest&&['journey','recovery-consent'].includes(kind)))?'high':'default',...(spec?{sound:spec[1],defaultSound:false,defaultVibrateTimings:false,vibrateTimingsMillis:spec[2]}:kind==='sos'?{sound:'zyro_sos_alarm_1s',defaultSound:false,defaultVibrateTimings:false,vibrateTimingsMillis:[0,420,140,420]}:{defaultSound:true,defaultVibrateTimings:true}),visibility:'private'};
}

// System-managed background fallback uses the same notification tag as native
// posting. Never change the existing SOS, theft or chat sound channels.
export function callPushPayload(entry,c,body,now,fallback=false,language='it'){
 const copy={
  en:['ZYRO 360 • Incoming call',' is calling you'],
  es:['ZYRO 360 • Llamada entrante',' te está llamando'],
  fr:['ZYRO 360 • Appel entrant',' vous appelle']
 };
 const translated=Object.hasOwn(copy,language)&&typeof body==='string'&&body.endsWith(' ti sta chiamando')?copy[language]:null;
 const title=translated?translated[0]:'ZYRO 360 • Chiamata in arrivo';
 if(translated)body=body.slice(0,-' ti sta chiamando'.length)+translated[1];
 const data={kind:'call',title,body,callId:c.id,accountId:c.callee,expiresAt:String(c.expires)};
 if(translated)data.language=language;
 const native=['zyro-v2010','zyro-v2107','zyro-v2151'].includes(entry.channels)&&!fallback;
 const base={token:entry.token,android:{priority:'high',ttl:Math.max(1,c.expires-now)},data};
 if(!native){base.notification={title,body};base.android.notification={channelId:entry.channels==='zyro-v2151'?'zyro_call_v2151':'zyro_call_v2007',sound:'zyro_call_ring',priority:'high',visibility:'private',tag:'zyro_voice'+c.id,defaultSound:false,defaultVibrateTimings:false,vibrateTimingsMillis:[0,350,180,350]};}
 if(!native&&entry.channels==='zyro-v2151'&&entry.visuals2156===true)Object.assign(base.android.notification,notificationVisual2156('call'));
 return base;
}

/* Critical delivery remains system-managed. Ordinary notifications on
 * explicitly capable devices can be rendered by the native service. */
const visual2156={
 sos:['sos','#C52645'],pickpocket:['theft','#176AB9'],chat:['chat','#4364C7'],
 call:['call','#138254'],places:['places','#137D69'],journey:['journey','#7551BB'],
 checkin:['checkin','#356B9B'],warning:['warning','#9A5C19'],alert:['warning','#9A5C19'],
 'admin-warning':['warning','#9A5C19'],'report-warning':['warning','#9A5C19'],
 'recovery-consent':['updates','#5863B5'],general:['updates','#5863B5']
};
export function notificationVisual2156(kind){
 const [icon,color]=Object.hasOwn(visual2156,kind)?visual2156[kind]:visual2156.general;
 return {icon:'zyro_notice_'+icon,color};
}
export function eventPushPayload2156(entry,title,body,kind,ttl,sender=null){
 const text={title:String(title).slice(0,100),body:String(body).slice(0,300)};
 const spec=notificationProfile(entry,kind);
 const modern=entry?.channels==='zyro-v2151'&&entry.visuals2156===true;
 const base={token:entry.token,android:{priority:'high',ttl},data:{kind,destination:'/'}};
 const personal=modern&&entry.visuals2157===true&&sender&&typeof sender.id==='string'&&typeof sender.name==='string'&&typeof sender.recipientId==='string'&&['chat','places','journey'].includes(kind);
 if(personal){
  base.data={...base.data,...text,senderId:sender.id,senderName:sender.name.slice(0,60),recipientId:sender.recipientId};
 }else if(modern&&['chat','places','general'].includes(kind)){
  base.data={...base.data,...text};
 }else{
  base.notification=text;
  base.android.notification=modern?{...spec,...notificationVisual2156(kind)}:spec;
 }
 return base;
}
