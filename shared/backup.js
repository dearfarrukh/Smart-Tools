(()=>{
const store=localStorage,snapshot='smartToolsRecoverySnapshotV1';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const records=x=>Array.isArray(x)&&x.every(object);
const ids=x=>Array.isArray(x)&&x.every(i=>['string','number'].includes(typeof i));
const cars=x=>object(x)&&records(x.cars)&&x.cars.every(c=>c.id!=null&&['services','reminders'].every(k=>c[k]==null||records(c[k]))&&(!c.mileageTracker||object(c.mileageTracker)));
const before=check=>v=>v===''||check(JSON.parse(v));
const json=check=>v=>check(JSON.parse(v));
const rules=new Map();
add("smartToolsInsuranceRegisterV1",json(x=>object(x)&&records(x.rows)&&ids(x.headers)));
add("smartToolsNotePinsV1",json(ids));
add("smartToolsQametiParticipantsV1",json(x=>object(x)&&Object.values(x).every(ids)));
add("smartToolsOfficeFavoritesV1",json(ids));
add("smartToolsOfficeUsageV1",json(x=>object(x)&&Object.values(x).every(Number.isSafeInteger)));
add("smartToolsInvoiceArchiveV1",json(x=>records(x)&&x.every(i=>records(i.items))));
add("smartToolsGaragePhotosV1",json(x=>object(x)&&Object.values(x).every(v=>typeof v==="string"&&v.startsWith("data:image/jpeg;base64,"))));
function add(keys,fn){for(const k of keys.split(' '))rules.set(k,fn)}
add('smartToolsCarCareDataV2 smartToolsCarCareBackup',json(cars));
add('smartToolsCarCareBeforeCloudLoad',before(cars));
add('pocketToolsCarData',json(x=>object(x)&&['mazdaCx50','toyotaCamry'].some(k=>records(x[k]))&&Object.values(x).every(records)));
add('smartToolsCarCareDeletedIds',json(x=>object(x)&&Object.values(x).every(ids)));
add('pocketToolsDeletedNoteIds smartToolsQametiDeletedIds smartToolsFavoritesV1',json(ids));
add('pocketToolsQametiData smartToolsQametiBackup smartToolsSimpleGroceryListV1 smarttools-card-wallet smartToolsTravelWalletTrips_v2 smartToolsTravelWalletTravelers_v2 smartToolsSavedQrCodes savedWeatherCitiesV2',json(records));
add('smartToolsNotesBeforeDeletedSync smartToolsNotesBeforeCloudAutoLoad smartToolsNotesBeforeCloudLoad',before(x=>records(x)||object(x)&&records(x.notes)));
add('smartToolsQametiBeforeCloudLoad',before(records));
add('pocketToolsNotes smartToolsNotesBackup smartToolsNotes smartToolsNotesData smartToolsNotesDataV1 smartToolsNotesDataV2',json(x=>records(x)||object(x)&&records(x.notes)));
add('smartToolsUsageV1',json(x=>object(x)&&Object.values(x).every(Number.isSafeInteger)));
add('pocketToolsConverterAccounts',json(x=>object(x)&&Object.values(x).every(i=>typeof i==='string')));
add('smartToolsInvoiceMakerData',json(x=>object(x)&&records(x.items)));
add('weatherLastPlace',json(x=>object(x)&&('latitude' in x||'lat' in x)));
add('weatherUnit',v=>['celsius','fahrenheit'].includes(v));
add('smartToolsHomeTheme',v=>['color','dark'].includes(v));
add('smartToolsUsdToPkrRate',v=>Number.isFinite(+v)&&+v>0);
add('smartToolsLastRefresh smartToolsForceReloadVersion smartToolsUsdToPkrRateTime',v=>v.length>0&&v.length<128);
add('smartToolsPasswordVaultEncryptedV1',json(x=>object(x)&&x.version===1&&Object.keys(x).length===4&&['salt','iv','data'].every(k=>typeof x[k]==='string'&&btoa(atob(x[k]))===x[k])&&atob(x.salt).length===16&&atob(x.iv).length===12&&atob(x.data).length>=16));
function envelope(data){return {appName:'Smart Tools',backupVersion:2,createdAt:new Date().toISOString(),localStorageData:data}}
function validate(k,v){
 try{if(typeof v==='string'&&rules.get(k)(v))return}catch{}
 throw Error('Invalid entry: '+k+'. No restore performed.')
}
function exportData(){
 const data={};
 for(const k of rules.keys()){
 const v=store.getItem(k);if(v===null)continue;
 validate(k,v);data[k]=v
 }
 return envelope(data)
}
function download(data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
 const a=document.createElement('a');a.download='smart-tools-backup.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function prepare(data,recovery=false){
 if(!object(data)||data.appName!=='Smart Tools'||![1,2].includes(data.backupVersion)||!object(data.localStorageData))throw Error('Expected a Smart Tools backup.');
 const changes=[];let skipped=0,overwrite=0;
 for(const [k,v] of Object.entries(data.localStorageData)){
 if(!rules.has(k)){skipped++;continue}
 if(!(recovery&&v===null))validate(k,v);
 const old=store.getItem(k);
 if(old===v)continue;
 if(old!==null)overwrite++;
 changes.push([k,old,v])
 }
 return {changes,skipped,overwrite,recovery}
}
function apply({changes,recovery}){
 if(!changes.length)return;
 const original={};
 for(const [k,old,v] of changes){
 if(!rules.has(k)||store.getItem(k)!==old)throw Error('Records changed. Preview again.');
 if(!(recovery&&v===null))validate(k,v);
 if(old!==null)validate(k,old);
 original[k]=old
 }
 const raw=JSON.stringify(envelope(original));
 store.setItem(snapshot,raw);
 if(store.getItem(snapshot)!==raw)throw Error('Could not verify recovery snapshot.');
 const write=(k,v)=>v===null?store.removeItem(k):store.setItem(k,v);
 const done=[];
 try{
 for(const entry of changes.slice().sort((a,b)=>delta(a)-delta(b))){
 const [k,old,v]=entry;if(store.getItem(k)!==old)throw Error('Data changed.');
 write(k,v);done.push(entry)
 }
 }catch(e){
 for(const [k,old] of done.reverse())write(k,old);
 throw Error('Restore cancelled. Original entries restored. '+e.message)
 }
 function delta([k,old,v]){return (v===null?0:k.length+v.length)-(old===null?0:k.length+old.length)}
}
window.stBackup={snapshot,exportData,download,prepare,apply,validate};
})();
