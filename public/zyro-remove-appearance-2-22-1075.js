/* Removes the color picker even if an older profile drawer fragment is reused. */
(()=>{'use strict';
 const selectors='.zyro-appearance-panel,[data-appearance-picker],.theme-picker,.color-picker';
 function removeAppearancePicker(){
   document.querySelectorAll(selectors).forEach(node=>node.remove());
   document.querySelectorAll('#settingsView [data-theme-choice],#profileSettingsDrawer [data-theme-choice]').forEach(node=>{
     const card=node.closest('.zyro-appearance-panel,[data-appearance-picker],.theme-picker,.color-picker');
     if(card)card.remove();else node.remove();
   });
   const roots=[document.getElementById('settingsView'),document.getElementById('profileSettingsDrawer')].filter(Boolean);
   for(const root of roots){
     for(const node of root.querySelectorAll('h1,h2,h3,h4,p,strong,span,div')){
       if(node.children.length||!/^scegli il colore della tua app$/i.test((node.textContent||'').trim()))continue;
       let card=node;
       for(let depth=0;depth<6&&card.parentElement&&card.parentElement!==root;depth++){
         const parent=card.parentElement,text=(parent.innerText||parent.textContent||'').toLowerCase();
         if(/zyro aurora|ocean blue|cyber violet|emerald glass|ripristina zyro/.test(text)&&!/esci dall.account/.test(text))card=parent;
         else break;
       }
       if(card!==node){card.remove();break;}
     }
   }
 }
 const start=()=>{removeAppearancePicker();new MutationObserver(removeAppearancePicker).observe(document.body,{childList:true,subtree:true});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
