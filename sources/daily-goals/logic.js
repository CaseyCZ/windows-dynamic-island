export function today(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}

export function initial(){return {day:today(),goals:[]};}

export function roll(d,day=today()){return d.day===day?d:{day,goals:d.goals.map(g=>({...g,count:0}))};}

export function intervalMin(n){return Number.isInteger(n)&&n>=1&&n<=1439?n:0}

export function change(d,id,delta,day=today(),now=Date.now()){const r=roll(d,day);return {...r,goals:r.goals.map(g=>{if(g.id!==id)return g;const count=Math.max(0,Math.min(g.target,g.count+delta));return {...g,count,...(g.count>=g.target&&count<g.target?{reminderSince:now}:{})}})};}

export function summary(d){const r=roll(d??initial());return r.goals.length?`${r.goals.filter(g=>g.count>=g.target).length}/${r.goals.length}`:null;}

export function reminders(data,prev,now){
  const day=today(new Date(now)),d=roll(data??initial(),day),midnight=new Date(now);midnight.setHours(0,0,0,0);
  const old=prev?.day===day?prev:{day,entries:{},notice:null};
  const entries={}, due=[];
  for(const g of d.goals){
    const minutes=intervalMin(g.reminderMin);
    if(!minutes||g.count>=g.target)continue;
    const since=Math.max(midnight.getTime(),Math.min(now,Number.isFinite(g.reminderSince)?g.reminderSince:midnight.getTime()));
    const key=String(g.id),token=minutes+":"+since, prior=Object.hasOwn(old.entries??{},key)?old.entries[key]:null;
    const last=prior?.token===token&&Number.isFinite(prior.last)&&prior.last>=since&&prior.last<=now?prior.last:since;
    const fire=now-last>=minutes*60000;
    Object.defineProperty(entries,key,{value:{token,last:fire?now:last},enumerable:true,configurable:true,writable:true});
    if(fire)due.push({id:key,name:String(g.name).slice(0,60)});
  }
  const notice=due.length?{at:now,goals:due}:old.notice??null;
  return {state:{day,entries,notice},due};
}
