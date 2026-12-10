import {restoreVisibility,appShown,changeVisibility} from './visibility.js';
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

const targets={"settings":"ms-settings:","calculator":"ms-calculator:","clock":"ms-clock:","spotify":"spotify:","steam":"steam:","xbox":"msxbox:"};
let opening=false;
async function act(fn){if(opening)return;opening=true;try{const result=await fn();if(result===false){$('status').textContent=t('launch-error');return;}$('status').textContent=t('opened');try{await island.collapse();}catch{}}catch{$('status').textContent=t('error');}finally{opening=false;}}
function launchApp(target){void act(()=>island.apps.launch(target));}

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

function render(){label();$('url').placeholder=t('url');$('url').setAttribute('aria-label',t('url'));renderApps();}
$('github').onclick=()=>act(()=>island.openUrl('https://github.com'));
$('open').onclick=()=>act(async()=>{const u=new URL($('url').value.trim());if(u.protocol!=='https:'||u.username||u.password)throw Error();await island.openUrl(u.href);});$('url').onkeydown=e=>{if(e.key==='Enter')$('open').click();};island.onLocaleChange(render);render();await refreshApps();
