export function chatUrl(value){
  if(typeof value!=='string'||value.length>2048)return null;
  try{
    const url=new URL(value.trim());
    if(url.protocol!=='https:'||!['chatgpt.com','chat.openai.com'].includes(url.hostname)||url.username||url.password||url.port)return null;
    url.hostname='chatgpt.com';
    url.search='';url.hash='';
    return url.href;
  }catch{return null;}
}
export function normalize(raw){
  const read=(items,kind)=>Array.isArray(items)?items.filter(x=>x&&typeof x.name==='string'&&typeof x.value==='string').slice(0,40).map(x=>{
    const name=x.name.trim().slice(0,80),value=kind==='links'?chatUrl(x.value):x.value.slice(0,12000);
    return name&&value?.trim()?{name,value}:null;
  }).filter(Boolean):[];
  return {links:read(raw?.links,'links'),prompts:read(raw?.prompts,'prompts')};
}
export function editItem(data,kind,index,name,value){
  if(kind!=='links'&&kind!=='prompts')throw Error('invalid kind');
  const next=normalize(data),items=next[kind];
  const clean=kind==='links'?chatUrl(value):typeof value==='string'?value.trim().slice(0,12000):null;
  name=String(name).trim().slice(0,80);
  if(!name||!clean)throw Error('invalid input');
  if(index===null){
    if(items.length>=40)throw Error('limit');
    items.push({name,value:clean});
  }else{
    if(!Number.isInteger(index)||index<0||index>=items.length)throw Error('index');
    items[index]={name,value:clean};
  }
  return next;
}
export function reorder(data,kind,index,step){
  const next=normalize(data),items=next[kind];
  if(!items||!Number.isInteger(index)||![-1,1].includes(step)||index<0||index>=items.length)return next;
  const to=index+step;
  if(to>=0&&to<items.length)[items[index],items[to]]=[items[to],items[index]];
  return next;
}
