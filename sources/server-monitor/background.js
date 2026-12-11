await island.ready;
const keys=['target1','target2','target3'];
const targets=()=>keys.map(key=>({key,url:String(island.settings.get(key)||'').trim()})).filter(x=>x.url);
const signature=()=>JSON.stringify(targets());
const interval=()=>Math.max(2,Math.min(60,Number(island.settings.get('interval'))||5))*60;
let busy=false,queued=false,seenRequest=null,lastSignature=null;
async function bubble(rows){
  const good=rows.filter(r=>r.status>=200&&r.status<300).length;
  await island.setView('main',island.settings.get('bubble')&&rows.length?{icon:'icon.svg',ambient:{text:good+'/'+rows.length,mono:true,color:good===rows.length?'#69d6a1':'#ff8585'}}:null);
}
async function schedule(){
  const every=interval(),alarms=await island.alarms.list();
  if(!alarms.some(a=>a.name==='refresh'&&a.every===every))await island.alarms.create('refresh',{every});
}
async function refresh(force=false){
  if(busy){queued=true;return;}
  busy=true;
  try{
    await schedule();
    const list=targets(),sig=JSON.stringify(list),prev=island.state.get()||{};
    if(!force&&prev.signature===sig&&prev.checkedAt&&Date.now()-prev.checkedAt<interval()*1000){
      await bubble(prev.rows||[]);return;
    }
    lastSignature=sig;
    await island.state.set({signature:sig,rows:prev.signature===sig?prev.rows||[]:[],checkedAt:prev.checkedAt||0,checking:true});
    const rows=await Promise.all(list.map(async item=>{
      try{const res=await island.net.probe(item.key);return {...item,status:res.status,elapsedMs:res.elapsedMs};}
      catch{return {...item,status:null,elapsedMs:null};}
    }));
    if(signature()!==sig){queued=true;return;}
    await island.state.set({signature:sig,rows,checkedAt:Date.now(),checking:false});
    await bubble(rows);
  }catch(error){console.warn('server monitor',error);await island.state.set({signature:signature(),rows:[],checking:false,checkedAt:Date.now(),error:true}).catch(()=>{});}
  finally{busy=false;if(queued){queued=false;void refresh(false);}}
}
island.settings.subscribe(()=>{void refresh(false);});
island.onAlarm(name=>{if(name==='refresh')void refresh(true);});
island.state.subscribe(s=>{
  if(s?.request&&s.request!==seenRequest){seenRequest=s.request;void refresh(true);}
});
await refresh(!!island.state.get()?.request);
