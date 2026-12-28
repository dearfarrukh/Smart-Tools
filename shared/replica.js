// Only explicitly selected datasets participate. Legacy cloud documents use their original adapters.
(()=>{
const sets={
 grocery:['Grocery list','smartToolsSimpleGroceryListV1'],
 trips:['Travel Wallet','smartToolsTravelWalletTrips_v2'],
 travelers:['Saved travelers','smartToolsTravelWalletTravelers_v2'],
 policies:['Saved insurance register','smartToolsInsuranceRegisterV1',true],
 invoices:['Invoice history','smartToolsInvoiceArchiveV1'],
 invoice:['Current saved invoice','smartToolsInvoiceMakerData',true],
 codes:['Website QR codes only','smartToolsSavedQrCodes'],
 cities:['Saved weather cities','savedWeatherCitiesV2'],
 theme:['Appearance','smartToolsHomeTheme',true],
 units:['Weather units','weatherUnit',true],
 favorites:['Quick access','smartToolsFavoritesV1',true],
 officePins:['Office favorites','smartToolsOfficeFavoritesV1',true],
 pins:['Pinned notes','smartToolsNotePinsV1',true],
 members:['Qameti participant lists','smartToolsQametiParticipantsV1',true]
};
const fail=m=>{throw Error(m)};
const stable=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(v)))),n=>n.toString(16).padStart(2,'0')).join('');
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
function eligible(name,v){
 if(name!=='codes')return true;
 try{const u=new URL(v.value);return v.type==='website'&&u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash}catch{return false}
}
async function identify(name,v){
 if(sets[name][2])return 'single';
 if(!plain(v))fail('Invalid record');
 if(name==='cities'){
  if(![v.latitude,v.longitude].every(Number.isFinite))fail('Invalid city');
  return digest([v.latitude,v.longitude])
 }
 if(name==='invoices')return digest(v);
 if(!['string','number'].includes(typeof v.id)||!String(v.id))fail('Missing record ID');
 return digest(String(v.id))
}
const encode=(name,v)=>['theme','units'].includes(name)?v:JSON.stringify(v);
function decode(name,raw){
 if(raw===null)return [];
 const v=['theme','units'].includes(name)?raw:JSON.parse(raw);
 if(sets[name][2])return [v];
 if(!Array.isArray(v))fail('Invalid collection');return v
}
async function reconcile({name,raw,base,remote,review}){
 if(!Object.hasOwn(sets,name))fail('Unsupported data');
 if(remote!==null&&(!plain(remote)||remote.schema!==1||!Array.isArray(remote.rows)))fail('Unsupported cloud format');
 const local=new Map(),cloud=new Map(),privateRows=[];
 for(const value of decode(name,raw)){
  if(!eligible(name,value)){privateRows.push(value);continue}
  const id=await identify(name,value);
  if(local.has(id))fail('Duplicate IDs. Review local data first.');
  local.set(id,{id,value,hash:await digest(value)})
 }
 for(const row of remote?.rows||[]){
  if(!plain(row)||!(/^(single|[a-f0-9]{64})$/).test(row.id)||cloud.has(row.id)||!Number.isFinite(row.time))fail('Invalid cloud history');
  if(row.deleted!==true){
   if(!eligible(name,row.value)||await identify(name,row.value)!==row.id||await digest(row.value)!==row.hash)fail('Cloud record mismatch')
  }else if(row.hash!=='deleted')fail('Invalid deletion');
  cloud.set(row.id,row)
 }
 const rows=[],marks={},values=[],now=Date.now();
 const old=base?.marks||{};
 if(base&&(!remote&&Object.keys(old).length||Object.keys(old).some(k=>!cloud.has(k))))fail('Cloud history missing. No changes applied.');
 if(base&&raw===null&&Object.values(old).some(x=>x!=='deleted'))fail('Local storage missing. Review before reconnecting.');
 for(const id of new Set([...local.keys(),...cloud.keys(),...Object.keys(old)])){
  const l=local.get(id),c=cloud.get(id),prev=old[id];
  let selected=c;
  const mine=l?.hash||'deleted',theirs=c?.hash||'deleted';
  if(mine!==theirs){
   let takeLocal;
   if(!c)takeLocal=true;
   else if(!l&&!prev)takeLocal=false;
   else if(mine===prev)takeLocal=false;
   else if(theirs===prev&&l)takeLocal=true;
   else {
    const choice=review&&await review({name,local:l?.value,remote:c?.value,time:c.time});
    if(!['local','cloud'].includes(choice))fail('Review required in Sync Now');
    takeLocal=choice==='local'
   }
   if(takeLocal)selected=l?{...l,time:now}:{id,hash:'deleted',deleted:true,time:now}
  }
  if(!selected)continue;
  rows.push(selected);marks[id]=selected.hash;
  if(!selected.deleted)values.push(selected.value)
 }
 if(sets[name][2]&&!values.length&&raw!==null)fail('Empty cloud setting blocked');
 const result=values.length||privateRows.length||raw!==null?encode(name,sets[name][2]?values[0]:[...values,...privateRows]):null;
 const next={schema:1,rows};
 if(new Blob([JSON.stringify(next)]).size>750000)fail('Collection too large. No partial upload.');
 const changed=rows.length>0&&(!remote||rows.some(r=>cloud.get(r.id)?.hash!==r.hash)||cloud.size!==rows.length);
 return {next,changed,result,marks}
}
window.stReplica={sets,reconcile,digest,eligible};
})();
