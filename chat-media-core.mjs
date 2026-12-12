// Private chat media: no payload in ordinary history or send acknowledgments.
export const STICKERS=Object.freeze(['❤️','😂','😍','😘','🥰','👍','🎉','🔥','😭','😎','🤗','💙']);
export function decodeChatMedia(input){
 if(!input||typeof input!=='object')throw Error('Allegato non valido.');
 const {kind,data,once}=input;
 if(kind==='sticker'){
  if(!STICKERS.includes(input.sticker)||once===true)throw Error('Sticker non valido.');
  return {kind,sticker:input.sticker};
 }
 if(!['photo','file'].includes(kind)||typeof data!=='string'||data.length>1100000)throw Error('Allegato non valido o troppo grande.');
 const match=/^data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
 if(!match)throw Error('Formato allegato non valido.');
 const mime=match[1],bytes=Buffer.from(match[2],'base64');
 if(bytes.length<1||bytes.length>800000||bytes.toString('base64')!==match[2])throw Error('Allegato oltre il limite di 800 KB o non valido.');
 if(kind==='photo'){
  if(mime!=='image/jpeg'||bytes.length<100||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error('Foto JPEG non valida.');
  return {kind,mime,data,once:once===true,size:bytes.length};
 }
 if(once===true||!['application/pdf','text/plain'].includes(mime))throw Error('Sono supportati documenti PDF e TXT.');
 if(mime==='application/pdf'&&bytes.subarray(0,5).toString()!=='%PDF-')throw Error('PDF non valido.');
 if(mime==='text/plain'&&(bytes.includes(0)||bytes.toString('utf8').includes('\uFFFD')))throw Error('File di testo non valido.');
 const name=String(input.name||'documento').replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,80).replace(/\.[^.]*$/,'')||'documento';
 return {kind,mime,data,size:bytes.length,name:name+(mime==='application/pdf'?'.pdf':'.txt')};
}
export function mediaPublic(message,viewer,now=Date.now()){
 const {mediaData,mediaRecipient,...rest}=message;
 if(!rest.media)return rest;
 const media={...rest.media};
 if(media.once){media.opened=!!media.openedAt||now>=media.expiresAt;delete media.openedAt;delete media.expiresAt;media.canOpen=viewer===mediaRecipient&&!media.opened&&!!mediaData;}
 return {...rest,media};
}
export function consumeOnce(message,viewer,now=Date.now()){
 if(!message?.media?.once||message.mediaRecipient!==viewer||!message.mediaData||message.media.openedAt||now>=message.media.expiresAt)return null;
 const data=message.mediaData;delete message.mediaData;message.media.openedAt=now;return data;
}
