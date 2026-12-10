import {restoreVisibility,appShown,changeVisibility} from './visibility.js';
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
const targets={"steam":"steam:","xbox":"msxbox:","epic":"com.epicgames.launcher:"};
function launchApp(target){void open(target,true);}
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

const detectSupported = typeof island.apps?.isAvailable === 'function';
let verified = {}, checking = false, selectionBusy = false, detectionMessage = '';
let visibility=restoreVisibility(null,null,Object.keys(targets));
try {
  visibility=restoreVisibility(await island.storage.get('app-visibility-v2'),await island.storage.get('selected-apps'),Object.keys(targets));
} catch {}
function renderApps() {
  const box=document.getElementById('native-apps'), choices=document.getElementById('app-choices');
  box.replaceChildren();choices.replaceChildren();
  document.getElementById('detect-status').textContent=detectionMessage?island.t(detectionMessage):'';
  document.getElementById('refresh-apps').disabled=checking||!detectSupported||selectionBusy;
  for(const id of Object.keys(targets)){
    const state=verified[id],shown=appShown(id,state,visibility),name=island.t('app-'+id);
    const statusKey=state===true?'protocol-yes':state===false?'protocol-no':'protocol-unknown';
    if(shown){
      const b=document.createElement('button');
      b.textContent=state===true?name:name+' · '+island.t('manual-shortcut');
      b.title=island.t(statusKey);
      b.onclick=()=>launchApp(targets[id]);box.append(b);
    }
    const label=document.createElement('label'),input=document.createElement('input'),status=document.createElement('small');
    label.className='app-choice';input.type='checkbox';input.checked=shown;input.disabled=checking||selectionBusy;
    status.textContent=island.t(statusKey);status.className='muted';
    label.append(input,document.createTextNode(name+' '),status);choices.append(label);
    input.onchange=async()=>{
      if(checking||selectionBusy)return;
      const next=changeVisibility(id,input.checked,state,visibility,Object.keys(targets).filter(key=>verified[key]===true));
      selectionBusy=true;renderApps();
      try{await island.storage.set('app-visibility-v2',next);visibility=next;}
      catch{document.getElementById('status').textContent=island.t('error');}
      finally{selectionBusy=false;renderApps();}
    };
  }
}
async function refreshApps(){
  if(checking||selectionBusy)return;
  verified={};
  if(!detectSupported){detectionMessage='manual-check';renderApps();return;}
  checking=true;detectionMessage='checking-apps';renderApps();
  try{
    const results=await Promise.allSettled(Object.entries(targets).map(async([id,target])=>[id,await island.apps.isAvailable(target)]));
    for(const result of results){if(result.status==='fulfilled'&&typeof result.value[1]==='boolean')verified[result.value[0]]=result.value[1];}
    detectionMessage=results.some(r=>r.status==='rejected')?'manual-check':Object.values(verified).includes(true)?'':'no-protocol';
  }finally{checking=false;renderApps();}
}
document.getElementById('refresh-apps').onclick=()=>void refreshApps();

async function save(next){if(busy)return false;busy=true;render();try{await island.storage.set('links',next);links=next;status('saved');return true;}catch{status('error');return false;}finally{busy=false;render();}}
function render(){localize();$('add').disabled=busy||links.length>=12;const list=$('list');list.replaceChildren();for(const [i,l] of links.entries()){const row=el('div',undefined,'item');const remove=button(t('remove'),()=>save(links.filter((_,j)=>i!==j)));remove.disabled=busy;row.append(el('span',l.name,'grow'),button(t('open'),()=>open(l.url)),remove);list.append(row);}}
$('add').onclick=async()=>{if(busy||links.length>=12)return;const name=$('label').value.trim(),url=validUrl($('url').value);if(!name||!url){status('invalid');return;}if(await save([...links,{name,url}])){$('label').value='';$('url').value='';}};island.onLocaleChange(()=>{render();renderApps();renderWebsites();});render();renderWebsites();await refreshApps();
