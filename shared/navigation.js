(()=>{
const paths={
calendar:'M3 5H21V21H3ZM3 10H21M7 3V7M17 3V7M8 15H10M14 15H16',
home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
car:'M3 17V11L6 5H18L21 11V17H3ZM3 11H21M6 14H8M16 14H18M5 18V20M19 18V20',
office:'M3 7H21V20H3ZM8 7V4H16V7M3 12Q12 16 21 12M12 13V15',
more:'M4 4H10V10H4ZM14 4H20V10H14ZM4 14H10V20H4ZM14 14H20V20H14Z',
settings:'M10 2H14L15 5 18 6 21 6 23 10 20 12 20 14 22 17 19 20 16 19 14 20 13 22H10L9 19 6 18 4 19 1 15 4 13 4 10 2 8 5 4 8 5ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12',
search:'M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16L22 22',next:'M9 5L16 12 9 19',
notes:'M4 3H20V21H4ZM4 8H20M8 12H16M8 16H13',
cart:'M2 4H5L8 16H19L22 7H6M10 20H9M18 20H17',
wallet:'M20 7H4V20H20V7M4 7V5L17 2V7M20 12H14V16H20',
plane:'M10 9V4Q12 0 14 4V9L22 14V16L14 14V18L17 21H7L10 18V14L2 16V14Z',
cloud:'M7 19A5 5 0 1 1 8 9A6 6 0 0 1 20 12Q25 19 17 19ZM3 6L5 7M9 2V4M4 12H2',
money:'M17 6H10C4 6 4 12 10 12H14C20 12 20 18 14 18H6M12 3V21',
people:'M14 8A4 4 0 1 1 6 8A4 4 0 1 1 14 8M2 21Q2 14 10 14T18 21M18 5Q23 8 18 11M19 15Q22 16 22 20',
file:'M5 3H14L20 9V21H5ZM14 3V9H20M9 13H16M9 17H14',
shield:'M12 2L21 6V11Q21 18 12 22Q3 18 3 11V6ZM8 12L11 15 16 9',
lock:'M5 10H19V21H5ZM8 10V7A4 4 0 1 1 16 7V10M12 15V17',
image:'M3 3H21V21H3ZM3 18L9 12 14 17 17 14 21 18M16 8H15',
math:'M4 7H10M7 4V10M15 7H21M4 15L10 21M10 15L4 21M15 16H21M15 20H21',
key:'M13 9A5 5 0 1 1 16 12L7 21H3V17ZM17 7H18',
moon:'M20 16A9 9 0 0 1 8 4A9 9 0 1 0 20 16',
down:'M12 3V16M6 10L12 16 18 10M3 17V21H21V17',
up:'M12 16V3M6 9L12 3 18 9M3 17V21H21V17',
refresh:'M20 9A9 9 0 1 0 20 16M20 3V9H14'
};
const icon=k=>'<svg class="sti" aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
const base=new URL('../',document.currentScript.src);
const page=location.pathname.slice(base.pathname.length).split('/')[0].replace('index.html','');
const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('shared/navigation.css',base);document.head.append(css);
const nav=document.createElement('nav');nav.id='st-tabs';nav.ariaLabel='Primary';
const office=['office','contract-generator','csvconverter','invoice','numbermatch','insurance-tracker'];
function destination(i){
 const folder=['','carcare/','office/',''][i];
 return new URL(folder+(base.protocol==='file:'?'index.html':'')+(i===3?'#more':''),base)
}
function render(){
const active=page?(page==='carcare'?1:office.includes(page)?2:3):location.hash==='#more'?3:0;
nav.dataset.dark=String(localStorage.smartToolsHomeTheme==='dark'||(!localStorage.smartToolsHomeTheme&&matchMedia('(prefers-color-scheme: dark)').matches));
nav.innerHTML=['Home','Cars','Office','More'].map((name,i)=>'<a '+(active===i?'aria-current="page" ':'')+'href="'+destination(i)+'">'+icon(['home','car','office','more'][i])+name+'</a>').join('');
}
if(page==="travel-wallet")document.querySelector(".header")?.after(document.querySelector(".bottom-nav"));
if(page==="weather")document.querySelector("#topBar")?.after(document.querySelector("#bottomNav"));
if(page){document.body.classList.add('st-child');document.body.dataset.stPage=page}
document.body.append(nav);
for(const e of ['hashchange','storage','pageshow','st-theme'])addEventListener(e,render);
window.stIcon=icon;render();
})();
