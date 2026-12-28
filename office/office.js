(()=>{
 const tools=[
 ['csvconverter','CSV Converter','file','Prepare bank uploads','checks pdf excel voided'],
 ['numbermatch','Number Match','math','Find an exact total','compare amount reconciliation'],
 ['insurance-tracker','Insurance Tracker','shield','Policies, coverage and renewals','excel expiration'],
 ['contract-generator','Contract Generator','notes','WFC and NFC contracts','print pdf'],
 ['invoice','Invoice Maker','office','Create, save and print invoices','discount tax billing']
 ];
 const $=s=>document.querySelector(s),star='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"><path d="M12 3L15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z"/></svg>';
 const favorites='smartToolsOfficeFavoritesV1',usage='smartToolsOfficeUsageV1';
 const read=(k,f)=>JSON.parse(localStorage.getItem(k)||JSON.stringify(f));
 const make=(tag,cls,label='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=label;return e};
 $('.mode').innerHTML=stIcon('moon');$('.mode').onclick=workUI.theme;
 $('.find').insertAdjacentHTML('afterbegin',stIcon('search'));
 function render(){
 const fav=read(favorites,[]),counts=read(usage,{}),q=$('input').value.toLowerCase().trim();
 const main=$('#primary'),list=$('#catalog');main.replaceChildren();list.replaceChildren();main.hidden=!!q;
 function card(tool,primary=false){
 const [id,name,key,desc]=tool,box=make('article',primary?'feature':'tool'),a=make('a',''),b=make('button','star');
 a.href='../'+id+'/'+(location.protocol==='file:'?'index.html':'');a.onclick=()=>{const next=read(usage,{});next[id]=(next[id]||0)+1;localStorage.setItem(usage,JSON.stringify(next))};
 const icon=make('span','tile '+key);icon.innerHTML=stIcon(key);
 const label=make('div','');label.append(make('strong','',name),make('small','',desc));a.append(icon,label);
 b.innerHTML=star;b.ariaLabel=(fav.includes(id)?'Unpin ':'Pin ')+name;b.setAttribute('aria-pressed',String(fav.includes(id)));b.onclick=()=>{localStorage.setItem(favorites,JSON.stringify(fav.includes(id)?fav.filter(k=>k!==id):[...fav,id]));render()};
 if(primary)a.insertAdjacentHTML('beforeend',stIcon('next'));
 box.append(a,b);return box
 }
 function group(name,items){if(!items.length)return;list.append(make('h2','',name));const g=make('div','tool-list');for(const t of items)g.append(card(t));list.append(g)}
 if(q){const found=tools.filter(t=>t.join(' ').toLowerCase().includes(q));group('Search results',found);if(!found.length)list.append(make('p','','No matching tool. Try “bank” or “invoice”.'));return}
 const pinned=fav.map(k=>tools.find(t=>t[0]===k)).filter(Boolean);
 const frequent=tools.filter(t=>!fav.includes(t[0])&&counts[t[0]]>=2).sort((a,b)=>counts[b[0]]-counts[a[0]]).slice(0,2);
 main.append(card(tools[0],true),card(tools[1],true));
 group('Favorites',pinned);group('Frequently used',frequent);
 group('Policies & documents',tools.slice(2).filter(t=>!pinned.includes(t)&&!frequent.includes(t)));
 if(!fav.length)list.append(make('p','footnote','Tap a star to pin a favorite.'))
 }
 $('input').oninput=render;addEventListener('pageshow',render);render();
})();
