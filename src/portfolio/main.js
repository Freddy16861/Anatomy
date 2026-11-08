import { createTr } from '../i18n/core.js';
createTr({});
// When FreddyLab hosts this portfolio under /fredgineer/, offer a way back to FreddyLab.
// Standalone (own server, file://, offline export) the link stays hidden.
if(location.protocol!=='file:'&&/^\/fredgineer(\/|$)/.test(location.pathname)){
  document.querySelector('.freddylab-link')?.removeAttribute('hidden');
}
const button=document.getElementById('theme');
button.setAttribute('aria-pressed',String(document.body.classList.contains('dark')));
button.addEventListener('click',()=>{
  const dark=document.body.classList.toggle('dark');
  button.setAttribute('aria-pressed',String(dark));
});

// Category filter. The choice lives in the URL hash, plus sessionStorage so the
// "← Portfolio" link on a case page (which has no hash) returns to the same category.
const STORE='fredgineer.category';
const bar=document.querySelector('.category-filter');
const chips=[...bar.querySelectorAll('button')];
const groups=[...document.querySelectorAll('.case-group')];
const wrapper=document.querySelector('.case-groups');
const known=id=>chips.some(c=>c.dataset.category===id);

function select(id,{userAction=false}={}) {
  chips.forEach(c=>{
    const on=c.dataset.category===id;
    c.setAttribute('aria-pressed',String(on));
    if(on)bar.scrollTo({left:c.offsetLeft-(bar.clientWidth-c.offsetWidth)/2});
  });
  groups.forEach(g=>{g.hidden=id!=='all'&&g.dataset.category!==id;});
  try{sessionStorage.setItem(STORE,id);}catch{/* the hash still holds it */}
  try{history.replaceState(null,'',id==='all'?location.pathname+location.search:'#'+id);}catch{/* filter still applies */}
  // Only jump when the bar is pinned: otherwise the result is already in view.
  if(userAction&&bar.getBoundingClientRect().top<=1)wrapper.scrollIntoView({block:'start'});
}

chips.forEach(c=>c.addEventListener('click',()=>select(c.dataset.category,{userAction:true})));
// "#collection" and "#" are page anchors, not categories: leave the filter alone for those.
addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(known(id))select(id);});

const fromHash=location.hash.slice(1);
let stored=null;
try{stored=sessionStorage.getItem(STORE);}catch{/* no stored choice */}
if(known(fromHash))select(fromHash);
else if(!fromHash&&stored&&stored!=='all'&&known(stored))select(stored);
