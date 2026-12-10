await island.ready;
const open = document.getElementById('open');
const status = document.getElementById('status');
const target = 'app:Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe!App';
let message = '';
let busy = false;
function render() {
  document.documentElement.lang = island.locale;
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = island.t(el.dataset.t);
  status.textContent = message ? island.t(message) : '';
  open.disabled = busy;
}
open.addEventListener('click', async () => {
  if (busy) return;
  busy = true;
  message = '';
  render();
  try {
    if (!(await island.apps.launch(target))) message = 'failed';
    else { try { await island.collapse(); } catch {} }
  } catch {
    message = 'failed';
  } finally {
    busy = false;
    render();
  }
});
island.onLocaleChange(render);
render();
