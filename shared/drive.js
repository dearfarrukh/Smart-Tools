(()=>{
const folderType='application/vnd.google-apps.folder';
const paths=['Automatic Backups','Car Care','Office','Office/Insurance','Office/Invoices','Office/Contracts','Notes','Qameti','Travel Wallet','Other App Data'];
const fields='id,name,createdTime,modifiedTime,appProperties,parents,mimeType,size';
const bad=message=>{throw Error(message)};
const valid=id=>/^[a-zA-Z0-9_-]+$/.test(id)&&id||bad('Invalid Drive reference');
async function fingerprint(file){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')}
function create(uid,token,transport=fetch){
 let folders=new Map(),known=new Map(),flight=null;
 const current=()=>{if(!token||window.smartToolsCloud?.getCurrentUser()?.uid!==uid)bad('Reconnect Google Drive.')};
 async function request(path,method='GET',body,media=false){
  current();
  const upload=path.startsWith('upload/');
  const url='https://www.googleapis.com/'+(upload?'upload/':'')+'drive/v3/'+path.replace(/^upload\//,'');
  const headers={Authorization:'Bearer '+token};
  if(body&&!(body instanceof Blob)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
  const res=await transport(url,{method,headers,body,cache:'no-store',credentials:'omit',redirect:'error'});
  current();
  if(res.status===401){token=null;bad('Drive session expired. Reconnect.')}
  if(!res.ok)bad('Drive request failed ('+res.status+'). Retry after checking access and storage.');
  return media?res.blob():res.json()
 }
 async function list(parent,foldersOnly=false){
  const query=new URLSearchParams({q:"trashed=false and '"+valid(parent)+"' in parents"+(foldersOnly?" and mimeType='"+folderType+"'":""),fields:'nextPageToken,files('+fields+')',pageSize:'100',spaces:'drive'});
  let next,files=[];
  do{if(next)query.set('pageToken',next);const r=await request('files?'+query);files.push(...r.files);next=r.nextPageToken}while(next);
  return files
 }
 async function folder(parent,name){
  const matches=(await list(parent,true)).filter(x=>x.name===name);
  if(matches.length>1)bad('Multiple accessible folders named '+name+'. Resolve duplicates in Drive.');
  return matches[0]?.id||(await request('files?fields=id','POST',{mimeType:folderType,name,parents:[parent]})).id
 }
 async function setup(){
  folders.set('',await folder('root','Smart Tools'));
  for(const path of paths){
   const parts=path.split('/'),name=parts.pop();
   folders.set(path,await folder(folders.get(parts.join('/')),name))
  }
  return folders.get('')
 }
 function ready(){current();return flight||=setup().catch(e=>{flight=null;throw e})}
 async function files(path){
  await ready();if(!paths.includes(path))bad('Unknown folder');
  const result=(await list(folders.get(path))).filter(f=>f.appProperties?.st==='6'&&f.mimeType!==folderType);
  for(const f of result)known.set(f.id,{...f,path});
  return result.sort((a,b)=>b.createdTime.localeCompare(a.createdTime))
 }
 function checked(id){
  current();const meta=known.get(valid(id));
  if(!meta)bad('Refresh the file list first.');return meta
 }
 async function put(path,file,link='',replace=''){
  if(!file.size||file.size>5*1024*1024)bad('Choose a nonempty file up to 5 MiB.');
  const hash=await fingerprint(file);
  const expected=replace&&checked(replace);
  const catalog=await files(path),old=replace&&catalog.find(x=>x.id===replace);
  if(replace&&(!old||expected.modifiedTime!==old.modifiedTime||expected.appProperties.hash!==old.appProperties.hash))bad('File changed. Refresh the folder and review it first.');
  const same=catalog.find(x=>x.appProperties.hash===hash&&x.appProperties.link===link);
  if(same&&!replace)return same;
  const meta={name:file.name,appProperties:{st:'6',hash,link}};
  if(!replace)meta.parents=[folders.get(path)];
  const boundary='st'+crypto.randomUUID();
  const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: application/octet-stream\r\n\r\n',file,'\r\n--'+boundary+'--'],{type:'multipart/related; boundary='+boundary});
  const saved=await request('upload/files'+(replace?'/'+valid(replace):'')+'?uploadType=multipart&fields='+fields,replace?'PATCH':'POST',body);
  known.set(saved.id,{...saved,path});return saved
 }
 return {ready,files,put,active:()=>!!token&&window.smartToolsCloud?.getCurrentUser()?.uid===uid,
 disconnect(){token=null;known.clear();folders.clear()},
 async get(id){
  const meta=checked(id),blob=await request('files/'+id+'?alt=media','GET',undefined,true);
  if(!meta.appProperties.hash||await fingerprint(blob)!==meta.appProperties.hash)bad('File content changed. Download or restore cancelled.');
  return blob
 },
 async trash(id){checked(id);await request('files/'+id,'PATCH',{trashed:true});known.delete(id)}}
}
window.stDrive={create,paths}
})();
