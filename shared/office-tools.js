(()=>{
const page=document.body.dataset.stPage,$=s=>document.querySelector(s),id=k=>document.getElementById(k);
const {button,sheet}=workUI;
const make=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
const money=cents=>(cents/100).toFixed(2);
function table(headers,rows){
 const wrap=make('div','work-scroll'),t=make('table'),head=t.createTHead().insertRow(),body=t.createTBody();
 for(const title of headers)head.append(make('th','',title));
 for(const cells of rows){const r=body.insertRow();for(const value of cells)r.insertCell().textContent=value}
 wrap.append(t);return wrap
}
function hero(title,line){
 const box=$('.inner-page-hero,.hero');box.querySelector('h1').textContent=title;box.querySelector('p').textContent=line
}
if(page==='csvconverter'){
 hero('Bank CSV','1  Upload    →    2  Verify checks    →    3  Download');
 const drop=$('.file-upload-box'),out=id('converterCsvOutput'),verify=$('[onclick="verifyUpload()"]'),report=make('div'),result=id('converterStatusBox');
 const picker=id('converterFileInput'),controls=[...document.querySelectorAll('.account-number-input,#converterFileInput,[onclick="resetPdfExcelConverter()"]')];
 const downloads=[...out.parentNode.querySelectorAll('button')];
 const reset=()=>{report.replaceChildren();out.value='';downloads.forEach(b=>b.disabled=true)};
 reset();result.after(report);result.role='status';
 $('.file-upload-icon').innerHTML=stIcon('up');
 drop.tabIndex=0;drop.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();picker.click()}};
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')};drop.ondragleave=()=>drop.classList.remove('drag');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');if(verify.disabled)return;reset();handleConverterFileSelection({target:{files:e.dataTransfer.files}})};
 picker.addEventListener('change',reset);
 for(const item of controls)item.addEventListener(item.tagName==='BUTTON'?'click':'input',reset);
 window.verifyUpload=async()=>{
 if(verify.disabled)return;
 reset();if(converterSelectedFiles.some(f=>!/[.](pdf|xlsx?|csv)$/i.test(f.name))){setConverterStatus('error','Remove unsupported files before verifying.');return}
 verify.disabled=true;verify.textContent='Checking…';controls.forEach(e=>e.disabled=true);
 try{
 await convertSelectedFilesToCsv();
 if(!out.value.trim())return;
 const find=make('input');find.type='search';find.placeholder='Find check or payee';find.style='width:100%;margin:12px 0';
 const view=make('div');
 function paint(){
 const q=find.value.toLowerCase(),rows=converterRows.filter(r=>[r.payee,r.checkNumber,r.amount,r.date].join(' ').toLowerCase().includes(q));
 view.replaceChildren(make('small','muted',rows.length+' shown · Download includes all verified checks'),table(['Check','Payee','Amount','Date','Account'],rows.map(r=>[r.checkNumber,r.payee,r.amount,r.date,'•••• '+r.account.slice(-4)])))
 }
 find.oninput=paint;report.append(find,view);paint();downloads.forEach(b=>b.disabled=false)
 }finally{verify.disabled=false;verify.textContent='Verify checks';controls.forEach(e=>e.disabled=false);result.scrollIntoView({block:'center'})}
 };
}
if(page==='numbermatch'){
 hero('Number Match','1  Enter or upload    →    2  Compare    →    3  Review');
 const numbers=id('numbersInput'),target=id('targetInput'),result=id('resultBox'),review=make('div','work-box'),file=make('input');
 const mode=id('smartThemeToggleBtn');mode.innerHTML=stIcon("moon");mode.onclick=()=>{workUI.theme();applySmartToolsTheme();mode.innerHTML=stIcon("moon")};
 addEventListener('load',()=>mode.innerHTML=stIcon('moon'));
 file.type='file';file.accept='.txt,.csv';file.hidden=true;
 const upload=button('Upload amounts',()=>file.click(),'soft');numbers.after(file,upload,make('small','muted','TXT or CSV · one amount per line'));
 review.hidden=true;result.after(review);
 function invalidate(){review.hidden=true;result.textContent='Compare to update results.';result.className='result-box'}
 numbers.addEventListener('input',invalidate);target.addEventListener('input',invalidate);
 $('[onclick="resetNumberMatch()"]').addEventListener('click',()=>review.hidden=true);
 const valid=v=>/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(v.trim());
 file.onchange=async()=>{
 const f=file.files[0];if(!f)return;file.value='';
 const values=(await f.text()).split(/\r?\n/).map(x=>x.trim().replace(/^"([^"]+)"$/,'$1')).filter(Boolean);
 if(!values.length||!values.every(valid)){alert('Use a single column of amounts without a header.');return}
 if(numbers.value.trim()&&!confirm('Replace the amounts currently entered?'))return;
 numbers.value=values.join('\n');invalidate();updateInputSummary()
 };
 window.reviewMatch=()=>{
 review.hidden=true;
 if(!valid(target.value)||numbers.value.split('\n').some(v=>v.trim()&&!valid(v))){result.textContent='Check the amounts and target. Use one amount per line with up to two decimal places.';result.className='result-box result-error';return}
 findNumberMatch();result.scrollIntoView({block:'center'})
 };
 window.showComparison=(items,matched)=>{
 const used=new Set(matched||[]),counts=new Map();for(const i of items)counts.set(i.value,(counts.get(i.value)||0)+1);
 const data=items.map((i,n)=>[n+1,i.display,used.has(i)?'Matched':'Unmatched',counts.get(i.value)>1?'Yes':'No']);
 const find=make('input'),filter=make('select'),controls=make('div','work-row'),body=make('div');
 find.type='search';find.placeholder='Find amount';filter.ariaLabel='Review amounts';
 for(const name of ['All','Matched','Unmatched','Duplicates'])filter.add(new Option(name,name));
 controls.append(find,filter);
 let shown;
 function paint(){
 shown=data.filter(r=>(!filter.selectedIndex||r[2]===filter.value||filter.selectedIndex===3&&r[3]==='Yes')&&r[1].includes(find.value));
 body.replaceChildren(make('small','muted',shown.length+' amounts · Total '+money(shown.reduce((n,r)=>n+items[r[0]-1].value,0))),table(['Row','Amount','Status','Duplicate'],shown))
 }
 filter.onchange=find.oninput=paint;
 review.hidden=false;review.replaceChildren(make('h2','','Amount review'),controls,body,button('Export shown rows',()=>{
 const csv=['Row,Amount,Status,Duplicate',...shown.map(r=>r.join(','))].join('\r\n'),a=make('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='amount-review.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 },'soft'));paint()
 };
}
if(page==='insurance-tracker'){
 $('.logo').innerHTML=stIcon('shield');
 $('.subtitle').textContent='Policies, covered addresses and renewals';
 $('.notice b').parentElement.textContent='Changes stay in this tab. Export Excel before leaving.';
 const home=make('a','work-btn soft','‹ Office');home.href='../office/';$('.top-actions').prepend(home);
 const fields=['all','active','expired','soon','missing','all'];
 document.querySelectorAll('.kpi').forEach((el,i)=>{el.role='button';el.tabIndex=0;el.onclick=()=>{setStatusFilter(fields[i]);id('resultCount').scrollIntoView({block:'center'})};el.onkeydown=e=>{if(e.key==='Enter')el.click()}});
 document.querySelectorAll('.chip').forEach(el=>{el.role='button';el.tabIndex=0;el.onkeydown=e=>{if(e.key==='Enter')el.click()}});
 let dirty=false;
 $('[onclick="saveModal()"]').addEventListener('click',()=>dirty=true);
 const original=downloadExcel;
 window.downloadExcel=()=>{if(!rows.length)return original();try{original();dirty=false}catch(e){alert('Export did not finish. Keep this tab open. '+e.message)}};
 addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
}
if(page==='contract-generator'){
 hero('Contracts','Choose WFC or NFC, fill in the offer and review both pages.');
 const print=button('Print both pages',async()=>{
 const error=validateContractForm();if(error){alert(error);return}
 const area=make('div');area.id='printContract';
 try{
 const layout=getCurrentLayout(),data=getContractFormData();
 for(const page of [1,2]){const img=new Image();img.src=await makeContractPageDataUrl(layout,data,page);await img.decode();area.append(img)}
 document.body.append(area);window.addEventListener('afterprint',()=>area.remove(),{once:true});window.print()
 }catch{area.remove();alert('The contract templates could not be opened.')}
 },'soft');
 id('contractPreviewCanvas').parentElement.after(print);
 $('[onclick="refreshContractPreview()"]').addEventListener('click',()=>id('contractPreviewCanvas').scrollIntoView({block:'center'}));
}
if(page==='invoice'){
 hero('Invoice Maker','Enter the details, review totals and print or save as PDF.');
 const current='smartToolsInvoiceMakerData',archive='smartToolsInvoiceArchiveV1',modal=sheet();
 const history=()=>JSON.parse(localStorage.getItem(archive)||'[]');
 window.archiveInvoice=data=>{
 try{
 const previous=JSON.parse(localStorage.getItem(current)||'null'),list=history();
 if(previous&&!list.some(v=>JSON.stringify(v)===JSON.stringify(previous)))list.unshift(previous);
 if(JSON.stringify(previous)===JSON.stringify(data))return true;
 localStorage.setItem(archive,JSON.stringify(list));localStorage.setItem(current,JSON.stringify(data));return true
 }catch{alert('Unable to save. Keep this invoice open and print a PDF.');return false}
 };
 window.invoiceHistory=()=>{
 const find=make('input'),list=make('div');
 find.type='search';find.placeholder='Customer or invoice number';find.style.width='100%';
 let all;try{all=[JSON.parse(localStorage.getItem(current)||'null'),...history()].filter(Boolean)}catch{alert('Could not open invoice history.');return}
 function paint(){list.replaceChildren();for(const [i,d] of all.entries()){
 const title=[d.invoiceNumber,d.customerName,d.invoiceDate].filter(Boolean).join(' · ');
 if(!title.toLowerCase().includes(find.value.toLowerCase()))continue;
 const b=button((i?'':'Latest · ')+title,()=>{if(confirm('Replace the open form with this invoice?')){applyInvoiceData(d);modal.close()}},'soft');b.style='width:100%;margin-top:10px;overflow-wrap:anywhere';list.append(b)
 }if(!list.children.length)list.append(make('p','','No saved invoices found.'))}
 find.oninput=paint;paint();modal.replaceChildren(make('h2','','Saved invoices'),find,list,button('Done',()=>modal.close()));modal.showModal()
 };
 const jump=button('Review invoice',()=>id('invoicePaper').scrollIntoView({block:'start'}),'soft');
 $('.editor-panel .panel-header').after(jump);jump.classList.add('no-print')
}
})();
