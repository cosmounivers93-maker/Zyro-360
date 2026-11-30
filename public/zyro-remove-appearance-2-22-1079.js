/* Remove the app color chooser wherever settings are mounted. */
(()=>{'use strict';
 const selectors='.zyro-appearance-panel,[data-appearance-picker],.theme-picker,.color-picker,[data-theme-choice]';
 const palette=/zyro aurora|ocean blue|cyber violet|emerald glass|sunset neon|ruby red|royal indigo|electric cyan|jade green|golden amber|neon rose|cobalt blue|ripristina zyro/i;
 const clean=root=>{
  if(!root||root.nodeType!==1)return;
  if(root.matches?.(selectors))root.remove();
  root.querySelectorAll?.(selectors).forEach(n=>n.remove());
  const nodes=[];
  if(root.matches?.('h1,h2,h3,h4,p,strong,span,div,button'))nodes.push(root);
  root.querySelectorAll?.('h1,h2,h3,h4,p,strong,span,div,button').forEach(n=>nodes.push(n));
  for(const n of nodes){
   const label=(n.textContent||'').replace(/\\s+/g,' ').trim();
   if(!/^scegli il colore della tua app$/i.test(label))continue;
   let card=n;
   for(let i=0;i<6&&card.parentElement&&card.parentElement!==document.body;i++){
    const p=card.parentElement,t=(p.innerText||p.textContent||'').toLowerCase();
    if(palette.test(t)&&!/esci dall.account/.test(t))card=p;else break;
   }
   if(card!==n)card.remove();
  }
 };
 const start=()=>{
  clean(document.documentElement);
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1)clean(n)}))).observe(document.body,{childList:true,subtree:true});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
