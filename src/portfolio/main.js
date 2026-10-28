import { createTr } from '../i18n/core.js';
createTr({});
const button=document.getElementById('theme');
button.addEventListener('click',()=>{
  const dark=document.body.classList.toggle('dark');
  button.setAttribute('aria-pressed',String(dark));
});
