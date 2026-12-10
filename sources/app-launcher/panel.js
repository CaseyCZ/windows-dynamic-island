import {setupShortcuts} from './shortcuts.js';
const $ = id => document.getElementById(id);
const t = (k,v) => island.t(k,v);
function label(){for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);}
function element(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;}
await island.ready;

// Ask the host for keyboard focus only when the user interacts with an editable control.
// Pointer events also cover a field that is already focused inside the iframe.
const editableSelector = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="hidden"]):not([type="reset"]), textarea, select, [contenteditable="true"]';
let keyboardRequest = null;
function requestKeyboard(event) {
  const field = event.target instanceof Element ? event.target.closest(editableSelector) : null;
  if (!field || field.disabled || field.readOnly || event.isTrusted === false || keyboardRequest) return;
  keyboardRequest = Promise.resolve().then(() => island.focus()).catch((error) => {
    console.warn("Island keyboard focus:", error);
  }).finally(() => { keyboardRequest = null; });
}
document.addEventListener("pointerdown", requestKeyboard, true);
document.addEventListener("focusin", requestKeyboard, true);

let opening=false;
async function act(fn){if(opening)return;opening=true;try{const result=await fn();if(result===false){$('status').textContent=t('launch-error');return;}$('status').textContent=t('opened');try{await island.collapse();}catch{}}catch{$('status').textContent=t('error');}finally{opening=false;}}



function render(){label();$('url').placeholder=t('url');$('url').setAttribute('aria-label',t('url'));}
$('github').onclick=()=>act(()=>island.openUrl('https://github.com'));
$('open').onclick=()=>act(async()=>{const u=new URL($('url').value.trim());if(u.protocol!=='https:'||u.username||u.password)throw Error();await island.openUrl(u.href);});$('url').onkeydown=e=>{if(e.key==='Enter')$('open').click();};island.onLocaleChange(render);render();await setupShortcuts(island);
