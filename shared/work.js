(()=>{
 const sync=()=>{
 const mode=localStorage.getItem('smartToolsHomeTheme');
 const dark=mode?mode==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
 document.documentElement.toggleAttribute('data-dark',dark);
 document.body.classList.toggle('smart-tools-dark-theme',dark);
 document.dispatchEvent(new CustomEvent('work-theme',{detail:dark}));
 };
 for(const ev of ['pageshow','storage','st-theme'])window.addEventListener(ev,sync);
 sync();
 window.workUI={
 button(label,fn,style=''){const b=document.createElement('button');b.className='work-btn '+style;b.type='button';b.textContent=label;b.onclick=fn;return b},
 sheet(){const d=document.createElement('dialog');d.className='work-sheet';document.body.append(d);return d},
 theme(){localStorage.smartToolsHomeTheme=document.documentElement.hasAttribute('data-dark')?'color':'dark';window.dispatchEvent(new Event('st-theme'))}
 };
})();
