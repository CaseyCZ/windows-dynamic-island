export async function setupShortcuts(island){
  const $=id=>document.getElementById(id),t=key=>island.t(key);
  let items=[],busy=false,error=false;
  function button(text,action,disabled=false){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=disabled;b.onclick=action;return b;
  }
  function render(){
    const box=$('native-apps'),list=$('exe-choices');box.replaceChildren();list.replaceChildren();
    $('pick-exe').disabled=busy||items.length>=32;
    $('detect-status').textContent=error?t('shortcut-error'):items.length===0?t('shortcut-empty'):'';
    for(const [index,item] of items.entries()){
      const launch=button(item.name,()=>run('launch',{id:item.id}),busy);
      launch.className='exe-launch';
      if(typeof item.icon==='string'&&item.icon.startsWith('data:image/png;base64,')&&item.icon.length<=100000){
        const icon=document.createElement('img');icon.src=item.icon;icon.alt='';icon.decoding='async';icon.className='exe-icon';
        icon.onerror=()=>icon.remove();launch.prepend(icon);
      }
      box.append(launch);
      const row=document.createElement('div');row.className='exe-choice';
      const name=document.createElement('input');name.value=item.name;name.maxLength=80;name.disabled=busy;name.setAttribute('aria-label',t('shortcut-name'));
      const path=document.createElement('small');path.textContent=item.path;path.className='exe-path';
      const save=button(t('shortcut-save'),()=>run('rename',{id:item.id,name:name.value}),busy);
      const up=button('↑',()=>run('move',{id:item.id,direction:-1}),busy||index===0);up.title=t('shortcut-up');up.setAttribute('aria-label',up.title);
      const down=button('↓',()=>run('move',{id:item.id,direction:1}),busy||index===items.length-1);down.title=t('shortcut-down');down.setAttribute('aria-label',down.title);
      const remove=button(t('shortcut-remove'),()=>run('remove',{id:item.id}),busy);
      row.append(name,save,up,down,remove,path);list.append(row);
    }
  }
  async function run(op,options){
    if(busy)return;
    busy=true;error=false;render();
    try{
      items=await island.apps.shortcuts(op,options);
      if(op==='launch'){try{await island.collapse();}catch{}}
    }catch{error=true;}finally{busy=false;render();}
  }
  $('pick-exe').onclick=()=>run('pick');
  island.onLocaleChange(render);
  await run('list');
}
