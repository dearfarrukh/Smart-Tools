(()=>{
 const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)],page=document.body.dataset.stPage;
 const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
 const btn=(label,action)=>{const b=el('button','p-btn',label);b.type='button';b.onclick=action;return b};
 const bar=(...items)=>{const row=el('div','p-row');row.append(...items);return row};
 const read=(k,fallback)=>JSON.parse(localStorage.getItem(k)||fallback);
 function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{alert('Storage unavailable. Changes could not be saved.');return false}}
 async function send(text,share){
  if(!text.trim())return;
  try{if(share&&navigator.share)return await navigator.share({text});
  await navigator.clipboard.writeText(text);alert('Copied to clipboard.')}
  catch(e){if(e.name!=='AbortError')alert('Sharing unavailable. Select and copy the text manually.')}
 }
 const icon=(s,key)=>all(s).forEach(n=>n.innerHTML=stIcon(key));
 if(page==='notes'){
  const key='smartToolsNotePinsV1',body=$('#noteBodyEditor');
  const pin=btn('Pin',()=>{
   saveCurrentNoteIfNeeded();if(!currentNoteId)return alert('Write a note first.');
   const ids=new Set(read(key,'[]'));if(ids.has(currentNoteId))ids.delete(currentNoteId);else ids.add(currentNoteId);
   write(key,[...ids]);refreshPin()
  });
  window.refreshPin=()=>pin.textContent=read(key,'[]').includes(currentNoteId)?'Unpin':'Pin';
  $('#editorDateLine').after(bar(pin,btn('Copy',()=>send(body.value)),btn('Share',()=>send(body.value,true))));
  icon('.empty-notes-icon','notes')
 }
 if(page==='qameti'){
  const key='smartToolsQametiParticipantsV1',summary=el('section','p-summary');
  $('.running-section-title').before(summary);
  window.renderPlanSummary=()=>{
   const plans=getRunningQametis();summary.replaceChildren(el('strong','',plans.length+' active '+(plans.length===1?'plan':'plans')));
   plans.forEach(q=>{
    const next=q.payments.find(p=>!p.paidDate);
    const balance=Math.max(Number(q.total||0)-getQametiTotalPaid(q),0);
    summary.append(el('div','',q.name+' · '+q.currency+formatQametiMoney(balance)+' outstanding'+(next?' · Due '+next.dueDate:'')))
   })
  };
  window.renderPlanDetail=q=>{
   const list=$('#qametiContent .qameti-month-list');if(!list)return;
   const people=btn('Participants',()=>{
    const d=workUI.sheet(),names=el('textarea');names.placeholder='One name per line';names.rows=6;
    names.value=(read(key,'{}')[q.id]||[]).join('\n');
    d.append(el('h2','','Participants'),el('p','',q.members+' members · Names saved on this device only. This list does not change payments.'),names,bar(btn('Cancel',()=>d.close()),btn('Save',()=>{
     const value=names.value.split('\n').map(v=>v.trim()).filter(Boolean);
     if(write(key,{...read(key,'{}'),[q.id]:value}))d.close()
    })));d.onclose=()=>d.remove();d.showModal()
   });
   const filters=bar(...['All','Paid','Unpaid'].map((label,i)=>btn(label,e=>{
    for(const b of filters.children)b.setAttribute('aria-pressed',b===e.currentTarget);
    list.querySelectorAll('.qameti-month-row').forEach(row=>row.hidden=!!i&&!row.classList.contains(i===1?'paid':'pending'))
   })));
   const next=q.payments.findIndex(p=>!p.paidDate);
   const actions=bar(people);if(next>=0)actions.append(btn('Due '+q.payments[next].dueDate,()=>openQametiPaymentPopup(next)));
   list.before(actions,filters);filters.firstChild.click()
  };
  renderPlanSummary();renderQametiDetailOnly()
 }
 if(page==='Grocery'){
  const category=el('select');category.setAttribute('aria-label','Category');category.onchange=()=>renderGroceryList();
  let index=0;
  const filters=bar(...['All','Remaining','Purchased'].map((label,i)=>btn(label,()=>{index=i;renderGroceryList()})));
  $('#groceryList').before(filters,category);
  window.shoppingView=items=>{
   const value=category.value,groups=[...new Set(items.map(i=>i.category).filter(Boolean))].sort();
   category.replaceChildren(new Option('All categories',''),...groups.map(v=>new Option(v,v)));
   if(groups.includes(value))category.value=value;
   [...filters.children].forEach((b,i)=>b.setAttribute('aria-pressed',index===i));
   return items.filter(v=>(!index||!!v.bought===(index===2))&&(!category.value||category.value===v.category))
  };renderGroceryList();icon('.topIcon','cart')
  icon(".emptyIcon","cart");icon(".itemInputWrap span","search");
 }
 if(page==='cards-wallet'){
  icon(".empty-state .icon","wallet");
  const list=$('#card-list'),switcher=el('select');switcher.setAttribute('aria-label','Jump to card');
  const update=()=>switcher.replaceChildren(new Option('Jump to card',''),...all('.card-wrapper').map((n,i)=>new Option((i+1)+' · '+(n.querySelector('.card-bank-name,.bank-name')?.textContent||'Card'),i)));
  switcher.onchange=()=>{if(switcher.value)all('.card-wrapper')[+switcher.value]?.scrollIntoView({block:'center'});switcher.value=''};
  new MutationObserver(update).observe(list,{childList:true});update();
  list.before(bar(switcher,btn('Hide details',e=>{e.target.textContent=list.classList.toggle('masked')?'Show details':'Hide details'})))
 }
 if(page==='travel-wallet'){
  $(".back-btn[aria-label=Back]").textContent="‹";$(".back-btn[aria-label=Add]").textContent="+";
  window.addTripShare=t=>$('#detailBody .action-row')?.append(btn('Share route',()=>send([t.from+' → '+t.to,t.date,t.dep,t.flightNum,t.connecting?'Via '+(t.firstStop||t.from2):'',t.flight2,t.date2,t.dep2,t.connecting?t.arr2:t.arr].filter(Boolean).join('\n'),true)));
  icon('.logo-icon','plane')
  icon(".route-plane","plane")
 }
 if(page==='Test'&&$('.bottom-nav'))$('.header')?.after($('.bottom-nav'));
 if(page==='security')all('.security-icon').forEach((n,i)=>n.innerHTML=stIcon(['more','key','lock'][i]));
 if(page==='password-vault'){
  icon('.heroIcon','lock');const input=$('#passwordInput'),toggle=btn('Show password',()=>{if(input.type==='text')maskVault();else{input.type='text';toggle.textContent='Hide password'}});
  window.maskVault=()=>{input.type='password';toggle.textContent='Show password'};
  input.after(toggle);addEventListener('blur',maskVault);addEventListener('pagehide',()=>{if(vaultUnlocked)lockVault()})
 }
 if(page==='qr-barcode'){
  icon('.hero-icon','more');const list=$('.saved-list');
  if(list){const search=el('input');search.type='search';search.placeholder='Search saved codes';list.before(search);
  search.oninput=()=>[...list.children].forEach(n=>n.hidden=!n.textContent.toLowerCase().includes(search.value.toLowerCase()));
  new MutationObserver(search.oninput).observe(list,{childList:true})}
 }
 if(page==='imageconverter'){
  icon(".file-upload-icon","image");$(".file-upload-title").textContent="Drop files or tap to browse";
  const box=$('.file-upload-box'),progress=el('progress');progress.hidden=true;progress.setAttribute('aria-label','File processing');box.after(progress);
  box.ondragover=e=>{e.preventDefault();box.classList.add('dragging')};box.ondragleave=()=>box.classList.remove('dragging');
  box.ondrop=e=>{e.preventDefault();box.ondragleave();if(e.dataTransfer.files.length)handleSmartFileSelection({target:e.dataTransfer})};
  window.fileProgress=(type,msg)=>{progress.hidden=type!=='ready'||!msg.endsWith('...');const m=msg.match(/(\d+) of (\d+)/);if(m){progress.max=+m[2];progress.value=+m[1]}else progress.removeAttribute('value')}
 }
 if(page==='currency')$('.swapCircle').onclick=e=>{
  const [a,b]=all('.currencyBox');a.before(b);e.currentTarget.after(a);b.querySelector('input').focus()
 };
 if(page==='weather'){
  icon("#searchIcon","search");all(".navIcon").forEach((n,i)=>n.innerHTML=stIcon(["cloud","refresh","calendar","notes","more"][i]));
  all(".cardTitle").forEach(n=>n.textContent=n.textContent.replace(/^[^A-Za-z0-9]+/,""));
  const input=$('#searchBox');input.after(btn('Go',()=>input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))));
  const theme=()=>document.documentElement.toggleAttribute('data-dark',localStorage.smartToolsHomeTheme==='dark'||(!localStorage.smartToolsHomeTheme&&matchMedia('(prefers-color-scheme:dark)').matches));
  theme();addEventListener('pageshow',theme);addEventListener('st-theme',theme)
 }
})();
