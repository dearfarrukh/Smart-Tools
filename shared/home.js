(()=>{
const $=s=>document.querySelector(s), icon=window.stIcon, ls=localStorage;
const suffix=location.protocol==='file:'?'index.html':'';
if(suffix)document.querySelectorAll('.features a').forEach(a=>a.href+=suffix);
const apps=[
['notes','Notes','notes','#eb9b13','Personal'],
['Grocery','Grocery','cart','#139b72','Personal','shopping list'],
['qameti','Qameti','people','#8d51ce','Personal','payments'],
['carcare','My Garage','car','#7451de','Vehicles','cars service mileage reminders'],
['office','Office','office','#3579df','Office'],
['csvconverter','CSV Converter','file','#139563','Office','bank checks excel pdf'],
['numbermatch','Number Match','math','#4865ca','Office'],
['invoice','Invoice','file','#297bc6','Office'],
['contract-generator','Contracts','notes','#ae6853','Office'],
['insurance-tracker','Insurance','shield','#1f98a7','Office','policies'],
['cards-wallet','Cards','wallet','#4b63cd','Finance','wallet'],
['currency','Currency','money','#179d75','Finance','usd pkr'],
['travel-wallet','Travel','plane','#337de3','Travel','wallet flights hotel'],
['weather','Weather','cloud','#248fce','Travel','forecast'],
['imageconverter','Image & PDF','image','#df5185','Utilities','compress convert zip'],
['security','Security','shield','#595774','Utilities'],
['qr-barcode','QR Codes','more','#585b83','Utilities','barcode'],
['password','Password Generator','key','#7266af','Utilities'],
['password-vault','Password Vault','lock','#6d54c7','Utilities']
];
const defaults=['notes','Grocery','cards-wallet','travel-wallet','qameti','currency','weather','imageconverter'];
const favKey='smartToolsFavoritesV1',usageKey='smartToolsUsageV1';
function read(k,f){try{return JSON.parse(ls.getItem(k))??f}catch{return f}}
function node(tag,cls='',label=''){const e=document.createElement(tag);e.className=cls;e.textContent=label;return e}
function svg(k){const span=node('span');span.innerHTML=icon(k);return span.firstChild}
const find=k=>apps.find(a=>a[0]===k);
const favorites=()=>{const a=read(favKey,defaults);return Array.isArray(a)?a.filter(find):defaults};
function link(a,grid=false){
 const [id,name,key,tint]=a,e=node('a',grid?'':'row'),badge=node('span','badge');
 e.href=id+'/'+suffix;badge.style.setProperty('--tint',tint);badge.append(svg(key));e.append(badge,name);
 if(!grid)e.append(svg('next'));return e
}
function heading(t){const h=node('div','heading');h.append(node('h2','',t));return h}
const search=$('input[type=search]'),panel=$('#panel'),sheet=$('#sheet');
function open(title){panel.replaceChildren();$('#sheet h2').textContent=title;if(!sheet.open)sheet.showModal();sheet.scrollTop=0}
function action(label,key,fn){
 const b=node('button','row',label);b.prepend(svg(key));b.onclick=async()=>{try{await fn()}catch(e){alert(e.message)}};panel.append(b);return b
}
$('#close').onclick=()=>sheet.close();
$('#edit').onclick=()=>{
 open('Quick access');let list=favorites();panel.append(node('p','','Choose up to eight tools in the order you want them.'));
 for(const a of apps){
 const l=node('label','row',a[1]),c=node('input');c.type='checkbox';c.checked=list.includes(a[0]);
 c.onchange=()=>{if(c.checked&&list.length>=8){c.checked=false;alert('Uncheck a tool first.');return}
 const next=c.checked?[...list,a[0]]:list.filter(k=>k!==a[0]);
 try{ls.setItem(favKey,JSON.stringify(next));list=next;dashboard()}catch{c.checked=!c.checked;alert('Unable to save favorites.')}}
 l.append(c);panel.append(l)}
};
function dashboard(){
 const now=new Date();$('time').textContent=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
 const data=read('smartToolsCarCareDataV2',null),removed=read('smartToolsCarCareDeletedIds',{});
 const alive=(kind,id)=>!Array.isArray(removed[kind])||!removed[kind].map(String).includes(String(id));
 const cars=Array.isArray(data?.cars)?data.cars.filter(c=>c&&alive('cars',c.id)):[];
 $('#cars').textContent=cars.length?cars.length+(cars.length===1?' vehicle':' vehicles'):ls.smartToolsCarCareDataV2||ls.pocketToolsCarData?'View records':'View garage';
 const due=[],today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),limit=new Date(today);limit.setDate(limit.getDate()+30);
 for(const c of cars){
 const reminders=Array.isArray(c.reminders)?c.reminders:[];
 for(const r of [...reminders,{type:'Registration',dueDate:c.registrationExpiry},{type:'Inspection',dueDate:c.inspectionExpiry}]){
 if(!r||!alive('reminders',r.id)||r.completed||r.done)continue;
 const date=new Date(r.dueDate+'T00:00:00'),m=Number(r.dueMileage),current=Number(c.currentMileage);
 const soon=date<=limit,near=m>0&&c.currentMileage!==''&&current>=m-500;
 if(!soon&&!near)continue;
 const when=soon?(date<today?'Overdue · ':'')+date.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):m.toLocaleString()+' mi';
 due.push([soon?date.getTime():limit.getTime(),r.type||'Reminder',(c.name||c.makeModel||'My Garage')+' · '+when])
 }}
 const area=$('#due');area.replaceChildren();if(due.length)area.append(heading('Reminders'));
 for(const [,title,detail] of due.sort((a,b)=>a[0]-b[0]).slice(0,3)){
 const e=node('a','row'),d=node('div','',title);e.href='carcare/'+suffix;d.append(node('small','',detail));e.append(svg('car'),d,svg('next'));area.append(e)}
 const fav=favorites();$('#quick').replaceChildren(...fav.map(k=>link(find(k),true)));
 if(!fav.length)$('#quick').append(node('span','','Use Edit to choose tools.'));
 const most=Object.entries(read(usageKey,{})).filter(([k,v])=>find(k)&&!fav.includes(k)&&v>=2&&!['carcare','office'].includes(k)).sort((a,b)=>b[1]-a[1]).slice(0,3);
 $('#frequent').replaceChildren(...(most.length?[heading('Frequently used'),...most.map(([k])=>link(find(k)))]:[]))
}
function route(){
 const q=search.value.trim().toLowerCase(),more=location.hash==='#more',out=$('#results');
 $('h1').textContent=more?'More':'Smart Tools';$('#home').hidden=more||!!q;out.hidden=!$('#home').hidden;out.replaceChildren();
 if(out.hidden)return;
 const matches=apps.filter(a=>a.join(' ').toLowerCase().includes(q));
 if(!matches.length)out.append(node('p','','No tools found. Try another name.'));
 for(const g of new Set(matches.map(a=>a[4])))out.append(heading(g),...matches.filter(a=>a[4]===g).map(a=>link(a)))
}
function theme(){
 const dark=ls.smartToolsHomeTheme==='dark'||(!ls.smartToolsHomeTheme&&matchMedia('(prefers-color-scheme: dark)').matches);
 document.documentElement.toggleAttribute('data-dark',dark);dispatchEvent(new Event('st-theme'));return dark
}
function settings(){
 open('Settings');const dark=theme();
 action(dark?'Switch to light mode':'Switch to dark mode','moon',()=>{ls.smartToolsHomeTheme=dark?'color':'dark';settings()});
 const cloud=window.smartToolsCloud,user=cloud?.getCurrentUser();
 action('Cloud & Sync','cloud',()=>window.stCenter({open,action,panel,node,settings,preview,theme,dashboard}));
 panel.append(heading('Cloud sync'),node('small','',user?.email|| (cloud?'Signed out':'Cloud unavailable')));
 if(cloud)action(user?'Sign out':window.stRelease?.demo?'Start demo session':'Sign in with Google','cloud',async()=>{await (user?cloud.signOut():cloud.signIn());settings()});
 panel.append(heading('Local data'),node('small','','Backups may contain private information. Store them securely. The password vault stays encrypted.'));
 const b=window.stBackup;
 action('Export backup','down',()=>b.download(b.exportData()));
 action('Preview a backup','up',()=>$('#file').click());
 if(ls.getItem(b.snapshot))action('Review recovery snapshot','refresh',()=>preview(JSON.parse(ls.getItem(b.snapshot)),true));
 action('Refresh Smart Tools','refresh',()=>{const u=new URL(location.href);u.searchParams.set('refresh',Date.now());location.replace(u)})
}
function preview(data,recovery=false){
 const plan=window.stBackup.prepare(data,recovery);
 open('Restore preview');panel.append(node('p','',plan.changes.length+' changes · '+plan.overwrite+' existing entries affected · '+plan.skipped+' unrecognized entries ignored.'));
 panel.append(node('small','','Only continue with a trusted backup. Close other Smart Tools tabs. This replaces listed local entries and may affect later cloud sync.'));
 for(const [key,,v] of plan.changes)panel.append(node('small','',(v===null?'Remove · ':'')+key));
 if(plan.changes.length)action('Confirm restore','refresh',()=>{
 if(!confirm('Save a recovery snapshot and apply these local changes? The previous snapshot will be replaced.'))return;
 window.stBackup.apply(plan);sheet.close();theme();dashboard();route();alert('Local restore complete. A recovery snapshot is available in Settings.')})
}
$('#file').onchange=async e=>{try{const f=e.target.files[0];if(f)preview(JSON.parse(await f.text()))}catch(err){alert('Restore stopped. '+err.message)}finally{e.target.value=''}};
$('#settings').append(svg('settings'));$('#settings').onclick=settings;
$('.search').prepend(svg('search'));$('#all').prepend(svg('more'));$('#all').append(svg('next'));
document.querySelectorAll('.features a').forEach(a=>a.append(svg('next')));
search.oninput=route;
addEventListener('hashchange',()=>{search.value='';route();scrollTo(0,0)});
document.addEventListener('click',e=>{
 const a=e.target.closest('a');if(!a)return;
 if(a.closest('#st-tabs')&&a.hash===location.hash){search.value='';route();scrollTo(0,0)}
 const k=new URL(a.href).pathname.split('/').filter(x=>x&&x!=='index.html').pop();
 if(find(k)){try{const u=read(usageKey,{});u[k]=(Number(u[k])||0)+1;ls.setItem(usageKey,JSON.stringify(u))}catch{}}
});
for(const event of ['storage','pageshow'])addEventListener(event,()=>{theme();dashboard();route()});
addEventListener('smartToolsCloudUserChanged',()=>{if(sheet.open&&$('#sheet h2').textContent==='Settings')settings()});
theme();dashboard();route();
})();
