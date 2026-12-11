await island.ready;
const $=id=>document.getElementById(id);
let requestedAt=0,error=false;
function refreshButton(){
  const s=island.state.get()||{};
  $('refresh').disabled=!!s.checking||Date.now()-Math.max(s.checkedAt||0,requestedAt)<15000;
}
function render(){
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=island.t(n.dataset.t));
  const s=island.state.get()||{},box=$('rows');
  const current=['target1','target2','target3'].map(key=>({key,url:String(island.settings.get(key)||'').trim()})).filter(x=>x.url);
  box.replaceChildren();
  for(const item of current){
    const row=(s.rows||[]).find(r=>r.key===item.key&&r.url===item.url);
    const card=document.createElement('div');card.className='card server-row';
    const name=document.createElement('strong');name.textContent=item.url;
    const value=document.createElement('span');
    value.className=!row?'muted':row.status>=200&&row.status<300?'ok':'bad';
    value.textContent=!row?island.t('pending'):row.status===null?island.t('unreachable'):island.t(row.status>=200&&row.status<300?'healthy':'http-error',{status:row.status,ms:row.elapsedMs});
    card.append(name,value);box.append(card);
  }
  $('status').textContent=error||s.error?island.t('error'):!current.length?island.t('empty'):s.checking?island.t('checking'):s.checkedAt?island.t('last',{time:new Date(s.checkedAt).toLocaleTimeString(island.locale)}):'';
  refreshButton();
}
$('settings').onclick=async()=>{try{await island.openSettings();}catch{error=true;render();}};
$('refresh').onclick=async()=>{if($('refresh').disabled)return;requestedAt=Date.now();error=false;refreshButton();try{await island.state.set({...island.state.get(),request:String(requestedAt)});}catch{error=true;}render();};
island.state.subscribe(render);island.settings.subscribe(render);island.onLocaleChange(render);setInterval(refreshButton,1000);render();
