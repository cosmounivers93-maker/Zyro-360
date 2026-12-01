import fs from 'node:fs';
import path from 'node:path';
const out='aurora-preview-dist';
fs.mkdirSync(out,{recursive:true});
for(const f of fs.readdirSync('public',{withFileTypes:true})){
 if(f.isFile() && /\.(css|png|svg|webp|jpg|jpeg|woff2?)$/i.test(f.name))fs.copyFileSync(path.join('public',f.name),path.join(out,f.name));
}
let html=fs.readFileSync('public/app-2-22-1086/index.html','utf8');
html=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*rel=["']manifest["'][^>]*>/gi,'').replace(/<body[^>]*>/i,'<body>').replace('id="appScreen" class="app-shell hidden"','id="appScreen" class="app-shell"');
html=html.replace(/<head>/i,'<head><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:; font-src \'self\'; connect-src \'none\'; form-action \'none\'; object-src \'none\'; base-uri \'none\'">');
html=html.replace('</head>','<link rel="stylesheet" href="/preview-only.css"></head>');
html=html.replace('</body>','<script src="/preview-only.js" defer></script></body>');
fs.writeFileSync(path.join(out,'index.html'),html);
fs.writeFileSync(path.join(out,'preview-only.css'),`
#authScreen,.zyro-welcome-screen{display:none!important}
#appScreen{visibility:visible!important}
#connectionText{font-size:10px!important;color:#285d83!important}
#zyroVectorMap{background:#e8f0ed url('/demo-map.svg') center/cover no-repeat!important}
#mapAttribution{display:none!important}
#mapStatus{color:#264967!important}
#appScreen #chatsView #chatRooms .chat-room{min-height:64px!important}
.preview-bubble{align-self:flex-start;border-radius:17px 17px 17px 5px;padding:13px 15px;background:#fff;color:#203752;max-width:83%;box-shadow:0 3px 12px #29466b15}
.preview-bubble.mine{align-self:flex-end;background:#d3edf8;border-radius:17px 17px 5px 17px}
.preview-bubble small{display:block;color:#546a82;margin-top:5px;font-size:10px;text-align:right}
#previewNotice{position:fixed;z-index:99999;bottom:calc(86px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);background:#193b57;color:white;font:13px system-ui;padding:10px 14px;border-radius:12px;max-width:90%;text-align:center;pointer-events:none}
`);
fs.writeFileSync(path.join(out,'demo-map.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 650"><rect width="400" height="650" fill="#e8eeed"/><g fill="#cde3cd"><rect x="20" y="40" width="100" height="110" rx="14"/><rect x="255" y="200" width="105" height="125" rx="12"/><rect x="20" y="430" width="100" height="90" rx="10"/></g><g stroke="#fff" stroke-width="13" fill="none"><path d="M-20 140 L420 480 M-20 330 L420 100 M-20 530 L420 320 M80 -20 L310 670 M200 -20 L50 670 M350 -20 L200 670"/><path d="M0 70H400 M0 220H400 M0 390H400 M0 590H400" stroke-width="7"/></g><path d="M-20 260 Q140 220 205 340T420 430" stroke="#f4d18c" stroke-width="14" fill="none"/><circle cx="200" cy="320" r="52" fill="#70c7eb" opacity=".23"/><circle cx="200" cy="320" r="13" fill="#258bc4" stroke="white" stroke-width="4"/><g fill="#35536d" font-family="sans-serif" font-size="12"><text x="140" y="295">Tu · esempio</text><text x="20" y="620">Mappa illustrativa, nessun GPS reale</text></g></svg>`);
fs.writeFileSync(path.join(out,'preview-only.js'),`
const q=id=>document.getElementById(id);
const show=id=>{for(const v of document.querySelectorAll('#appScreen .view'))v.classList.toggle('hidden',v.id!==id+'View');for(const b of document.querySelectorAll('.bottom-nav [data-view]'))b.classList.toggle('active',b.dataset.view===id);document.body.classList.remove('zyro-chat-full');q('chatsView')?.classList.remove('is-conversation');q('chatConversation')?.classList.add('hidden');window.scrollTo(0,0);};
const label=(id,value)=>{if(q(id))q(id).textContent=value};
label('connectionText','ANTEPRIMA · DEMO');label('mapStatus','Mappa illustrativa · GPS non attivo');label('profileName','Utente demo');label('profileEmail','Profilo dimostrativo');
const rooms=q('chatRooms');
if(rooms)rooms.innerHTML=['Anna','Marco','Famiglia'].map((name,i)=>'<button type="button" class="chat-room" data-demo-room="'+name+'"><span class="chat-room-icon">'+name[0]+'</span><span class="chat-room-text"><strong>'+name+'</strong><small>'+['Ci vediamo tra poco?','Tutto bene!','Buona giornata'][i]+'</small></span><span class="chat-room-meta">10:20</span><span class="chat-room-chevron">›</span></button>').join('');
if(q('circlesList'))q('circlesList').innerHTML='<article class="circle-card"><strong>Famiglia</strong><p>3 persone · esempio</p></article><article class="circle-card"><strong>Amici</strong><p>2 persone · esempio</p></article>';
function notice(){let el=q('previewNotice');if(!el){el=document.createElement('div');el.id='previewNotice';document.body.append(el)}el.textContent='Solo anteprima grafica: nessuna azione reale.';clearTimeout(window.demoTimer);window.demoTimer=setTimeout(()=>el.remove(),2500)}
function closeDrawer(){const d=q('profileSettingsDrawer');if(d){d.classList.remove('is-open');d.setAttribute('inert','');d.setAttribute('aria-hidden','true')}}
document.addEventListener('submit',e=>{e.preventDefault();notice()},true);
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a,[data-demo-room]');if(!b)return;e.preventDefault();
 if(b.matches('.bottom-nav [data-view]')){closeDrawer();show(b.dataset.view);return}
 if(b.id==='profileMore'){const d=q('profileSettingsDrawer');d?.classList.add('is-open');d?.removeAttribute('inert');d?.setAttribute('aria-hidden','false');return}
 if(b.closest('#profileSettingsDrawer') && /close|chiudi/i.test(b.id+' '+b.getAttribute('aria-label'))){closeDrawer();return}
 if(b.dataset.modeTarget){q(b.dataset.modeTarget)?.scrollIntoView({block:'start'});return}
 if(b.id==='chatClose'){show('chats');return}
 if(b.dataset.demoRoom){q('chatsView').classList.add('is-conversation');q('chatConversation').classList.remove('hidden');document.body.classList.add('zyro-chat-full');label('chatTitle',b.dataset.demoRoom);label('chatSubtitle','Conversazione dimostrativa');q('chatMessages').innerHTML='<div class="preview-bubble">Ciao! Sei arrivato?<small>10:15</small></div><div class="preview-bubble mine">Sì, tutto bene!<small>10:17</small></div><div class="preview-bubble">Perfetto, ci vediamo tra poco.<small>10:18</small></div>';return}
 if(b.id==='chatManageCircles'){show('circles');return}
 notice();
},true);
for(const el of document.querySelectorAll('input,textarea,select')){if(!el.closest('#authScreen')&&el.type!=='file')continue;el.disabled=true}
show('home');
`);
