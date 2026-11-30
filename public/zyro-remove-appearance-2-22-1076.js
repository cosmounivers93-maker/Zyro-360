/* Keep the app color chooser removed without watching chat/list updates. */
(()=>{'use strict';
 const selectors='.zyro-appearance-panel,[data-appearance-picker],.theme-picker,.color-picker';
 const clean=root=>{
   if(!root||root.nodeType!==1)return;
   if(root.matches?.(selectors))root.remove();
   root.querySelectorAll?.(selectors).forEach(node=>node.remove());
   root.querySelectorAll?.('[data-theme-choice]').forEach(node=>{
     const panel=node.closest(selectors);if(panel)panel.remove();else node.remove();
   });
   for(const node of root.querySelectorAll?.('h1,h2,h3,h4,p,strong,span,div')||[]){
     if(node.children.length||!/^scegli il colore della tua app$/i.test((node.textContent||'').trim()))continue;
     let card=node;
     for(let depth=0;depth<6&&card.parentElement&&card.parentElement!==root;depth++){
       const parent=card.parentElement,text=(parent.innerText||parent.textContent||'').toLowerCase();
       if(/zyro aurora|ocean blue|cyber violet|emerald glass|ripristina zyro/.test(text)&&!/esci dall.account/.test(text))card=parent;else break;
     }
     if(card!==node)card.remove();
   }
 };
 const observe=root=>{if(!root||root.dataset.appearanceCleanup==='1')return;root.dataset.appearanceCleanup='1';clean(root);new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(clean))).observe(root,{childList:true,subtree:true});};
 const start=()=>{
   observe(document.getElementById('settingsView'));
   observe(document.getElementById('profileSettingsDrawer'));
   const rootObserver=new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
     if(node.nodeType!==1)return;
     if(node.id==='settingsView'||node.id==='profileSettingsDrawer')observe(node);
     node.querySelectorAll?.('#settingsView,#profileSettingsDrawer').forEach(observe);
   })));
   rootObserver.observe(document.body,{childList:true});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
