/* Remove the app color chooser only inside settings/profile. */
(()=>{'use strict';
 const selectors='.zyro-appearance-panel,[data-appearance-picker],.theme-picker,.color-picker';
 const clean=root=>{
  if(!root||root.nodeType!==1)return;
  if(root.matches?.(selectors))root.remove();
  root.querySelectorAll?.(selectors).forEach(n=>n.remove());
  root.querySelectorAll?.('[data-theme-choice]').forEach(n=>{const p=n.closest(selectors);if(p)p.remove();else n.remove()});
  for(const n of root.querySelectorAll?.('h1,h2,h3,h4,p,strong,span,div')||[]){
   if(n.children.length||!/^scegli il colore della tua app$/i.test((n.textContent||'').trim()))continue;
   let card=n;
   for(let i=0;i<6&&card.parentElement&&card.parentElement!==root;i++){
    const p=card.parentElement,t=(p.innerText||p.textContent||'').toLowerCase();
    if(/zyro aurora|ocean blue|cyber violet|emerald glass|ripristina zyro/.test(t)&&!/esci dall.account/.test(t))card=p;else break;
   }
   if(card!==n)card.remove();
  }
 };
 const observe=root=>{
  if(!root||root.dataset.colorChoiceRemoved==='1')return;
  root.dataset.colorChoiceRemoved='1';clean(root);
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(clean))).observe(root,{childList:true,subtree:true});
 };
 const start=()=>{
  observe(document.getElementById('settingsView'));observe(document.getElementById('profileSettingsDrawer'));
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{
   if(n.nodeType!==1)return;
   if(n.id==='settingsView'||n.id==='profileSettingsDrawer')observe(n);
   n.querySelectorAll?.('#settingsView,#profileSettingsDrawer').forEach(observe);
  }))).observe(document.body,{childList:true});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
