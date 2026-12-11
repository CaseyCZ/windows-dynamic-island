await island.ready;
async function sync(){
  await island.setView('main',island.settings.get('bubble')?{icon:'icon.svg',ambient:{icon:'icon.svg'}}:null);
}
island.settings.subscribe(()=>{void sync();});await sync();
