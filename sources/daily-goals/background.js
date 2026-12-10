import {initial,summary,reminders} from './logic.js';
await island.ready;
let tail=Promise.resolve();
function refresh(){
  tail=tail.catch(()=>{}).then(async()=>{
    const data=await island.storage.get('data')??initial();
    const previous=await island.storage.get('reminder-schedule');
    const result=reminders(data,previous,Date.now());
    if(JSON.stringify(previous)!==JSON.stringify(result.state))await island.storage.set('reminder-schedule',result.state);
    const text=summary(data),notice=result.state.notice;
    await island.setView('main',{
      ambient:island.settings.get('bubble')&&text?{text,mono:true}:null,
      accent:'#69d6a1',
      activityKey:notice?'goal-reminder:'+notice.at:undefined
    });
    if(result.due.length){
      await island.state.set({...island.state.get(),reminderNotice:notice});
    }
  }).catch(error=>console.warn('Daily Goals reminders',error));
  return tail;
}
island.state.subscribe(refresh);
island.settings.subscribe(refresh);
island.onLocaleChange(refresh);
island.onAlarm(name=>{if(name==='refresh')return refresh();});
const alarms=await island.alarms.list();
if(!alarms.some(a=>a.name==='refresh'&&a.every===60))await island.alarms.create('refresh',{every:60});
await refresh();
