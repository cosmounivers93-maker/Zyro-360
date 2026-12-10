import {locales,translate,renderLabel} from './labels.mjs';
import {sectionSlots} from './section-slots.mjs';

// Explicit component slots. Never translate containers, user data or a live map.
const slots=[
 ...sectionSlots,
 ...[['home','home'],['circles','circles'],['modes','modes'],['chats','chats'],['settings','profile']].map(([view,key])=>['.bottom-nav [data-view="'+view+'"] > span:last-child','nav.'+key]),
 ['#zyroSettingsTitle','settings.title'],['#profileMore .zyro-profile-more-label','settings.more'],['#settingsDrawerBack','settings.back'],
 ...['help','quickSos','premium','emergency','invitees','permissions','notifications','privacy','deletion','logout'].flatMap(key=>[
  ['#zyroSettingsMenu [data-settings-target="'+key+'"] > span:nth-child(2)','settings.'+key],
  ['#zyroSettingsMenu [data-settings-target="'+key+'"] > span:nth-child(2) > small','settings.'+key+'.detail']
 ])
];
const names={it:'Italiano',en:'English',es:'Español',fr:'Français'};
export function mountMenu({doc=document,getAccount,openPane,storage=localStorage}){
 const menu=doc.getElementById('zyroSettingsMenu'),host=doc.getElementById('zyroSettingsPanels');
 if(!menu||!host)return null;
 let owner=null,locale='it';
 const records=new WeakMap();
 const dynamic=new Map();
 const dynamicTargets=new Set(['pickArm','pickStatus','journeyStatus','checkinStatus']);
 function display(key,fallback,target){
  if(translate(key,'it')!==fallback)return fallback;
  const account=getAccount();
  const effective=account?.isOwner===true&&account.id===owner?locale:'it';
  const value=translate(key,effective);
  if(dynamicTargets.has(target))dynamic.set(target,{key,last:value});
  return value;
 }
 function paintDynamic(){
  for(const [id,record] of dynamic){
   const el=doc.getElementById(id),node=el?.firstChild;
   if(!node||node.nodeType!==3||el.childNodes.length!==1||node.data!==record.last)continue;
   renderLabel(node,record.key,locale);record.last=node.data;
  }
 }
 function paint(el,key){
  const node=el?.firstChild;if(!node||node.nodeType!==3)return;
  // Only the Italian source text or our previously rendered label is eligible.
  if(node.data.trim()!==translate(key,'it')&&node.data!==records.get(node)?.last)return;
  const prior=records.get(node);
  const lead=prior?.last===node.data?prior.lead:node.data.match(/^\s*/)[0];
  const tail=prior?.last===node.data?prior.tail:node.data.match(/\s*$/)[0];
  const next=lead+translate(key,locale)+tail;
  if(node.data!==next)node.data=next;
  records.set(node,{last:next,lead,tail});
 }
 function attr(el,name,key){
  if(el)el.setAttribute(name,translate(key,locale));
 }
 const button=doc.createElement('button');button.type='button';button.dataset.settingsTarget='language';
 const glyph=doc.createElement('span');glyph.className='zyro-settings-glyph';glyph.textContent='◎';glyph.setAttribute('aria-hidden','true');
 const copy=doc.createElement('span');copy.append(doc.createTextNode('Lingua'));const detail=doc.createElement('small');detail.textContent=translate('settings.language.description');copy.append(detail);
 const arrow=doc.createElement('b');arrow.textContent='›';button.append(glyph,copy,arrow);
 const panel=doc.createElement('section');panel.className='zyro-settings-pane';panel.dataset.pane='language';panel.hidden=true;
 const card=doc.createElement('div');card.className='zyro-permission-panel';const title=doc.createElement('h4');title.textContent='Lingua';
 const info=doc.createElement('p');info.className='setting-description';info.textContent=translate('settings.language.saved');
 const group=doc.createElement('div');group.className='zyro-i18n-options';group.setAttribute('role','group');
 const choices=new Map();
 for(const code of locales){
  const choice=doc.createElement('button');choice.type='button';choice.className='btn btn-outline btn-wide';choice.dataset.language=code;choice.textContent=names[code];group.append(choice);choices.set(code,choice);
  choice.addEventListener('click',()=>{if(!owner||getAccount()?.id!==owner||getAccount()?.isOwner!==true)return;locale=code;try{storage.setItem('zyro.i18n.keyed:'+owner,code);}catch{}render();});
 }
 card.append(title,info,group);panel.append(card);
 function render(){
  paintDynamic();
  for(const [selector,key] of slots)paint(doc.querySelector(selector),key);
  attr(doc.getElementById('profileMore'),'aria-label','settings.more.aria');
  attr(doc.getElementById('profileMore'),'title','settings.more');
  attr(doc.getElementById('profileSettingsClose'),'aria-label','settings.close');
  paint(copy,'settings.language');paint(detail,'settings.language.description');paint(title,'settings.language');paint(info,'settings.language.saved');
  group.setAttribute('aria-label',translate('settings.language.description',locale));
  for(const [code,choice] of choices)choice.setAttribute('aria-pressed',String(code===locale));
  const section=doc.getElementById('profileSettingsDrawer')?.dataset.section;
  if(section==='language'){
   const heading=doc.getElementById('settingsDrawerHeading');
   if(heading?.firstChild?.nodeType===3)renderLabel(heading.firstChild,'settings.language',locale);
  }
 }
 function sync(){
  const account=getAccount(),next=account?.isOwner===true&&account.id?account.id:null;
  if(next!==owner){
   if(owner){locale='it';render();}
   owner=next;
   if(owner){try{const saved=storage.getItem('zyro.i18n.keyed:'+owner);if(locales.includes(saved))locale=saved;}catch{}}
  }
  if(!owner){button.remove();panel.remove();return;}
  if(!button.isConnected)menu.append(button);
  if(!panel.isConnected)host.append(panel);
  render();
 }
 button.addEventListener('click',()=>{if(getAccount()?.isOwner===true&&getAccount()?.id===owner){openPane('language');render();}});
 sync();
 return {sync,display};
}
function start(){
 const instance=mountMenu({getAccount:()=>typeof current==='undefined'?null:current?.me,openPane:name=>{if(typeof showProfileSettingsPane==='function')showProfileSettingsPane(name);}});
 if(!instance)return;
 window.ZyroI18nDisplay=instance.display;
 window.addEventListener('zyro:presence-state',instance.sync);
 window.addEventListener('zyro:android-resume',instance.sync);
 // Login/logout visibility is the only observed attribute. No application text is observed.
 const auth=document.getElementById('authScreen');
 if(auth)new MutationObserver(instance.sync).observe(auth,{attributes:true,attributeFilter:['class']});
}
if(typeof document!=='undefined'&&!globalThis.__zyroI18nManual){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}
