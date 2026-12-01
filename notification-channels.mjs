// New channel IDs only for devices which explicitly advertise the new sound pack.
export function notificationProfile(entry,kind){
 const modern=['zyro-v2007','zyro-v2009'].includes(entry?.channels);
 const old=kind==='sos'?'zyro_sos_alarm_v1062':kind==='pickpocket'?'zyro_sos_v2':kind==='chat'?'zyro_chat_v2':'zyro_updates';
 const sounds={sos:['zyro_sos_v2007','zyro_sos_alarm_1s',[0,420,140,420]],pickpocket:['zyro_theft_v2007','zyro_theft_alarm',[0,250,120,250,120,250]],chat:['zyro_chat_v2007','zyro_message_chime',[0,90,70,130]]};
 const spec=modern&&sounds[kind];
 return {channelId:spec?spec[0]:old,priority:['sos','pickpocket'].includes(kind)?'high':'default',...(spec?{sound:spec[1],defaultSound:false,defaultVibrateTimings:false,vibrateTimingsMillis:spec[2]}:kind==='sos'?{sound:'zyro_sos_alarm_1s',defaultSound:false,defaultVibrateTimings:false,vibrateTimingsMillis:[0,420,140,420]}:{defaultSound:true,defaultVibrateTimings:true}),visibility:'private'};
}
