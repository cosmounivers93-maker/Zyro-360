// Decorative illustrations only; never simulate an actual alert or change SOS controls.
function installSosIllustrations2101(){
 const phone='<rect x="61" y="12" width="58" height="96" rx="14" fill="#183653"/><rect x="65" y="16" width="50" height="88" rx="11" fill="#f9fcff"/><rect x="80" y="22" width="20" height="4" rx="2" fill="#a3b3c7"/><rect x="78" y="96" width="24" height="3" rx="1.5" fill="#a3b3c7"/>';
 const quick='<g class="zyro2101-quick-phone">'+phone+'<rect x="70" y="32" width="40" height="53" rx="6" fill="#e1e9fa"/><rect x="74" y="38" width="12" height="10" rx="3" fill="#b3c5e1"/><rect x="94" y="38" width="12" height="10" rx="3" fill="#b3c5e1"/><rect x="74" y="53" width="32" height="24" rx="6" fill="#d6315d"/><text x="90" y="68" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-size="10" font-weight="800">SOS</text></g><circle class="zyro2101-tap" cx="105" cy="72" r="13" fill="#da4975" opacity=".3"/><g class="zyro2101-tap-hand"><path d="M108 100V75c0-6-8-6-8 0v9l-4-3c-4-2-7 2-4 6l12 15q5 7 15 3l8-5V83q-1-5-6-3-2-6-7-2v-3q-1-5-6-3" fill="#fff4f7" stroke="#a92b57" stroke-width="1.8" stroke-linejoin="round"/></g><path d="M39 32v32m-6-6 6 6 6-6" fill="none" stroke="#6375bd" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
 const shake='<g class="zyro2101-shake-phone">'+phone+'<path d="M90 39l17 8v14c0 12-10 20-17 24-7-4-17-12-17-24V47z" fill="#d6315d"/><text x="90" y="63" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-size="11" font-weight="800">SOS</text></g><g fill="none" stroke="#d6315d" stroke-width="3" stroke-linecap="round" class="zyro2101-shake-waves"><path d="M47 42q-10 16 0 32m-10-37q-15 21 0 42M133 42q10 16 0 32m10-37q15 21 0 42"/></g>';
 for(const [id,body,kind] of [['zyroQuickSos2006',quick,'quick'],['zyroShakeSos2001',shake,'shake']]){
  const panel=document.getElementById(id);if(!panel||panel.querySelector(':scope > .zyro-sos-art2101'))continue;
  const n=document.createElement('div');n.className='zyro-sos-art2101';n.dataset.kind=kind;n.setAttribute('aria-hidden','true');
  n.innerHTML='<svg viewBox="0 0 180 120" focusable="false"><ellipse cx="90" cy="63" rx="73" ry="48" fill="#e5d7fa" opacity=".7"/>'+body+'</svg>';
  const header=panel.querySelector(':scope > header');if(header)header.after(n);else panel.prepend(n);
 }
}
