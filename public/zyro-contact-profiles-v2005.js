/* Minimal contact profile. All block/removal operations are authorized by server. */
(function(){
 'use strict';
 if(window.ZyroContactProfiles2005)return;window.ZyroContactProfiles2005=true;
 const by=id=>document.getElementById(id);
 if(!by('chatTitle')||!by('chatRooms'))return;
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n;};
 const btn=(txt,fn,cls='')=>{const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b;};
 const dialog=el('dialog','zyro-contact-profile');dialog.id='zyroContactProfile2005';document.body.append(dialog);
 const css=el('style');css.textContent='.zyro-contact-profile{position:fixed;inset:auto 0 0;margin:0 auto;width:min(100%,480px);max-height:85dvh;overflow:auto;box-sizing:border-box;padding:20px 20px max(24px,env(safe-area-inset-bottom));border:1px solid #bfcee9;border-radius:26px 26px 0 0;background:linear-gradient(145deg,#f9fcff,#e6eeff,#efeafa);color:#293e70;box-shadow:0 -8px 32px #30457438;z-index:20000}.zyro-contact-profile::backdrop{background:#1d294b66}.zyro-contact-profile header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}.zyro-contact-profile h2{margin:0;font-size:20px}.zyro-contact-profile button{min-height:44px;border:1px solid #b5c8e8;background:#ffffffad;color:#304c82;border-radius:12px;padding:10px;font-weight:700}.zyro-contact-profile .zyro-contact-avatar{display:grid;place-items:center;overflow:hidden;width:76px;height:76px;margin:12px auto;border-radius:50%;background:#c9dcf9;font-size:26px;font-weight:800}.zyro-contact-avatar img{width:100%;height:100%;object-fit:cover}.zyro-contact-profile .zyro-contact-name{text-align:center;font-size:23px;margin:10px 0;font-weight:800}.zyro-contact-profile .zyro-staff{text-align:center;padding:9px;border-radius:14px;background:linear-gradient(135deg,#fff1db,#ffe5cc);color:#aa4300;font-weight:750}.zyro-contact-profile .zyro-contact-actions{display:grid;gap:8px;margin-top:18px}.zyro-contact-profile .danger{color:#aa354a;background:#fff2f4;border-color:#efc6d0}.zyro-contact-profile small{display:block;color:#4e6487;line-height:1.45;margin:10px 0}.zyro-contact-open{font-size:12px;border:0;background:transparent;color:#41629f;font-weight:800;padding:6px;min-height:34px}.zyro-blocked-open{margin:8px 0;width:100%;min-height:40px;border-radius:12px;border:1px solid #c6d4e9;color:#345384;background:#f4f8ff}';
 css.textContent+=' .zyro-contact-profile .zyro-contact-avatar{width:112px;height:112px;border:3px solid #3888df;background:#dce9ff}.zyro-full-contact-photo{display:block;width:100%;height:auto;max-height:62dvh;object-fit:contain;border-radius:12px;margin:12px auto}.zyro-full-contact-photo-button{display:block;margin:8px auto}';
 document.head.append(css);
 let version=0,owner='';
 const me=()=>current?.me?.id||'';
 dialog.addEventListener('close',()=>version++);
 function base(title){dialog.replaceChildren();const h=el('header');h.append(el('h2','',title),btn('Chiudi',()=>dialog.close()));dialog.append(h);if(!dialog.open)dialog.showModal();}
 function fail(e){const n=el('p','',e?.message||'Operazione non riuscita.');n.setAttribute('role','alert');dialog.append(n);}
 async function open(id){
  const who=me(),seq=++version;if(!who||id===who)return;
  owner=who;base('Profilo contatto');dialog.append(el('p','','Caricamento…'));
  try{
   const data=await api('/api/contact-profiles/'+encodeURIComponent(id));
   if(seq!==version||who!==me()||!dialog.open)return;
   const u=data.profile;if(!u||u.id!==id)throw Error('Profilo non disponibile.');
   base('Profilo contatto');
   const av=el('div','zyro-contact-avatar');
   if(typeof u.avatar==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/i.test(u.avatar)&&u.avatar.length<220000){const img=el('img');img.src=u.avatar;img.alt='Foto profilo';av.append(img);}else av.textContent=String(u.name||'?').slice(0,1).toUpperCase();
   const name=el('div','zyro-contact-name',u.name||'Contatto');
   const nameRole=u.adminRole==='owner'?'owner':u.adminRole==='delegate'?'delegate':'';
   if(nameRole){const symbol=el('span','zyro-name-role2048 zyro-name-role-'+nameRole);symbol.setAttribute('role','img');symbol.setAttribute('aria-label',nameRole==='owner'?'Creatore Zyro 360':'Admin · Staff Zyro 360');symbol.title=nameRole==='owner'?'Creatore Zyro 360':'Staff Zyro 360';symbol.innerHTML=zyroAdminIcon1120(nameRole==='owner'?'crown':'shield');name.append(symbol);}
   dialog.append(av,name);
   if(u.battery&&Number.isInteger(u.battery.level)&&Date.now()-u.battery.updatedAt<=900000)dialog.append(el('small','zyro-presence-battery','Batteria '+u.battery.level+'%'+(u.battery.charging?' · In carica':'')));
   if(av.querySelector('img')){
    const view=btn('Visualizza foto intera',()=>{
     const picture=el('img','zyro-full-contact-photo');picture.src=u.avatar;picture.alt='Foto profilo di '+(u.name||'Contatto');
     base('Foto profilo');dialog.append(picture,btn('Torna al profilo',()=>void open(id)));
    });
    view.className='zyro-full-contact-photo-button';dialog.append(view);
   }
   if(nameRole==='owner')dialog.append(el('div','zyro-staff zyro-staff-owner','CREATORE · ADMIN'));
   else if(u.isAdmin===true)dialog.append(el('div','zyro-staff','ADMIN · Questo membro fa parte dello staff di Zyro 360'));
   const actions=el('div','zyro-contact-actions');dialog.append(actions);
   if(data.canChat){actions.append(btn('Apri chat privata',()=>{dialog.close();openChat('direct',id);}));if(window.ZyroCalls1117&&typeof window.ZyroCalls1117.start==='function')actions.append(btn('Chiama contatto',()=>{dialog.close();void window.ZyroCalls1117.start(id);}));}
   actions.append(btn(u.blocked?'Sblocca contatto':'Blocca chat privata e inviti',async()=>{
    if(!u.blocked&&!confirm('Bloccare messaggi privati e inviti con questo contatto? I gruppi in comune e i permessi di sicurezza restano invariati.'))return;
    if(who!==me())return;
    try{await post('/api/contact-profiles/'+encodeURIComponent(id)+'/block',{blocked:!u.blocked});if(who!==me())return;await refresh();if(u.blocked&&!data.privateLinks?.length&&!data.sharedGroup){await blocked();}else await open(id);}catch(e){fail(e);}
   },u.blocked?'':'danger'));
   if(data.privateLinks?.length)actions.append(btn('Rimuovi dalla cerchia privata',async()=>{
    if(!confirm('Rimuovere il collegamento privato? '+(data.sharedGroup?'I gruppi in comune restano attivi. ':'Per collegarsi di nuovo servirà un invito.')))return;
    try{for(const c of data.privateLinks){if(who!==me())throw Error('Account cambiato.');await post(c.mine?'/api/circles/delete':'/api/circles/leave',{circleId:c.id});}await refresh();dialog.close();closeChat();toast('Collegamento privato rimosso.');}catch(e){fail(e);}
   },'danger'));
   for(const g of data.removableGroups||[])actions.append(btn('Rimuovi da '+g.name,async()=>{
    if(!confirm('Rimuovere '+u.name+' dal gruppo '+g.name+'?'))return;
    try{if(who!==me())return;await post('/api/circles/remove',{circleId:g.id,userId:id});await refresh();dialog.close();closeChat();}catch(e){fail(e);}
   },'danger'));
   dialog.append(el('small','','Il blocco riguarda messaggi privati e inviti personali. I gruppi in comune, la posizione e gli SOS seguono i rispettivi permessi. Gestiscili separatamente nelle Cerchie.'));
  }catch(e){if(seq===version&&who===me()&&dialog.open){base('Profilo contatto');fail(e);}}
 }
 async function blocked(){
  const who=me(),seq=++version;if(!who)return;owner=who;base('Contatti bloccati');dialog.append(el('p','','Caricamento…'));
  try{const data=await api('/api/contact-profiles/blocked');if(seq!==version||who!==me()||!dialog.open)return;base('Contatti bloccati');const a=el('div','zyro-contact-actions');dialog.append(a);for(const p of data.profiles||[])a.append(btn(p.name||'Contatto',()=>void open(p.id)));if(!a.children.length)a.append(el('p','','Nessun contatto bloccato.'));}catch(e){if(seq===version)fail(e);}
 }
 const title=by('chatTitle'),header=title.parentElement;
 const profile=btn('Vedi profilo',()=>{if(chatRoom?.type==='direct')void open(chatRoom.id);},'zyro-contact-open');profile.hidden=true;header.append(profile);
 const openBlocked=btn('Contatti bloccati',()=>void blocked(),'zyro-blocked-open');by('chatRooms').before(openBlocked);
 const render=()=>{if(dialog.open&&owner!==me()){dialog.close();dialog.replaceChildren();}profile.hidden=chatRoom?.type!=='direct';openBlocked.hidden=!!chatRoom;};
 const conv=by('chatConversation');new MutationObserver(render).observe(conv,{attributes:true,attributeFilter:['class']});new MutationObserver(render).observe(title,{childList:true});
 document.addEventListener('click',e=>{if(e.target===title&&chatRoom?.type==='direct')void open(chatRoom.id);});
 window.addEventListener('zyro:android-resume',render);const auth=by('authScreen'),app=by('appScreen');for(const root of [auth,app])if(root)new MutationObserver(()=>{render();if(dialog.open&&auth&&!auth.classList.contains('hidden')){dialog.close();dialog.replaceChildren();}}).observe(root,{attributes:true,attributeFilter:['class','hidden']});render();
})();
