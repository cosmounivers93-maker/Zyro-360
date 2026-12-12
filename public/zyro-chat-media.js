/* Zyro 360 chat composer, scoped to the existing conversation. */
;(()=>{
'use strict';
const form=document.getElementById('chatForm'),root=document.getElementById('chatMessages'),input=document.getElementById('chatText'),gallery=document.getElementById('chatPhoto'),sendButton=document.getElementById('chatSend'),pendingBox=document.getElementById('chatPendingPhoto');
if(!form||!root||!input||!gallery||!sendButton||!pendingBox)return;
let draft=null,epoch=0,busy=false,preparing=false,dialog=null,mediaURL=null,viewRoom=null,secure=false;
const pickerRooms=new WeakMap();
let liveCamera=null,previewOnResume=false,lastCameraFacing='environment';
async function secureView(enabled){try{if(typeof zyroNativeRequest==='function')return await zyroNativeRequest('chat-photo-secure',{enabled});}catch{}return null;}
const el=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
const icons={camera:'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="m8 6 2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>',sticker:'<path d="M21 12v-5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h5Z"/><path d="M12 21v-5a4 4 0 0 1 4-4h5M8 9h.01M15 8h.01M7 13q3 3 6 0"/>',attach:'<path d="m9 13 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9"/>',send:'<path d="m3 11 18-8-7 18-3-7-8-3Zm8 3 10-11"/>'};
function button(label,fn,art){const b=el('button','zcm-tool');b.type='button';b.title=label;b.setAttribute('aria-label',label);if(art)b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art+'</svg>';else b.textContent=label;b.addEventListener('click',fn);return b;}
function picker(accept,capture){const n=el('input');n.type='file';n.accept=accept;n.hidden=true;if(capture)n.setAttribute('capture',capture);form.append(n);return n;}
const camera=picker('image/*','environment'),files=picker('application/pdf,text/plain,.pdf,.txt');
const cameraButton=button('Scatta una foto',()=>void openLiveCamera(),icons.camera),stickerButton=button('Sticker',()=>stickers(),icons.sticker),fileButton=button('Allega un documento PDF o TXT',()=>files.click(),icons.attach);
cameraButton.id='zcmCamera';stickerButton.id='zcmSticker';fileButton.id='zcmFile';
form.prepend(cameraButton);form.insertBefore(stickerButton,sendButton);form.insertBefore(fileButton,sendButton);
sendButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons.send+'</svg>';sendButton.setAttribute('aria-label','Invia messaggio');sendButton.title='Invia';
function update(){form.classList.toggle('zcm-ready',!!input.value.trim()||!!draft);sendButton.disabled=busy||preparing;}
input.addEventListener('input',update);
function closeDialog(){stopLiveCamera();if(secure){secure=false;void secureView(false);}if(mediaURL){URL.revokeObjectURL(mediaURL);mediaURL=null;}dialog?.remove();dialog=null;viewRoom=null;}
function reset(){epoch++;draft=null;busy=false;preparing=false;previewOnResume=false;lastCameraFacing='environment';input.value='';pendingBox.replaceChildren();gallery.value='';camera.value='';files.value='';closeDialog();update();}
function panel(title){closeDialog();const overlay=el('div','zcm-overlay'),card=el('section','zcm-dialog'),h=el('h3');h.textContent=title;card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-label',title);card.append(h,button('Chiudi',closeDialog));overlay.append(card);overlay.addEventListener('click',e=>{if(e.target===overlay)closeDialog();});document.body.append(overlay);dialog=overlay;viewRoom=chatRoom;return card;}
// The camera and draft preview share one full-screen surface. The other
// dialogs (stickers and received photos) keep their existing presentation.
function photoScreen(title,existing=null){
 const card=existing||panel(title);
 const overlay=dialog;
 overlay.classList.add('zcm-photo-screen');
 card.classList.add('zcm-photo-page');
 card.setAttribute('aria-label',title);
 const header=el('header','zcm-photo-top');
 const close=button('Chiudi',closeDialog,'<path d="m6 6 12 12M18 6 6 18"/>');close.classList.add('zcm-photo-close');
 const heading=el('h3');heading.textContent=title;
 const hd=el('span','zcm-hd-tag');hd.textContent='HD';
 header.append(close,heading,hd);
 card.replaceChildren(header);
 return card;
}
function stopLiveCamera(){
 const session=liveCamera;liveCamera=null;
 if(session){session.stream?.getTracks().forEach(track=>track.stop());if(session.video)session.video.srcObject=null;}
}
function activeCamera(session){return liveCamera===session&&chatRoom===session.room&&current?.me?.id===session.owner&&dialog===session.overlay;}
function cameraCrop45(w,h){
 if(!w||!h)throw Error('Fotocamera non ancora pronta.');
 const cropWidth=Math.min(w,h*4/5),cropHeight=cropWidth*5/4;
 const units=Math.floor(Math.min(cropWidth/4,cropHeight/5,384));
 if(units<1)throw Error('Risoluzione non disponibile.');
 return {x:(w-cropWidth)/2,y:(h-cropHeight)/2,w:cropWidth,h:cropHeight,outW:units*4,outH:units*5};
}
function cameraFrameData(video,mirror=false){
 const crop=cameraCrop45(video.videoWidth,video.videoHeight),canvas=document.createElement('canvas');
 canvas.width=crop.outW;canvas.height=crop.outH;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Impossibile elaborare la foto.');
 if(mirror){ctx.translate(canvas.width,0);ctx.scale(-1,1);}
 ctx.drawImage(video,crop.x,crop.y,crop.w,crop.h,0,0,canvas.width,canvas.height);
 for(const q of [.94,.9,.83,.76,.68,.60,.50,.40,.30]){
  const data=canvas.toDataURL('image/jpeg',q);
  if(data.startsWith('data:image/jpeg;base64,')&&data.length<=1040000)return data;
 }
 throw Error('Foto troppo grande. Riprova.');
}
async function openLiveCamera(facing='environment',strictFacing=false){
 if(!chatRoom||busy||preparing||liveCamera)return;
 const room=chatRoom,owner=current?.me?.id;
 if(!navigator.mediaDevices?.getUserMedia){toast('Fotocamera integrata non disponibile. Aggiorna Android System WebView.',true);return;}
 const card=photoScreen('Fotocamera'),session={room,owner,overlay:dialog,stream:null,video:null,facing};liveCamera=session;
 const video=el('video','zcm-live-video');video.autoplay=true;video.muted=true;video.playsInline=true;video.setAttribute('playsinline','');
 session.video=video;
 const status=el('p','zcm-camera-status');status.textContent='Apertura fotocamera…';status.setAttribute('role','status');
 const capture=button('Scatta foto',()=>{
  if(!activeCamera(session)||capture.disabled||document.hidden)return;
  try{
   const data=cameraFrameData(video,session.facing==='user');
   draft={kind:'photo',data,once:false};stopLiveCamera();preview();photoPreview(card);
  }catch(e){status.textContent=e.message;}
 },icons.camera);
 capture.classList.add('zcm-capture');capture.disabled=true;
 const stage=el('div','zcm-photo-stage zcm-stage-45'),controls=el('footer','zcm-camera-controls'),actions=el('div','zcm-camera-actions');
 const switchCamera=button(facing==='user'?'Passa alla fotocamera posteriore':'Passa alla fotocamera frontale',()=>{
  if(!activeCamera(session)||switchCamera.disabled||document.hidden)return;
  switchCamera.disabled=true;capture.disabled=true;
  const next=session.facing==='user'?'environment':'user';
  closeDialog();
  void openLiveCamera(next,true);
 },'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="m8 6 2-3h4l2 3M9 12a3.5 3.5 0 0 1 6-1l1 2m0-3v3h-3m2 2a3.5 3.5 0 0 1-6 1l-1-2m0 3v-3h3"/>');
 switchCamera.classList.add('zcm-camera-switch');switchCamera.disabled=true;
 const spacer=el('div','zcm-camera-spacer');
 actions.append(spacer,capture,switchCamera);const frame=el('div','zcm-frame-45');frame.append(video);stage.append(frame);controls.append(status,actions);card.append(stage,controls);
 try{
  // Native Android authorizes only this explicit video-only capture request.
  if(typeof hasZyroNativeBridge==='function'&&hasZyroNativeBridge()){
   try{await zyroNativeRequest('chat-camera-arm');}
   catch(e){
    if(activeCamera(session)){
     status.textContent='Aggiorna Zyro 360 alla build 2210 per la fotocamera integrata.';
     controls.append(button('Usa fotocamera di sistema',()=>{if(!activeCamera(session))return;closeDialog();pickerRooms.set(camera,{room:chatRoom,owner:current?.me?.id});camera.click();}));
    }
    return;
   }
  }
  if(!activeCamera(session))return;
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:strictFacing?{exact:facing}:{ideal:facing},width:{ideal:1920},height:{ideal:1080}}});
  if(!activeCamera(session)||document.hidden){stream.getTracks().forEach(t=>t.stop());if(activeCamera(session))closeDialog();return;}
  session.stream=stream;session.facing=stream.getVideoTracks()[0]?.getSettings?.().facingMode||facing;lastCameraFacing=session.facing;video.setAttribute('data-zcm-facing',session.facing);video.srcObject=stream;
  await video.play();
  if(!activeCamera(session))return;
  const ready=()=>{if(activeCamera(session)&&video.videoWidth&&video.videoHeight){capture.disabled=false;switchCamera.disabled=false;status.textContent=session.facing==='user'?'Fotocamera frontale · Inquadra e scatta.':'Inquadra e scatta.';}};
  video.addEventListener('loadeddata',ready);video.addEventListener('canplay',ready);ready();
  stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(activeCamera(session)){capture.disabled=true;switchCamera.disabled=false;status.textContent='Fotocamera interrotta. Cambia fotocamera o riprova.';}}));
 }catch(e){if(activeCamera(session)){session.stream?.getTracks().forEach(t=>t.stop());session.stream=null;capture.disabled=true;switchCamera.disabled=false;status.textContent=e.name==='NotAllowedError'?'Consenti la fotocamera nelle impostazioni di Android e riprova.':strictFacing?'Fotocamera non disponibile. Premi il pulsante per tornare all’altra.':e.message||'Fotocamera non disponibile.';}}
}
function stickers(){if(!chatRoom)return;const card=panel('Sticker'),grid=el('div','zcm-stickers');for(const emoji of ['❤️','😂','😍','😘','🥰','👍','🎉','🔥','😭','😎','🤗','💙']){const b=button(emoji,()=>{draft={kind:'sticker',sticker:emoji};closeDialog();preview();});grid.append(b);}card.append(grid);}
function fileData(file,mime){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok('data:'+mime+';base64,'+String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(file);});}
async function choose(file,kind,selection){
 if(!file||!chatRoom||busy||preparing)return;
 if(selection&&(selection.room!==chatRoom||selection.owner!==current?.me?.id))return;
 const owner=current?.me?.id,room=chatRoom,id=++epoch;
 preparing=true;pendingBox.textContent=kind==='photo'?'Preparazione foto…':'Preparazione allegato…';update();
 try{
  let next;
  if(kind==='photo'){const data=await encodeChatPhoto(file);next={kind,data,once:false};}
  else {if(file.size>800000)throw Error('Documento troppo grande: massimo 800 KB.');const mime=/\.pdf$/i.test(file.name)?'application/pdf':/\.txt$/i.test(file.name)?'text/plain':'';if(!mime)throw Error('Scegli un PDF o TXT.');next={kind,data:await fileData(file,mime),name:file.name};}
  if(epoch!==id||chatRoom!==room||current?.me?.id!==owner)return;
  draft=next;preview();if(kind==='photo')photoPreview();
 }catch(e){if(epoch===id){preview();toast(e.message||'Allegato non disponibile.',true);}}
 finally{if(epoch===id){preparing=false;update();}}
}
// Hold the input's selected file until all bytes have been decoded; some
// Android camera providers expose a temporary URI or an empty MIME type.
async function encodeChatPhoto(file){
 if(!file.size)throw Error('La fotocamera non ha restituito una foto. Riprova.');
 if(file.size>35*1024*1024)throw Error('Foto originale troppo grande (massimo 35 MB).');
 const bytes=await file.arrayBuffer();
 const blob=new Blob([bytes],{type:file.type?.startsWith('image/')?file.type:'image/jpeg'});
 const url=URL.createObjectURL(blob);
 try{
  const img=new Image();img.src=url;await img.decode();
  if(!img.width||!img.height)throw Error('Immagine non valida.');
  const scale=Math.min(1,1920/Math.max(img.width,img.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  for(const q of [.94,.9,.83,.76,.68,.60,.50,.40,.30]){
   const data=canvas.toDataURL('image/jpeg',q);if(data.length<=1040000&&data.startsWith('data:image/jpeg;base64,'))return data;
  }
  throw Error('Foto troppo grande. Prova con un’altra foto.');
 }finally{URL.revokeObjectURL(url);}
}
for(const [field,kind] of [[gallery,'photo'],[camera,'photo'],[files,'file']]){
 field.addEventListener('click',()=>pickerRooms.set(field,{room:chatRoom,owner:current?.me?.id}));
 field.addEventListener('change',async()=>{const file=field.files?.[0],selection=pickerRooms.get(field);try{await choose(file,kind,selection);}finally{field.value='';pickerRooms.delete(field);}});
}
function photoPreview(existing=null){
 if(draft?.kind!=='photo'||!chatRoom)return;
 if(document.hidden){previewOnResume=true;return;}previewOnResume=false;
 const room=chatRoom,selected=draft,card=photoScreen('Anteprima',existing),img=el('img','zcm-full'),stage=el('div','zcm-photo-stage'),controls=el('footer','zcm-preview-controls');img.src=selected.data;img.alt='Foto da inviare';stage.append(img);
 const choices=el('div','zcm-choices');
 for(const [label,once] of [['Normale',false],['Visualizza una volta',true]]){
  const b=button(label,()=>{if(draft!==selected)return;draft.once=once;for(const choice of choices.children)choice.setAttribute('aria-pressed',String(choice===b));preview();});
  b.setAttribute('aria-pressed',String(selected.once===once));if(once&&room.type!=='direct')b.disabled=true;choices.append(b);
 }
 const original=dialog;
 const submit=button('Invia foto',async()=>{if(draft!==selected||chatRoom!==room||busy||preparing)return;submit.disabled=true;try{await send();if(draft!==selected&&dialog===original)closeDialog();}catch(e){toast(e.message,true);}finally{submit.disabled=false;}});submit.classList.add('zcm-photo-send');
 const retry=button('Rifai',()=>{if(busy||preparing||draft!==selected||chatRoom!==room)return;draft=null;preview();closeDialog();void openLiveCamera(lastCameraFacing);});retry.classList.add('zcm-retake');
 const actions=el('div','zcm-photo-actions');actions.append(retry,submit);
 controls.append(choices,actions);card.append(stage,controls);
}
function preview(){
 pendingBox.replaceChildren();if(!draft){update();return;}
 const p=el('div','zcm-preview');
 if(draft.kind==='photo'){const img=el('img');img.src=draft.data;img.alt='Anteprima foto';p.append(img);}
 const info=el('div','zcm-info'),name=el('strong');name.textContent=draft.kind==='photo'?'Foto HD':draft.kind==='sticker'?'Sticker '+draft.sticker:draft.name;info.append(name);
 if(draft.kind==='photo'){
  const group=el('div','zcm-choices');
  for(const [label,once] of [['Normale',false],['Una volta',true]]){const b=button(label,()=>{draft.once=once;preview();});b.setAttribute('aria-pressed',String(draft.once===once));if(once&&chatRoom?.type!=='direct'){b.disabled=true;b.title='Solo chat private';}group.append(b);}
  info.append(group);
 }
 p.append(info,button('Annulla',()=>{if(busy)return;draft=null;pendingBox.replaceChildren();update();}));if(draft.kind==='photo')p.append(button('Anteprima',photoPreview),button('Invia foto',()=>{if(!busy&&!preparing)void send().catch(e=>toast(e.message,true));}));pendingBox.append(p);update();
}
async function send(){
 if(!draft||busy||preparing||!chatRoom)return;const room=chatRoom,owner=current?.me?.id,selected=draft,id=epoch;
 busy=true;update();
 try{
  await post('/api/chat/'+encodeURIComponent(room.type)+'/'+encodeURIComponent(room.id),{text:input.value.trim(),media:selected});
  if(chatRoom!==room||current?.me?.id!==owner||epoch!==id)return;
  draft=null;pendingBox.replaceChildren();input.value='';await loadChat();
 }finally{if(epoch===id){busy=false;update();}}
}
function route(m){return '/api/chat/'+encodeURIComponent(chatRoom.type)+'/'+encodeURIComponent(chatRoom.id)+'/media/'+encodeURIComponent(m.id);}
function bubble(m){
 const media=m.media;if(!media||!chatRoom)return '';
 if(media.kind==='sticker')return '<span class="zcm-sticker">'+escapeHtml(media.sticker)+'</span>';
 if(media.once){const label=media.opened?'Foto visualizzata / scaduta':m.from===current.me.id?'Foto monouso inviata':media.canOpen?'Visualizza foto una volta':'Foto non disponibile';return media.canOpen?'<button type="button" class="zcm-once zcm-once-open" data-zcm-once="'+escapeHtml(m.id)+'">◉ '+label+'</button>':'<div class="zcm-once zcm-once-status" role="status">◉ '+label+'</div>';}
 if(media.kind==='photo')return '<button type="button" class="zcm-photo" data-zcm-photo="'+escapeHtml(m.id)+'" aria-label="Apri foto HD"><img loading="lazy" decoding="async" src="'+escapeHtml(route(m))+'" alt="Foto HD"></button>';
 if(media.kind==='file')return '<a class="zcm-document" href="'+escapeHtml(route(m))+'" download="'+escapeHtml(media.name)+'">📎 '+escapeHtml(media.name)+' · '+Math.ceil(media.size/1000)+' KB</a>';
 return '';
}
root.addEventListener('click',async e=>{
 const b=e.target.closest('[data-zcm-once],[data-zcm-photo]');if(!b||b.disabled||!chatRoom)return;
 const room=chatRoom,owner=current?.me?.id,m=chatHistory.messages.find(x=>x.id===(b.dataset.zcmOnce||b.dataset.zcmPhoto));if(!m)return;
 if(b.dataset.zcmPhoto){const card=panel('Foto HD'),img=el('img','zcm-full');img.src=route(m);img.alt='Foto HD';card.append(img);return;}
 const card=panel('Foto visualizzabile una sola volta'),open=button('Apri adesso',async()=>{
  if(open.disabled)return;open.disabled=true;const original=dialog;
  try{
   secure=true;await secureView(true);if(chatRoom!==room||dialog!==original||document.hidden){if(secure){secure=false;void secureView(false);}return;}
   const result=await post(route(m)+'/open');
   m.media.opened=true;m.media.canOpen=false;forgetChatMemory(room.type,room.id);
   if(chatRoom!==room||current?.me?.id!==owner||dialog!==original||document.hidden)return;
   const raw=atob(result.data.split(',')[1]);const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const blob=new Blob([bytes],{type:'image/jpeg'});
   if(chatRoom!==room||current?.me?.id!==owner||dialog!==original||document.hidden)return;
   mediaURL=URL.createObjectURL(blob);const img=el('img','zcm-full');img.src=mediaURL;img.alt='Foto monouso';img.draggable=false;open.remove();card.append(img);renderChatHistory();
  }catch(err){if(dialog===original){closeDialog();toast(err.message,true);}}
  finally{if(chatRoom===room)void loadChat().catch(()=>{});}
 });const note=el('p');note.textContent='Dopo l’apertura non potrai più riaprire la foto. Non è possibile garantire il blocco degli screenshot.';card.append(note,open);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(liveCamera&&!liveCamera.stream)return;closeDialog();}else if(previewOnResume&&draft?.kind==='photo')photoPreview();});
window.addEventListener('pagehide',closeDialog);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialog)closeDialog();});
window.ZyroMediaComposer={pending:()=>!!draft,send,bubble,reset};
const style=el('style');style.textContent=`
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zcm-enhanced:not(.zv2120-recording){display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:3px!important;padding:5px!important;border-radius:28px!important;min-height:48px!important}
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zcm-enhanced:not(.zv2120-recording)>#chatText{flex:1 1 0%!important;width:0!important;min-width:0!important;padding:0 6px!important;background:transparent!important;border:0!important;box-shadow:none!important;font-size:14px!important;height:40px!important}
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zcm-enhanced:not(.zv2120-recording)>:is(.chat-photo-label,#zyroVoiceMic2119,#chatSend,.zcm-tool){flex:0 0 32px!important;width:32px!important;min-width:32px!important;height:38px!important;min-height:38px!important;padding:0!important;margin:0!important;border:0!important;box-shadow:none!important;background:transparent!important;color:#4e50a7!important;-webkit-text-fill-color:#4e50a7!important;border-radius:50%!important;display:grid!important;place-items:center!important}
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zcm-enhanced:not(.zv2120-recording)>#zcmCamera,html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zcm-enhanced:not(.zv2120-recording)>#chatSend{background:linear-gradient(135deg,#2099c8,#6744ce)!important;color:white!important;-webkit-text-fill-color:white!important;width:38px!important;flex-basis:38px!important}
#chatForm .zyro-compose-caption{display:none!important}#chatForm .zcm-tool svg{width:21px;height:21px}#chatForm input[type=file][hidden]{display:none!important}
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zcm-enhanced:not(.zv2120-recording):not(.zcm-ready)>#chatSend{display:none!important}
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatForm.zcm-enhanced.zcm-ready:not(.zv2120-recording)>:is(#zyroVoiceMic2119,#zcmSticker,#zcmFile,.chat-photo-label){display:none!important}
.zcm-preview{display:flex;align-items:center;gap:8px;padding:7px;border-radius:14px;background:#f4f3ff;color:#34446c}.zcm-preview img{width:58px;height:58px;object-fit:cover;border-radius:9px}.zcm-info{flex:1;min-width:0;overflow-wrap:anywhere}.zcm-choices{display:flex;gap:4px;flex-wrap:wrap}.zcm-choices button[aria-pressed=true]{background:#5b50b8!important;color:white!important}.zcm-preview button,.zcm-dialog button{border:1px solid #d5d9ec;border-radius:12px;padding:8px;background:#f5f4ff;color:#434c80;font-size:13px}.zcm-overlay{position:fixed;inset:0;z-index:2147482000;background:#111735c9;display:grid;place-items:center;padding:16px}.zcm-dialog{max-width:480px;width:100%;max-height:90vh;overflow:auto;background:#f6f7ff;color:#303c67;border-radius:20px;padding:15px;box-sizing:border-box}.zcm-dialog h3{margin:0 0 10px}.zcm-dialog>button{margin:4px}.zcm-full{display:block;width:100%;max-height:72vh;object-fit:contain;user-select:none;-webkit-touch-callout:none}.zcm-stickers{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.zcm-stickers button,.zcm-sticker{font-size:38px!important}.zcm-photo{display:block;padding:0!important;border:0!important;background:none!important;width:auto!important;max-width:100%}.zcm-photo img{width:auto;max-width:100%;max-height:280px;object-fit:contain;border-radius:12px}.zcm-once,.zcm-document{display:block;padding:9px;border-radius:10px;background:#e8e7ff;color:#46448c;font-weight:650;overflow-wrap:anywhere}.zcm-once:disabled{opacity:.65}

/* Outgoing messages only: Zyro blue/lilac palette, existing border and shadow untouched. */
html[data-theme="light"] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatMessages article.chat-bubble.mine{background:linear-gradient(145deg,#d9e8ff 0%,#dfe0fa 56%,#e6dcfc 100%)!important;}
html[data-theme="dark"] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatMessages article.chat-bubble.mine{background:linear-gradient(145deg,#263d70,#46376d)!important;}

/* High contrast for the sender's status and recipient's actionable button. */
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatMessages article.chat-bubble .zcm-once{display:block!important;box-sizing:border-box!important;max-width:100%!important;padding:10px 12px!important;font-size:14px!important;font-weight:700!important;line-height:1.35!important;white-space:normal!important;text-align:left!important;opacity:1!important;filter:none!important;box-shadow:none!important;border-radius:12px!important;}
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatMessages article.chat-bubble .zcm-once-status{background:#f1edfc!important;color:#38376c!important;-webkit-text-fill-color:#38376c!important;border:1px solid #c8c0eb!important;}
html[data-theme] body.zyro-chat-full #appScreen #chatsView #chatConversation #chatMessages article.chat-bubble button.zcm-once-open{background:linear-gradient(135deg,#4059a9,#6545b8)!important;color:#fff!important;-webkit-text-fill-color:#fff!important;border:1px solid #5149a5!important;}
.zcm-dialog .zcm-choices{margin:12px 0}.zcm-dialog .zcm-photo-send{display:block!important;width:100%!important;background:linear-gradient(135deg,#4059a9,#6545b8)!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font-weight:750!important;min-height:44px!important;margin:10px 0!important;}

.zcm-live-video{display:block;width:100%;aspect-ratio:3/4;max-height:62vh;object-fit:contain;background:#10152b;border-radius:16px}.zcm-camera-status{font-size:14px;color:#303c67;min-height:20px}.zcm-dialog .zcm-capture{display:block!important;width:100%!important;min-height:48px!important;background:linear-gradient(135deg,#4059a9,#6545b8)!important;color:white!important;-webkit-text-fill-color:white!important;font-weight:750!important}.zcm-dialog .zcm-capture:disabled{opacity:.55!important}

/* Full-screen camera and send preview only: image can shrink, controls cannot. */
html[data-theme] body .zcm-overlay.zcm-photo-screen{position:fixed!important;inset:0!important;display:block!important;padding:0!important;background:#101329!important;overflow:hidden!important;}
html[data-theme] body .zcm-overlay.zcm-photo-screen>.zcm-photo-page{display:grid!important;grid-template-rows:auto minmax(0,1fr) auto!important;gap:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:#101329!important;color:#fff!important;overflow:hidden!important;box-sizing:border-box!important;box-shadow:none!important;}
.zcm-photo-screen .zcm-photo-top{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px;min-width:0;background:#101329;}
.zcm-photo-screen .zcm-photo-top h3{margin:0!important;text-align:center!important;font-size:16px!important;font-weight:650!important;color:#f5f4ff!important;-webkit-text-fill-color:#f5f4ff!important;letter-spacing:.1px;}
.zcm-photo-screen .zcm-hd-tag{justify-self:end;padding:4px 8px;border:1px solid #9c9ad0;border-radius:8px;color:#e3ddff!important;font-size:11px;font-weight:700;}
.zcm-photo-screen .zcm-photo-stage{position:relative;display:grid;place-items:center;min-height:0;min-width:0;overflow:hidden;background:#080b16;}
html[data-theme] body .zcm-photo-screen .zcm-photo-stage>:is(img.zcm-full,video.zcm-live-video){display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;min-height:0!important;object-fit:contain!important;aspect-ratio:auto!important;border-radius:0!important;margin:0!important;background:#080b16!important;}
.zcm-photo-screen .zcm-camera-controls,.zcm-photo-screen .zcm-preview-controls{display:flex;flex-direction:column;align-items:center;gap:10px;padding:10px 14px calc(14px + env(safe-area-inset-bottom,0px));background:linear-gradient(155deg,#181d39,#29224a);min-width:0;}
html[data-theme] body .zcm-photo-screen .zcm-photo-close{display:grid!important;place-items:center!important;width:40px!important;height:40px!important;min-height:40px!important;padding:0!important;margin:0!important;background:#ffffff16!important;border:1px solid #ffffff27!important;border-radius:50%!important;color:#fff!important;-webkit-text-fill-color:#fff!important;box-shadow:none!important;}
.zcm-photo-screen .zcm-photo-close svg{width:22px;height:22px;}
.zcm-photo-screen .zcm-camera-status{margin:0!important;min-height:0!important;color:#d9d9f1!important;-webkit-text-fill-color:#d9d9f1!important;text-align:center;font-size:12px!important;}
html[data-theme] body .zcm-photo-screen .zcm-camera-controls .zcm-capture{display:grid!important;place-items:center!important;flex:none!important;width:66px!important;height:66px!important;min-height:66px!important;margin:0!important;padding:0!important;border:4px solid #d6cbff!important;border-radius:50%!important;background:#fff!important;color:#5345ac!important;-webkit-text-fill-color:#5345ac!important;box-shadow:0 0 0 3px #ffffff25!important;}
.zcm-photo-screen .zcm-capture svg{width:28px;height:28px;}
html[data-theme] body .zcm-photo-screen .zcm-preview-controls .zcm-choices{display:grid!important;grid-template-columns:1fr 1.5fr;gap:4px!important;width:100%;margin:0!important;padding:4px;background:#ffffff12;border-radius:24px;box-sizing:border-box;}
html[data-theme] body .zcm-photo-screen .zcm-choices button{min-width:0!important;min-height:40px!important;height:auto!important;line-height:1.2!important;margin:0!important;padding:6px!important;border:0!important;border-radius:20px!important;background:transparent!important;color:#e5e3f7!important;-webkit-text-fill-color:#e5e3f7!important;font-size:13px!important;font-weight:650!important;white-space:normal!important;box-shadow:none!important;}
html[data-theme] body .zcm-photo-screen .zcm-choices button[aria-pressed=true]{background:linear-gradient(130deg,#397fca,#7454d0)!important;color:white!important;-webkit-text-fill-color:white!important;}
.zcm-photo-screen .zcm-photo-actions{display:grid;grid-template-columns:minmax(76px,.7fr) minmax(0,1.3fr);gap:10px;width:100%;}
html[data-theme] body .zcm-photo-screen .zcm-photo-actions button{width:100%!important;min-width:0!important;min-height:48px!important;height:48px!important;padding:6px!important;margin:0!important;border-radius:24px!important;font-weight:700!important;font-size:15px!important;box-shadow:none!important;}
html[data-theme] body .zcm-photo-screen .zcm-retake{background:#ffffff12!important;border:1px solid #ffffff30!important;color:#fff!important;-webkit-text-fill-color:#fff!important;}
html[data-theme] body .zcm-photo-screen .zcm-photo-actions .zcm-photo-send{background:linear-gradient(135deg,#278ec6,#6b47cd)!important;border:0!important;color:white!important;-webkit-text-fill-color:white!important;}
@media(max-height:440px){.zcm-photo-screen .zcm-camera-controls,.zcm-photo-screen .zcm-preview-controls{gap:4px;padding-top:4px;padding-bottom:5px}.zcm-photo-screen .zcm-photo-top{padding-top:2px;padding-bottom:2px}html[data-theme] body .zcm-photo-screen .zcm-camera-controls .zcm-capture{width:48px!important;height:48px!important;min-height:48px!important}}

/* Zyro Aurora glass camera: light theme only, same fixed camera layout and media flow. */
html[data-theme="light"] body .zcm-overlay.zcm-photo-screen,
html[data-theme="light"] body .zcm-overlay.zcm-photo-screen>.zcm-photo-page{
 background:radial-gradient(ellipse at 8% 2%,#c9eeff 0%,transparent 48%),radial-gradient(ellipse at 92% 91%,#dccbff 0%,transparent 50%),linear-gradient(150deg,#edf7ff,#e7e5fa 52%,#e0ddf8)!important;color:#343a69!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-photo-top{
 background:linear-gradient(120deg,#ffffff70,#e9eaff50)!important;border-bottom:1px solid #ffffffaa;box-shadow:0 3px 16px #7775b314;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-photo-top h3{
 color:#393b71!important;-webkit-text-fill-color:#393b71!important;font-weight:750!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-photo-close{
 background:linear-gradient(145deg,#ffffffc9,#ded8faad)!important;border:1px solid #b7c3ec!important;color:#5147a1!important;-webkit-text-fill-color:#5147a1!important;box-shadow:0 3px 10px #6a6cb91c!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-hd-tag{
 background:#ffffff85;border-color:#a6b8eb;color:#4959a0!important;-webkit-text-fill-color:#4959a0!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-photo-stage{
 margin:9px 10px 6px;border-radius:20px;border:1px solid #ffffffd9;background:linear-gradient(145deg,#c8dff8,#d9d4f5)!important;box-shadow:0 4px 18px #5355a11a,inset 0 0 0 1px #b0b9e833;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-photo-stage>:is(img.zcm-full,video.zcm-live-video){
 background:transparent!important;
}
html[data-theme="light"] body .zcm-photo-screen :is(.zcm-camera-controls,.zcm-preview-controls){
 margin:0 10px 8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));border-radius:24px;border:1px solid #ffffffce;background:linear-gradient(125deg,#f3faffc4,#ded6fac7)!important;box-shadow:0 5px 16px #5b65ac1a,inset 0 1px 0 #ffffffc4;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-camera-status{
 color:#48517f!important;-webkit-text-fill-color:#48517f!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-camera-controls .zcm-capture{
 background:linear-gradient(135deg,#239acb,#6550d1)!important;color:white!important;-webkit-text-fill-color:white!important;border:4px solid #f5f6ff!important;box-shadow:0 0 0 2px #8e9ae9,0 5px 16px #6365c64d!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-preview-controls .zcm-choices{
 background:#ffffff79!important;border:1px solid #bfc6e967;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-choices button{
 color:#414575!important;-webkit-text-fill-color:#414575!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-choices button[aria-pressed=true]{
 background:linear-gradient(135deg,#287ab8,#6848bd)!important;color:white!important;-webkit-text-fill-color:white!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-retake{
 background:linear-gradient(145deg,#ffffffb3,#e7e1fb)!important;border:1px solid #bac2e7!important;color:#484879!important;-webkit-text-fill-color:#484879!important;
}
html[data-theme="light"] body .zcm-photo-screen .zcm-photo-actions .zcm-photo-send{
 background:linear-gradient(135deg,#247fb4,#6946c6)!important;color:#fff!important;-webkit-text-fill-color:#fff!important;
}
@media(max-height:440px){html[data-theme="light"] body .zcm-photo-screen .zcm-photo-stage{margin:3px 8px}html[data-theme="light"] body .zcm-photo-screen :is(.zcm-camera-controls,.zcm-preview-controls){margin-bottom:3px;padding:4px 10px}}

/* Camera-facing control: retain the centered shutter and existing Zyro palette. */
.zcm-photo-screen .zcm-camera-actions{display:grid;grid-template-columns:52px 1fr 52px;align-items:center;justify-items:center;gap:12px;width:min(100%,340px);}
html[data-theme] body .zcm-photo-screen .zcm-camera-actions .zcm-camera-switch{display:grid!important;place-items:center!important;width:48px!important;height:48px!important;min-height:48px!important;margin:0!important;padding:0!important;border-radius:50%!important;background:#ffffff16!important;border:1px solid #ffffff40!important;color:#fff!important;-webkit-text-fill-color:#fff!important;box-shadow:none!important;}
.zcm-photo-screen .zcm-camera-switch svg{width:26px;height:26px;}
html[data-theme="light"] body .zcm-photo-screen .zcm-camera-actions .zcm-camera-switch{background:linear-gradient(145deg,#fff,#e3defb)!important;border-color:#bac2e7!important;color:#5147a1!important;-webkit-text-fill-color:#5147a1!important;box-shadow:0 3px 12px #6365c626!important;}
html[data-theme] body .zcm-photo-screen .zcm-camera-actions .zcm-camera-switch:disabled{opacity:.5!important;}

/* Exact portrait 4:5 viewfinder: the canvas uses the same centered cover crop. */
.zcm-photo-screen .zcm-stage-45{container-type:size;}
.zcm-photo-screen .zcm-frame-45{width:min(100%,80cqh);aspect-ratio:4/5;max-width:100%;max-height:100%;position:relative;overflow:hidden;border-radius:16px;background:#10152b;}
html[data-theme] body .zcm-photo-screen .zcm-frame-45>video.zcm-live-video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-height:none!important;aspect-ratio:auto!important;object-fit:cover!important;object-position:center!important;border-radius:0!important;margin:0!important;}
html[data-theme] body .zcm-photo-screen .zcm-frame-45>video[data-zcm-facing="user"]{transform:scaleX(-1)!important;}
`;document.head.append(style);form.classList.add('zcm-enhanced');update();
})();
