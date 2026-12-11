import {normalize,chatUrl,editItem,reorder} from './logic.js';
await island.ready;
const $=id=>document.getElementById(id),t=key=>island.t(key);
let data={links:[],prompts:[]},kind='links',editing=null,busy=false,loaded=false,message='';
function btn(label,action,title){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=busy||!loaded;b.onclick=action;if(title)b.title=title;return b;
}
function status(key){message=key;$('status').textContent=key?t(key):'';}
function render(){
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  $('links-tab').setAttribute('aria-selected',String(kind==='links'));
  $('prompts-tab').setAttribute('aria-selected',String(kind==='prompts'));
  $('value-label').textContent=t(kind==='links'?'url':'prompt');
  $('value').placeholder=kind==='links'?'https://chatgpt.com/c/…':t('prompt');
  $('add').disabled=busy||!loaded||data[kind].length>=40;
  $('save').disabled=busy||!loaded;
  const box=$('items');box.replaceChildren();
  if(!data[kind].length){const p=document.createElement('p');p.className='muted';p.textContent=t('empty');box.append(p);}
  data[kind].forEach((item,index)=>{
    const row=document.createElement('div');row.className='item';
    const main=btn(item.name,()=>void (kind==='links'?open(item.value):copy(item.value)));main.className='main';
    main.title=kind==='links'?item.value:t('copy');
    const edit=btn('✎',()=>showEditor(index),t('edit'));
    const up=btn('↑',()=>void mutate(reorder(data,kind,index,-1)),t('up'));up.disabled||=index===0;
    const down=btn('↓',()=>void mutate(reorder(data,kind,index,1)),t('down'));down.disabled||=index===data[kind].length-1;
    const remove=btn('×',()=>{const next=normalize(data);next[kind].splice(index,1);void mutate(next);},t('remove'));
    for(const b of [edit,up,down,remove])b.setAttribute('aria-label',b.title);
    row.append(main,edit,up,down,remove);box.append(row);
  });
  status(message);
}
function showEditor(index){
  if(busy||!loaded)return;editing=index;
  const item=index===null?null:data[kind][index];
  $('name').value=item?.name||'';$('value').value=item?.value||'';
  $('editor').hidden=false;status('');void island.focus().catch(()=>{});
}
function hideEditor(){$('editor').hidden=true;editing=null;$('name').value='';$('value').value='';}
async function mutate(next){
  if(busy||!loaded)return false;
  busy=true;render();
  try{await island.storage.set('data',next);data=next;hideEditor();status('saved');return true;}
  catch{status('error');return false;}finally{busy=false;render();}
}
async function open(url){
  if(busy)return;
  const safe=chatUrl(url);if(!safe){status('invalid');return;}
  try{await island.openUrl(safe);await island.collapse();}catch{status('error');}
}
async function copy(value){
  if(busy)return;
  try{await island.clipboard.writeText(value);status('copied');}catch{status('error');}
}
function select(next){if(busy)return;kind=next;hideEditor();status('');render();}
$('new').onclick=()=>void open('https://chatgpt.com/');
$('links-tab').onclick=()=>select('links');$('prompts-tab').onclick=()=>select('prompts');
$('add').onclick=()=>showEditor(null);$('cancel').onclick=hideEditor;
$('editor').onsubmit=e=>{
  e.preventDefault();if(busy||!loaded)return;
  try{void mutate(editItem(data,kind,editing,$('name').value,$('value').value));}catch{status('invalid');}
};
document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.target instanceof Element&&e.target.closest('input,textarea'))void island.focus().catch(()=>{});});
island.onLocaleChange(render);
try{data=normalize(await island.storage.get('data'));loaded=true;}catch{message='error';}
render();
