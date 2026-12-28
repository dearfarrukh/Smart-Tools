(()=>{
const {sets,reconcile,digest,eligible}=stReplica,ls=localStorage;
const account=()=>window.smartToolsCloud?.getCurrentUser(),key=uid=>'st6:'+uid+':',read=(k,f)=>JSON.parse(ls.getItem(k)||JSON.stringify(f));
const prefs=uid=>read(key(uid)+'prefs',{enabled:[],days:0,keep:5});
const save=(uid,c)=>ls.setItem(key(uid)+'prefs',JSON.stringify(c));
const check=uid=>{if(!uid||account()?.uid!==uid||ls.st6Owner!==uid)throw Error('Account mismatch. Use a separate browser profile.')};
const date=t=>t?new Date(t).toLocaleString():'Never';
let drive,busy=false,retry=0,timer,ui;
function linkAccount(uid){
 if(!ls.st6Owner&&confirm('Link local Smart Tools records on this browser to '+account().email+'? Use a dedicated browser profile.'))ls.st6Owner=uid;
 check(uid)
}
function conflict({name,local,remote,time}){
 const d=document.createElement('dialog');
 document.body.append(d);d.className='st-conflict';
 return new Promise(resolve=>{
  const add=(tag,label)=>{const n=document.createElement(tag);n.textContent=label;d.append(n);return n};
  add('h2',sets[name][0]+' · Review');
  for(const [label,v,choice] of [['This device',local,'local'],['Cloud · '+date(time),remote,'cloud']]){
   add('strong',label);add('pre',v===undefined?'Deleted':JSON.stringify(v,null,2));
   add('button',v===undefined?'Confirm deletion everywhere':'Keep '+(choice==='local'?'device version':'cloud version')).onclick=()=>d.close(choice)
  }
  add('button','Cancel').onclick=()=>d.close('cancel');
  d.onclose=()=>{resolve(d.returnValue);d.remove()};d.showModal()
 })
}
async function syncOne(uid,name,manual){
 check(uid);
 const [label,k]=sets[name],meta=key(uid)+name,base=read(meta,null),raw=ls.getItem(k);
 if(raw!==null)stBackup.validate(k,raw);
 if(!base&&!manual)throw Error('First sync requires review.');
 const api=window.smartToolsCloud;
 const {revision,data}=await api.readReplica(uid,name);
 check(uid);
 const plan=await reconcile({name,raw,base,remote:data,review:manual?conflict:null});
 if(plan.result!==null)stBackup.validate(k,plan.result);
 if(!base&&!confirm(label+' · '+plan.next.rows.length+' combined records or settings. Merge this device with '+account().email+'? Review personal information before continuing.'))throw Error('First sync cancelled.');
 const unchanged=()=>{check(uid);if(ls.getItem(k)!==raw||!prefs(uid).enabled.includes(name))throw Error('Local changes pending. Retry sync.')};
 unchanged();
 if(plan.changed)await api.writeReplica(uid,name,revision,plan.next);
 unchanged();
 if(raw!==plan.result&&plan.result!==null){
  if(raw!==null)ls.setItem(meta+':recovery',raw);
  ls.setItem(k,plan.result)
 }
 const fingerprint=await digest(plan.result);
 ls.setItem(meta,JSON.stringify({marks:plan.marks,fingerprint,time:Date.now()}))
}
async function sync(manual=false){
 const uid=account()?.uid;
 if(!uid||busy||ls.st6Owner!==uid)return;
 const c=prefs(uid);if(!c.enabled.length)return;
 busy=true;const errors=[];
 try{
 for(const name of c.enabled){
  try{if(!navigator.onLine)throw Error('Offline');await syncOne(uid,name,manual)}
  catch(e){errors.push(sets[name][0]+' · '+(e.code?'Connection or permission issue':e instanceof SyntaxError?'Invalid local data':e.message.slice(0,95)))}
 }
 check(uid);
 const fresh=prefs(uid);fresh.errors=errors;if(!errors.length)fresh.synced=Date.now();save(uid,fresh);
 if(errors.length&&retry<3&&navigator.onLine){clearTimeout(timer);timer=setTimeout(()=>sync(),30000*2**retry++)}
 if(!errors.length)retry=0;
 if(ui){ui.theme();ui.dashboard()}
 }finally{busy=false}
}
const vaultExcluded=['smartToolsPasswordVaultEncryptedV1','smarttools-card-wallet','pocketToolsConverterAccounts'];
function backupData(uid){
 const data=stBackup.exportData(),keep=new Set(prefs(uid).enabled.map(n=>sets[n][1]));
 for(const k of ['smartToolsCarCareDataV2','smartToolsCarCareDeletedIds','pocketToolsNotes','pocketToolsDeletedNoteIds','pocketToolsQametiData','smartToolsQametiDeletedIds'])keep.add(k);
 for(const k in data.localStorageData){
  if(!keep.has(k)||vaultExcluded.includes(k))delete data.localStorageData[k];
  else if(k===sets.codes[1])data.localStorageData[k]=JSON.stringify(JSON.parse(data.localStorageData[k]).filter(v=>eligible('codes',v)))
 }
 return data
}
async function backup(uid,automatic=false){
 check(uid);if(!drive?.active())throw Error('Connect Drive first.');
 const data=backupData(uid),keys=Object.keys(data.localStorageData);
 if(!keys.length)throw Error('No eligible data to back up.');
 if(!automatic&&!confirm('Save a readable JSON backup to your private Drive? Includes '+keys.join(', ')+'.'))return;
 const hash=await digest(data.localStorageData),c=prefs(uid);
 if(automatic&&c.hash===hash&&c.lastFile){
  const found=(await drive.files('Automatic Backups')).find(f=>f.id===c.lastFile);
  if(found&&found.appProperties.hash===c.lastHash){
   const latest=prefs(uid);latest.checked=Date.now();latest.backupError='';save(uid,latest);return
  }
 }
 const path='Automatic Backups',prefix=automatic?'Auto-':'Manual-';
 const saved=await drive.put(path,new File([JSON.stringify(data)],prefix+data.createdAt.replace(/:/g,'-')+'.json'),'backup');
 check(uid);
 const now=prefs(uid);now.backed=Date.now();now.checked=now.backed;now.lastFile=saved.id;now.lastHash=saved.appProperties.hash;now.hash=hash;now.backupError='';save(uid,now);
 if(automatic){
  const files=(await drive.files(path)).filter(f=>f.name.startsWith('Auto-')&&f.appProperties.link==='backup');
  for(const f of files.slice(now.keep))if(f.id!==saved.id)await drive.trash(f.id)
 }
}
async function background(){
 const uid=account()?.uid;
 if(!uid||uid!==ls.st6Owner||!navigator.onLine||busy)return;
 await sync();
 const c=prefs(uid);
 if(c.errors?.length)return;
 if(c.days&&drive?.active()&&Date.now()-(c.checked||c.backed||0)>=c.days*86400000){
  try{await backup(uid,true)}catch{const p=prefs(uid);p.backupError='Automatic backup pending. Check Drive and retry.';save(uid,p)}
 }
}
function disconnect(){drive?.disconnect();drive=null}
addEventListener('smartToolsCloudUserChanged',()=>{disconnect();background().catch(()=>{})});
addEventListener('online',()=>background().catch(()=>{}));
addEventListener('pageshow',()=>background().catch(()=>{}));
addEventListener('pagehide',disconnect);
setInterval(()=>{if(!document.hidden&&drive?.active()&&prefs(account().uid).days)background().catch(()=>{})},3600000);
function section(title){ui.open(title);ui.action('Cloud & Sync','cloud',center)}
function text(s){ui.panel.append(ui.node('small','',s))}
function field(options,value){
 const select=ui.node('select','cloud-select');
 for(const [id,label] of options)select.add(new Option(label,id));
 select.value=value;ui.panel.append(select);return select
}
function run(label,icon,fn){
 const b=ui.action(label,icon,async()=>{
 b.disabled=true;
 try{await fn()}catch(e){alert(e.code||e instanceof SyntaxError?'Operation unavailable. Check your account and connection.':e.message);throwHandled()}
 finally{b.disabled=false}
 });function throwHandled(){if(!drive?.active())drive=null}
}
function manage(){
 const uid=account().uid;section('Sync settings');
 text('Enable only data you trust in your Google account. Travel can include ticket details. Saved Office records can contain customer data. Website QR links only. No vault or cards.');
 const c=prefs(uid),boxes=[];
 for(const [name,[label]] of Object.entries(sets)){
 const line=ui.node('label','row',label),box=ui.node('input');box.type='checkbox';box.checked=c.enabled.includes(name);line.prepend(box);ui.panel.append(line);boxes.push([name,box])
 }
 run('Save and review sync','cloud',async()=>{
  if(!stRelease.firestore)throw Error('New live sync is locked until rules review.');
  linkAccount(uid);
  const enabled=boxes.filter(x=>x[1].checked).map(x=>x[0]);
  if(!confirm('Apply these settings for '+account().email+'? Enabled collections will also be included in Drive backups.'))return;
  save(uid,{...prefs(uid),enabled});await sync(true);center()
 })
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function openDrive(id,folder=false){if(stRelease.demo)return alert('Simulated file. Download to review it here.');window.open('https://drive.google.com/'+(folder?'drive/folders/':'file/d/')+encodeURIComponent(id)+(folder?'':'/view'),'_blank','noopener,noreferrer')}
function pick(fn){
 const input=ui.node('input');input.type='file';
 input.onchange=async()=>{if(input.files.length)try{await fn(input.files[0])}catch{alert('Upload interrupted. Refresh the folder and retry.')}};input.click()
}
function records(path){
 const json=(k,f)=>read(k,f);
 if(path==='Car Care')return json('smartToolsCarCareDataV2',{}).cars?.flatMap(c=>[ [c.id,c.name],...(c.services||[]).map(s=>[c.id+'/'+s.id,c.name+' · '+(s.type||s.date||s.id)]) ])||[];
 if(path==='Notes'){const n=json('pocketToolsNotes',[]);return (n.notes||n).map(v=>[v.id,(v.title||v.body||'Note').slice(0,42)])}
 if(path==='Office/Insurance')return json(sets.policies[1],{}).rows?.map((r,i)=>[r.__id,'Policy '+(r['Policy #']||i+1)])||[];
 if(path==='Office/Invoices')return [json(sets.invoice[1],null),...json(sets.invoices[1],[])].filter(v=>v?.invoiceNumber).map(v=>[v.invoiceNumber,v.invoiceNumber]);
 const k=path==='Qameti'?'pocketToolsQametiData':path==='Travel Wallet'?sets.trips[1]:null;
 return k?json(k,[]).map(v=>[v.id,v.name||v.id]):[]
}
async function catalog(path){
 const uid=account().uid;check(uid);const copies=path==='Automatic Backups';
 section(copies?'Restore backup':path.split('/').pop());text('Loading Drive…');
 const files=await drive.files(path);check(uid);section(copies?'Restore backup':path.split('/').pop());
 const choices=await Promise.all(records(path).filter(r=>r[0]!=null).map(async ([id,label])=>[await digest([path,String(id)]),label]));
 if(!copies){
 text('Choose a record or folder. Upload only files you intend to store in Drive. Up to 5 MiB.');
 const sel=field([['','Folder only'],...choices],'');
 run('Upload a document','up',()=>pick(async file=>{
   check(uid);if(!confirm('Upload '+file.name+' to Smart Tools/'+path+'?'))return;
   await drive.put(path,file,sel.value);await catalog(path)
 }))
 }
 if(!files.length)text('No files saved by Smart Tools here.');
 const links=read(key(uid)+'links',{});
 links[path]=files.map(f=>({id:f.id,record:f.appProperties.link,name:f.name,modified:f.modifiedTime}));
 ls.setItem(key(uid)+'links',JSON.stringify(links));
 for(const f of files){
 const link=f.appProperties.link;
 ui.panel.append(ui.node('h3','',f.name));text(date(f.createdTime)+' · '+Math.ceil(+f.size/1024)+' KB '+(choices.find(row=>row[0]===link)?.[1]||''));
 if(copies)run('Review restore','refresh',async()=>{
  const data=JSON.parse(await (await drive.get(f.id)).text());check(uid);
  const qr=sets.codes[1];
  if(data?.localStorageData?.[qr]){
   const web=JSON.parse(data.localStorageData[qr]);
   if(!web.every(x=>eligible('codes',x)))throw Error('Unexpected QR data.');
   const local=read(qr,[]).filter(x=>!eligible('codes',x));
   if(web.some(x=>local.some(y=>String(x.id)===String(y.id))))throw Error('QR identifiers conflict.');
   data.localStorageData[qr]=JSON.stringify([...web,...local])
  }
  const plan=stBackup.prepare(data),when=Date.parse(data.createdAt);
  const safe=new Set([...Object.values(sets).map(v=>v[1]),'smartToolsCarCareDataV2','smartToolsCarCareDeletedIds','pocketToolsNotes','pocketToolsDeletedNoteIds','pocketToolsQametiData','smartToolsQametiDeletedIds']);
  if(Object.keys(data.localStorageData).some(k=>!safe.has(k))||!Number.isFinite(when)||plan.skipped||Object.keys(data.localStorageData).some(k=>vaultExcluded.includes(k)))throw Error('Unexpected backup contents.');
  if(!confirm('Backup from '+date(when)+' · '+Object.keys(data.localStorageData).join(', ')+'\nReplace listed local entries, without merging. Continue to review?'))return;
  ui.preview(data)
 });
 run('Open in Google Drive','next',()=>openDrive(f.id));
 run('Download','down',async()=>download(await drive.get(f.id),f.name));
 if(!copies)run('Replace file','up',()=>pick(async file=>{
  check(uid);if(confirm('Replace '+f.name+' with '+file.name+'?')){await drive.put(path,file,link,f.id);await catalog(path)}
 }));
 run('Move to trash','refresh',async()=>{check(uid);if(confirm('Move '+f.name+' to Drive trash?')){await drive.trash(f.id);await catalog(path)}})
 }
}
function schedule(){
 const uid=account().uid,c=prefs(uid);section('Backup settings');
 text('While Home is open and Drive is connected, save changed records as readable JSON. Includes Car Care, Notes, Qameti and enabled collections. Old automatic copies beyond your limit move to trash. Manual copies stay.');
 const days=field([[0,'Off'],[1,'Daily'],[7,'Weekly'],[30,'Every 30 days']],c.days);
 const keep=field([3,5,10,20].map(n=>[n,'Keep '+n+' automatic copies']),c.keep);
 run('Save backup settings','calendar',()=>{linkAccount(uid);if(+days.value&&!confirm('Enable automatic uploads and retention for '+account().email+'?'))return;save(uid,{...prefs(uid),days:+days.value,keep:+keep.value});center()})
}
function center(){
 ui.open('Cloud & Sync');const api=window.smartToolsCloud,user=account(),uid=user?.uid,c=uid?prefs(uid):{};
 const live=drive?.active();
 const box=ui.node('section','cloud-summary');
 box.append(ui.node('strong','',stRelease.demo?'Private simulation':user?.email||'Your Google account'),ui.node('span','',!navigator.onLine?'Offline · Changes stay here':user?'Firebase · Signed in':'Firebase · '+(api?'Signed out':'Unavailable')),ui.node('span','','Drive · '+(live?'Connected':'Disconnected')));
 ui.panel.append(box);
 if(stRelease.demo)text('Demo only. No Google connection. Mock files disappear on reload. Use disposable data.');
 if(!user){if(api)run(stRelease.demo?'Start demo session':'Sign in with Google','cloud',async()=>{await api.signIn();center()});run('Back to Settings','settings',ui.settings);return}
 if(ls.st6Owner&&ls.st6Owner!==uid)text('Different linked account. Use a separate browser profile.');
 text('Existing app sync · Car Care, Notes and Qameti. Open each app to sync.');
 if(!stRelease.demo)for(const n of ['carCare','notes','qameti']){const t=ls.getItem('st6Last:'+uid+'/'+n);if(t)text(n+' · Last save '+date(+t))}
 text('Additional sync · '+(c.enabled.map(n=>sets[n][0]).join(', ')||'Off'));
 const pending=ui.node('small','','Checking local changes…');ui.panel.append(pending);
 Promise.all(c.enabled.map(async n=>read(key(uid)+n,{ }).fingerprint!==await digest(ls.getItem(sets[n][1])))).then(v=>pending.textContent=v.filter(Boolean).length+' pending collections · Last sync '+date(c.synced));
 for(const error of c.errors||[])text(error);
 run('Sync Now','refresh',async()=>{if(!c.enabled.length)return manage();check(uid);await sync(true);center()});
 run('Manage synchronization','settings',manage);
 ui.panel.append(ui.node('h3','','Google Drive'));
 text('Last backup · '+date(c.backed)+' · '+(c.days?'Every '+c.days+' day(s)':'Automatic backups off'));
 if(c.backupError)text(c.backupError);
 if(!live)run('Connect Google Drive','cloud',async()=>{
  if(!stRelease.drive)throw Error('Drive authorization requires setup approval.');
  linkAccount(uid);if(!confirm('Authorize Smart Tools files and create or reuse the Smart Tools folders?'))return;
  drive=stDrive.create(uid,await api.authorizeDrive(uid),stRelease.demo?api.transport:fetch);
  try{await drive.ready()}catch(e){disconnect();throw e}center();await background()
 });
 else{
 run('Backup Now','up',async()=>{await backup(uid);center()});
 run('Restore Backup','down',()=>catalog('Automatic Backups'));
 run('Documents','file',()=>{section('Documents');for(const p of stDrive.paths.slice(1))run(p,'file',()=>catalog(p))});
 run('Open Smart Tools Drive Folder','next',async()=>openDrive(await drive.ready(),true));
 run('Disconnect Google Drive','cloud',()=>{disconnect();center()})
 }
 run('Backup settings','calendar',schedule);
 run('Sign out','lock',async()=>{disconnect();await api.signOut();center()});
 run('Back to Settings','settings',ui.settings)
}
window.stCenter=controls=>{ui=controls;center()};
})();
