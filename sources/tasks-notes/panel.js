import {empty} from './logic.js';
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
const $=id=>document.getElementById(id);let pending=null,dirty=false;let seq=0;function data(){return island.state.get()?.data||empty;}function render(){const s=island.state.get(),d=data();if(pending&&(d.ack===pending.id||s?.error===pending.id)){const ok=d.ack===pending.id;const request=pending;pending=null;if(ok&&request.type==='add'&&$('text').value.trim()===request.text){$('text').value='';$('date').value='';}if(ok&&request.type==='notes'&&$('memo').value===request.text)dirty=false;$('status').textContent=island.t(ok?'saved':'error');}document.querySelector('h2').textContent=island.t('name');for(const id of ['task','due','add','notes','save'])$(id).textContent=island.t(id);$('text').placeholder=island.t('task');$('add').disabled=!!pending||d.tasks.length>=100;$('save').disabled=!!pending;$('status').textContent=d.tasks.length>=100?island.t('limit'):$('status').textContent;if(!dirty)$('memo').value=d.notes||'';const list=$('list');list.replaceChildren();if(!d.tasks.length){const p=document.createElement('p');p.className='muted';p.textContent=island.t('empty');list.append(p);}for(const t of d.tasks){const row=document.createElement('div');row.className='task'+(t.done?' done':'');const check=document.createElement('input');check.type='checkbox';check.checked=t.done;check.disabled=!!pending;check.setAttribute('aria-label',island.t('complete'));check.onchange=()=>send('toggle',{target:t.id});const label=document.createElement('span');label.textContent=t.text+(t.due?' · '+new Intl.DateTimeFormat(island.locale,{dateStyle:'short',timeStyle:'short'}).format(t.due):'');const del=document.createElement('button');del.textContent=island.t('delete');del.disabled=!!pending;del.onclick=()=>send('delete',{target:t.id});row.append(check,label,del);list.append(row);}}
async function send(type,args){if(pending)return false;const id=Date.now().toString(36)+'-'+(++seq)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-');pending={id,type,...args};render();try{await island.state.set({data:data(),request:{id,type,...args}});return true;}catch(e){pending=null;$('status').textContent=island.t('error');render();return false;}}
$('add').onclick=async()=>{const text=$('text').value.trim();if(!text||data().tasks.length>=100)return;const due=$('date').value?new Date($('date').value).getTime():null;await send('add',{text,due});};$('memo').oninput=()=>{dirty=true;};$('save').onclick=async()=>{await send('notes',{text:$('memo').value});};island.state.subscribe(render);island.onLocaleChange(render);render();

const stickyButton=$('sticky-open'),stickyStatus=$('sticky-status');
let stickyBusy=false,stickyError=false;
function renderSticky(){
  stickyButton.textContent=island.t('sticky-open');
  stickyButton.disabled=stickyBusy;
  stickyStatus.hidden=!stickyError;
  stickyStatus.textContent=stickyError?island.t('sticky-error'):'';
}
stickyButton.onclick=async()=>{
  if(stickyBusy)return;
  stickyBusy=true;stickyError=false;renderSticky();
  try{
    if(!(await island.apps.launch("app:Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe!App")))stickyError=true;
    else if(!dirty&&!pending){try{await island.collapse();}catch{}}
  }catch{stickyError=true;}
  finally{stickyBusy=false;renderSticky();}
};
island.onLocaleChange(renderSticky);renderSticky();
