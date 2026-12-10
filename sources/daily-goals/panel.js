import {initial,today,roll,change,intervalMin} from './logic.js';
await island.ready;
const $=id=>document.getElementById(id),t=(k,a)=>island.t(k,a);
const presets=[0,15,30,60,120,240,480,720];
let keyboardRequest=null;
function requestKeyboard(event){
  const field=event.target instanceof Element?event.target.closest('input,select,textarea'):null;
  if(!field||field.disabled||field.readOnly||event.isTrusted===false||keyboardRequest)return;
  keyboardRequest=Promise.resolve().then(()=>island.focus()).catch(e=>console.warn('Keyboard focus',e)).finally(()=>{keyboardRequest=null;});
}
document.addEventListener('pointerdown',requestKeyboard,true);
document.addEventListener('focusin',requestKeyboard,true);
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,action){const b=el('button',text,'small');b.onclick=action;return b;}
function localize(){document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));document.querySelectorAll('[data-placeholder]').forEach(n=>{n.placeholder=t(n.dataset.placeholder);n.setAttribute('aria-label',n.placeholder);});}
function status(key){$('status').textContent=key?t(key):'';}
function duration(n){return n===0?t('off'):t('duration',{hours:Math.floor(n/60),minutes:n%60});}
let data=await island.storage.get('data')??initial(),busy=false;
let notice=(await island.storage.get('reminder-schedule'))?.notice??null;
function showNotice(){
  const n=$('notice'),current=roll(data),ids=new Set(current.goals.filter(g=>g.count<g.target&&intervalMin(g.reminderMin)).map(g=>g.id));
  const names=notice&&Date.now()-notice.at>=0&&Date.now()-notice.at<300000?notice.goals.filter(g=>ids.has(g.id)).map(g=>g.name):[];
  n.hidden=!names.length;n.textContent=names.length?t('due',{goals:names.join(', ')}):'';
}
island.state.subscribe(s=>{if(s?.reminderNotice){notice=s.reminderNotice;showNotice();}});
async function save(next){if(busy)return false;busy=true;render();try{await island.storage.set('data',next);data=next;try{await island.state.set({...island.state.get(),updated:Date.now()});}catch{}status('saved');return true;}catch{status('error');return false;}finally{busy=false;render();}}
function reminderControls(g){
  const details=el('details',undefined,'reminder'),current=intervalMin(g.reminderMin);
  details.append(el('summary',t('reminder')+': '+duration(current)));
  const controls=el('div',undefined,'row'),select=el('select');
  select.setAttribute('aria-label',t('reminder'));select.disabled=busy;
  for(const n of presets){const o=el('option',duration(n));o.value=String(n);select.append(o);}
  const opt=el('option',t('custom'));opt.value='custom';select.append(opt);
  select.value=presets.includes(current)?String(current):'custom';
  const custom=el('div',undefined,'row custom'),hours=el('input'),minutes=el('input');
  for(const [input,max,initialValue,label] of [[hours,23,Math.floor(current/60),'hours'],[minutes,59,current%60,'minutes']]){
    input.type='number';input.min='0';input.max=String(max);input.step='1';input.value=String(initialValue);input.disabled=busy;input.setAttribute('aria-label',t(label));
    const wrap=el('label',t(label));wrap.append(input);custom.append(wrap);
  }
  custom.hidden=select.value!=='custom';
  select.onchange=()=>{custom.hidden=select.value!=='custom';if(!custom.hidden&&hours.valueAsNumber===0&&minutes.valueAsNumber===0)minutes.value='30';};
  const apply=button(t('apply'),()=>{
    let n=Number(select.value);
    if(select.value==='custom'){
      const h=hours.valueAsNumber,m=minutes.valueAsNumber;
      if(!Number.isInteger(h)||h<0||h>23||!Number.isInteger(m)||m<0||m>59||!intervalMin(h*60+m)){status('invalid-time');return;}
      n=h*60+m;
    }
    const now=Date.now(),r=roll(data);
    void save({...r,goals:r.goals.map(x=>x.id===g.id?{...x,reminderMin:n,reminderSince:now}:x)});
  });apply.disabled=busy;
  controls.append(select,custom,apply);details.append(controls);return details;
}
function render(){
  localize();const current=roll(data),list=$('list'),openIds=new Set([...list.querySelectorAll('details[open]')].map(e=>e.dataset.goal));
  list.replaceChildren();$('progress').textContent=t('progress',{done:current.goals.filter(g=>g.count>=g.target).length,total:current.goals.length});$('add').disabled=busy||current.goals.length>=12;
  if(!current.goals.length)list.append(el('p',t('empty'),'muted'));
  for(const g of current.goals){
    const wrap=el('div',undefined,'goal-item'),row=el('div',undefined,'item'),info=el('div',undefined,'grow'),p=el('progress');
    p.max=g.target;p.value=g.count;info.append(el('div',g.name),p,el('small',g.count+'/'+g.target,'num'));
    const minus=button('−',()=>save(change(data,g.id,-1))),plus=button('+',()=>save(change(data,g.id,1))),remove=button(t('remove'),()=>{const r=roll(data);return save({...r,goals:r.goals.filter(x=>x.id!==g.id)});});
    minus.disabled=busy||g.count===0;plus.disabled=busy||g.count>=g.target;remove.disabled=busy;
    row.append(info,minus,plus,remove);
    const details=reminderControls(g);details.dataset.goal=g.id;details.open=openIds.has(g.id);
    wrap.append(row,details);list.append(wrap);
  }
  showNotice();
}
$('add').onclick=async()=>{const name=$('goal').value.trim(),target=$('target').valueAsNumber,current=roll(data);if(!name||!Number.isInteger(target)||target<1||target>999){status('invalid');return;}if(current.goals.length>=12)return;if(await save({...current,goals:[...current.goals,{id:crypto.randomUUID?.()??String(Date.now()),name,target,count:0,reminderMin:0,reminderSince:Date.now()}]}))$('goal').value='';};
island.onLocaleChange(render);let shownDay=today();setInterval(()=>{if(shownDay!==today()){shownDay=today();render();}else showNotice();},30000);render();
