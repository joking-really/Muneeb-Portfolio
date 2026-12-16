const filters = document.querySelector('.filters');
const input = filters.querySelector('input');
const status = filters.querySelector('select');
const output = filters.querySelector('output');
const rows = Array.from(document.querySelectorAll('.catalog article'));
const params = new URLSearchParams(location.search);
input.value = params.get('q') || '';
status.value = params.get('status') || '';
if (status.selectedIndex < 0) status.selectedIndex = 0;
function filter() {
  const words = input.value.toLowerCase().trim().split(/\s+/);
  let count = 0;
  for (const row of rows) {
    row.hidden = Boolean(status.value && status.value !== row.dataset.status)
      || !words.every(word => row.dataset.key.includes(word));
    if (!row.hidden) count++;
  }
  output.textContent = count ? count + (count === 1 ? ' project' : ' projects') : 'No matches';
  const url = new URL(location.href);
  for (const [key,value] of [['q',input.value.trim()],['status',status.value]]) {
    if (value) url.searchParams.set(key,value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null,'',url);
}
filters.hidden = false;
input.addEventListener('input',filter);
status.addEventListener('change',filter);
filter();
