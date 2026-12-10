import {setupShortcuts} from './shortcuts.js';
import {validUrl} from './logic.js';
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

const $=id=>document.getElementById(id), t=(key,args)=>island.t(key,args);
function el(tag, text, cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,action){const b=el('button',text,'small');b.onclick=action;return b;}
function localize(){document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));document.querySelectorAll('[data-placeholder]').forEach(n=>{n.placeholder=t(n.dataset.placeholder);n.setAttribute('aria-label',n.placeholder);});}
function status(key){$('status').textContent=key?t(key):'';}

let links=await island.storage.get('links')??[], busy=false;
let opening=false;
async function open(target,app=false){if(opening)return;opening=true;try{if(app){if(!(await island.apps.launch(target))){status('launch-error');return;}}else await island.openUrl(target);status('');try{await island.collapse();}catch{} }catch{status(app?'launch-error':'error');}finally{opening=false;}}
const websites={steam:{label:'web-steam',url:'https://store.steampowered.com/'},xbox:{label:'xbox',url:'https://www.xbox.com/'},epic:{label:'epic',url:'https://store.epicgames.com/'},gog:{label:'gog',url:'https://www.gog.com/'}};
let webSelected=await island.storage.get('selected-websites'),webBusy=false;
if(!Array.isArray(webSelected))webSelected=Object.keys(websites);
webSelected=webSelected.filter(id=>typeof id==='string'&&Object.hasOwn(websites,id));
function renderWebsites(){
  const links=$('web-links'),choices=$('web-choices');links.replaceChildren();choices.replaceChildren();
  for(const [id,site] of Object.entries(websites)){
    if(webSelected.includes(id))links.append(button(t(site.label),()=>open(site.url)));
    const label=el('label'),input=el('input');input.type='checkbox';input.checked=webSelected.includes(id);input.disabled=webBusy;
    input.onchange=async()=>{if(webBusy)return;const next=new Set(webSelected);if(input.checked)next.add(id);else next.delete(id);
      webBusy=true;renderWebsites();
      try{await island.storage.set('selected-websites',Array.from(next));webSelected=Array.from(next);}catch{status('error');}finally{webBusy=false;renderWebsites();}
    };label.append(input,document.createTextNode(t(site.label)));choices.append(label);
  }
}



async function save(next){if(busy)return false;busy=true;render();try{await island.storage.set('links',next);links=next;status('saved');return true;}catch{status('error');return false;}finally{busy=false;render();}}
function render(){localize();$('add').disabled=busy||links.length>=12;const list=$('list');list.replaceChildren();for(const [i,l] of links.entries()){const row=el('div',undefined,'item');const remove=button(t('remove'),()=>save(links.filter((_,j)=>i!==j)));remove.disabled=busy;row.append(el('span',l.name,'grow'),button(t('open'),()=>open(l.url)),remove);list.append(row);}}
$('add').onclick=async()=>{if(busy||links.length>=12)return;const name=$('label').value.trim(),url=validUrl($('url').value);if(!name||!url){status('invalid');return;}if(await save([...links,{name,url}])){$('label').value='';$('url').value='';}};island.onLocaleChange(()=>{render();renderWebsites();});render();renderWebsites();await setupShortcuts(island);
