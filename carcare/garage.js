const garageUI=(()=>{
 const el=id=>document.getElementById(id),q=s=>document.querySelector(s),{sheet,button}=workUI,modal=sheet(),photoKey='smartToolsGaragePhotosV1';
 const make=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e};
 const photos=()=>JSON.parse(localStorage.getItem(photoKey)||'{}');
 let pending,expense=false;
 const costTypes=['Gas / Fuel','Insurance','Registration','Wash / Detailing','Parking / Tolls','Expense'];
 const isCost=s=>costTypes.includes(s.type);
 el('serviceTypeInput').add(new Option('Expense','Expense'));
 const ownership=make('select','car-select');ownership.id='garageOwnership';ownership.add(new Option('Owned','paid'));ownership.add(new Option('Leased','lease'));
 const file=make('input','car-input');file.type='file';file.accept='image/*';file.ariaLabel='Vehicle photo';
 const pic=make('img');pic.alt='Vehicle';pic.style='max-height:150px;max-width:100%;border-radius:14px';
 const photoBox=make('div');photoBox.append(make('div','form-label','Ownership'),ownership,make('div','form-label','Vehicle photo · on this device'),file,pic,button('Remove photo',()=>{if(confirm('Remove this photo when you save?')){pending=null;pic.hidden=true;file.value=''}},'soft'));
 el('carNotesInput').after(photoBox);
 let generation=0;
 file.onchange=async()=>{
 const f=file.files[0];if(!f)return;const token=++generation;el('saveCarBtn').disabled=true;
 const url=URL.createObjectURL(f);
 try{const img=new Image();img.src=url;await img.decode();if(token!==generation)return;
 const c=make('canvas'),ratio=Math.min(1,720/Math.max(img.width,img.height));c.width=img.width*ratio;c.height=img.height*ratio;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 pending=c.toDataURL('image/jpeg',.76);pic.src=pending;pic.hidden=false}
 catch{alert('Try a smaller JPEG or PNG photo.')}finally{URL.revokeObjectURL(url);if(token===generation)el('saveCarBtn').disabled=false}
 };
 function profile(id){generation++;el('saveCarBtn').disabled=false;pending=undefined;file.value='';ownership.value=id?findCarById(id).mileageTracker.type:'paid';const src=id&&photos()[id];pic.hidden=!src;if(src)pic.src=src}
 function savePhoto(id){if(pending===undefined)return;try{const map=photos();if(pending)map[id]=pending;else delete map[id];localStorage.setItem(photoKey,JSON.stringify(map))}catch{alert('Vehicle saved. There was not enough room to save the photo.')}}
 const selector=make('select');selector.id='garageSwitch';selector.ariaLabel='Switch vehicle';selector.onchange=()=>openCarDetails(getCarData().cars[selector.selectedIndex].id);
 q('#carDetailsPage .inner-page-hero').before(selector);
 const lookup=make('input');lookup.type='search';lookup.placeholder='Search vehicles';lookup.style='width:100%;margin-bottom:14px';el('carGrid').before(lookup);
 lookup.oninput=()=>cards(getCarData().cars);
 const upcoming=c=>[...c.reminders].sort((a,b)=>{const score=r=>({due:0,soon:1,ok:2})[getReminderStatus(r,c).status];return score(a)-score(b)||String(a.dueDate||'z').localeCompare(String(b.dueDate||'z'))});
 function cards(cars){
 const grid=el('carGrid');grid.replaceChildren();lookup.hidden=cars.length<2;if(lookup.hidden)lookup.value='';
 const map=photos();
 for(const c of cars){
 if(![c.name,c.makeModel,c.plate].join(' ').toLowerCase().includes(lookup.value.toLowerCase()))continue;
 const card=make('article','wallet');card.tabIndex=0;card.role='button';card.onclick=()=>openCarDetails(c.id);card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();card.click()}};
 if(map[c.id]){const img=make('img');img.alt='';img.src=map[c.id];card.append(img)}else card.innerHTML=stIcon('car');
 const t=c.mileageTracker,top=make('div'),foot=make('footer'),r=upcoming(c)[0],status=r&&getReminderStatus(r,c);
 top.append(make('small','',t.type==='lease'?'LEASED'+(t.leaseStartDate?' · '+formatNumber(t.allowedMiles)+' mi allowance':''):'OWNED'),make('h2','',c.name),make('small','',[c.year,c.makeModel===c.name?'':c.makeModel,c.plate].filter(Boolean).join(' · ')));
 foot.append(make('span','',r?r.type:'No reminders'),make('span',status?.status||'',r?(status.text==='Saved'?r.dueDate||formatNumber(r.dueMileage)+' mi':status.text):'View vehicle ›'));
 card.append(top,make('b','',String(c.currentMileage||'')?formatNumber(c.currentMileage)+' mi':'Mileage not set'),foot);grid.append(card)
 }
 if(!grid.children.length)grid.append(make('div','work-box',cars.length?'No matching vehicles.':'Your garage is empty. Add a vehicle to start tracking mileage, service and expenses.'))
 }
 const overview=button("Overview",()=>{currentCarTab="";hideAllCarTabs();renderCarDetailsPage()});overview.className="detail-option-btn";q(".detail-option-grid").prepend(overview);
 const actions=q('.details-action-row');actions.replaceChildren();
 function quick(label,key,fn){const b=make('button','',label);b.insertAdjacentHTML('afterbegin',stIcon(key));b.onclick=fn;actions.append(b)}
 quick('Update mileage','car',mileage);
 quick('Add service','notes',()=>{resetServiceForm();form('service')});
 quick('Add reminder','calendar',()=>{resetReminderForm();form('reminder')});
 quick('Add expense','money',()=>{resetServiceForm();el('serviceTypeInput').value='Expense';form('service',true)});
 const message=make('div','work-box');message.hidden=true;message.role='status';actions.after(message);
 let timer;
 function saved(text){modal.close();message.hidden=false;message.textContent=text;clearTimeout(timer);timer=setTimeout(()=>message.hidden=true,2400)}
 function cancel(){modal.close()}
 modal.onclose=()=>{park();expense=false;resetServiceForm();resetReminderForm()};
 const forms={},parking=make('div');parking.hidden=true;document.body.append(parking);
 function park(){for(const f of Object.values(forms))parking.append(f)}
 for(const k of ['service','reminder']){forms[k]=el(k+'FormCard');parking.append(forms[k])}
 function form(k,isExpense=false){
 expense=isExpense;const f=forms[k],editing=k==='service'?editingServiceId:editingReminderId;
 const noun=k==='reminder'?'reminder':expense?'expense':'service';
 f.querySelector('.card-title').textContent=(editing?'Edit ':'Add ')+noun;
 if(k==='service'){el('saveServiceBtn').textContent='Save '+noun;for(const opt of el('serviceTypeInput').options)opt.hidden=expense&&!costTypes.includes(opt.value)}
 park();modal.replaceChildren(f);modal.showModal();modal.scrollTop=0
 }
 function mileage(){
 park();const c=findCarById(selectedCarId),odo=make('input'),date=make('input');odo.type='number';odo.inputMode='numeric';odo.min=0;odo.placeholder=c.currentMileage||'Odometer';date.type='date';date.value=getTodayDateString();
 const a=make('label','','Odometer · miles'),b=make('label','','Reading date');a.append(odo);b.append(date);
 const row=make('div','work-row');row.append(button('Cancel',cancel,'soft'),button('Save mileage',()=>{
 if(!odo.value||odo.valueAsNumber<0||!date.value){odo.focus();return}
 renderMileageTracker(c);setValue('mileageActualOdoInput',odo.value);setValue('mileageUpdateDateInput',date.value);addMileageHistoryEntry()
 }));modal.replaceChildren(make('h2','','Update mileage'),make('small','',c.name+' · Adds a reading to history'),a,b,row);modal.showModal();odo.focus()
 }
 const filter=make('input');filter.type='search';filter.placeholder='Search history';
 const kind=make('select');kind.ariaLabel='Filter history';
 for(const v of ['All records','Service','Expenses','Receipts'])kind.add(new Option(v,v));
 const controls=make('div','work-row');controls.append(filter,kind);el('serviceList').before(controls);
 let latest;
 function filterList(){
 const list=[...latest.services].sort(sortByDateDesc);
 Array.from(el('serviceList').children).forEach((item,i)=>{const s=list[i];if(!s)return;
 item.hidden=![s.type,s.notes,s.cost,s.date,s.mileage].join(' ').toLowerCase().includes(filter.value.toLowerCase())||![true,!isCost(s),isCost(s),!!s.receiptData][kind.selectedIndex]})
 }
 filter.oninput=kind.onchange=filterList;
 const summary=make('div','work-box');el('reportGrid').after(summary);
 function details(c){
 overview.classList.toggle("active",!currentCarTab);
 if(c.id!==latest?.id){filter.value='';kind.selectedIndex=0;message.hidden=true}
 latest=c;filterList();selector.replaceChildren(...getCarData().cars.map(x=>new Option(x.name,x.id)));selector.value=c.id;selector.hidden=selector.length<2;
 const t=c.mileageTracker;
 el('carDetailsHeroTitle').textContent=c.name;
 el('carDetailsHeroText').textContent=[t.type==='lease'?'Leased':'Owned',c.year,c.plate,t.type==='lease'&&t.leaseStartDate?t.leaseMonths+' months · '+formatNumber(t.allowedMiles)+' mi allowance':''].filter(Boolean).join(' · ');
 const activity=el('emptyDetailPrompt');activity.replaceChildren();
 function block(label){const box=make('div','work-box');box.append(make('h2','',label));activity.append(box);return box}
 function entry(box,title,sub,detail,fn){const b=make('button','activity'),d=make('span','',title);d.append(make('small','',sub));b.append(d,make('b','',detail));b.onclick=fn;box.append(b)}
 const due=block('Maintenance reminders');
 for(const r of upcoming(c).slice(0,3))entry(due,r.type,[r.dueDate,r.dueMileage?formatNumber(r.dueMileage)+' mi':''].filter(Boolean).join(' · '),getReminderStatus(r,c).text,()=>openReminderDetailModal(r.id));
 if(!c.reminders.length)due.append(make('small','','No scheduled reminders.'));
 const recent=block("Recent activity");recent.append(make("small","",c.services.filter(s=>!isCost(s)).length+" service records · "+c.services.filter(isCost).length+" other expenses"));
 const events=c.services.map(s=>[s.type,s.date,formatMoney(s.cost||0),()=>openServiceDetailModal(s.id)]).concat(t.history.map(h=>['Mileage update',h.date,formatNumber(h.odo)+' mi',()=>showCarTab('mileage')]));
 for(const e of events.sort((a,b)=>String(b[1]).localeCompare(String(a[1]))).slice(0,4))entry(recent,...e);
 if(!events.length)recent.append(make('small','','Your mileage, services and expenses will appear here.'));
 summary.replaceChildren(make('h2','','Spending by category'));
 const buckets=new Map();for(const s of c.services)buckets.set(s.type,(buckets.get(s.type)||0)+Math.round((Number(s.cost)||0)*100));
 for(const [type,total] of buckets)entry(summary,type,'View history',formatMoney(total/100),()=>{kind.selectedIndex=0;filter.value=type;showCarTab('services')});
 if(!buckets.size)summary.append(make('small','','No expenses recorded.'));
 }
 return {cards,details,profile,savePhoto,form,cancel,saved,validService(cost){if(expense&&!cost){el('serviceCostInput').focus();return false}return true}}
})();
