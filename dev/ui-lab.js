const themeSelect = document.querySelector('#lab-theme');
const textSizeSelect = document.querySelector('#lab-text-size');
const modes = [...document.querySelectorAll('[data-mode]')];
const themes = Object.entries(window.GT.T);
for (const [id, theme] of themes) {
  const option = document.createElement('option');
  option.value = id;
  option.textContent = theme.n;
  themeSelect.append(option);
}

let palette = 'sand';
let mode = 'light';
let textSize = Object.entries(window.GT.TX).find(([, pixels]) => `${pixels}px` === document.documentElement.style.fontSize)?.[0] || 'md';
function render() {
  window.GT.apply(palette, mode);
  window.GT.setText(textSize);
  document.body.dataset.ambientTheme = document.documentElement.dataset.ambientTheme;
  document.body.dataset.ambientMode = mode;
  themeSelect.value = palette;
  textSizeSelect.value = textSize;
  for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
}
themeSelect.addEventListener('change', () => { palette = themeSelect.value; render(); });
textSizeSelect.addEventListener('change', () => { textSize = textSizeSelect.value; render(); });
for (const button of modes) button.addEventListener('click', () => { mode = button.dataset.mode; render(); });
document.querySelector('#lab-reset').addEventListener('click', () => { palette = 'sand'; mode = 'light'; textSize = 'md'; render(); });
for (const tab of document.querySelectorAll('[role="tab"]')) {
  tab.addEventListener('click', () => {
    for (const peer of document.querySelectorAll('[role="tab"]')) peer.setAttribute('aria-selected', String(peer === tab));
  });
}
for (const choice of document.querySelectorAll('.settings-choice')) {
  choice.addEventListener('click', () => choice.setAttribute('aria-pressed', String(choice.getAttribute('aria-pressed') !== 'true')));
}
let activeToast = 'overdue';
const extraToastSource = document.querySelector('[data-lab-toast-preview="overdue"]');
for (const [assignee, title] of [
  ['Lauren', 'Clean pantry'],
  ['Luca', 'Bring swim bag'],
  ['Nico', 'Finish reading'],
]) {
  const extra = extraToastSource.cloneNode(true);
  extra.dataset.labToastPreview = 'extra';
  extra.querySelector('strong').textContent = `${assignee}'s task is overdue`;
  extra.querySelector('small').textContent = title;
  extra.hidden = true;
  extraToastSource.parentElement.append(extra);
}
const toastPreviews = [...document.querySelectorAll('[data-lab-toast-preview]')];
const toastStatus = document.querySelector('#lab-toast-status');
function refreshLabToastStack() {
  const visible = toastPreviews.filter((preview) => !preview.hidden);
  visible.forEach((preview, index) => {
    const depth = visible.length - index - 1;
    preview.style.setProperty('--toast-scale', String(1 - Math.min(depth, 5) * .03));
    preview.style.setProperty('--toast-opacity', String(Math.max(.55, 1 - depth * .1)));
    preview.style.zIndex = String(index + 1);
    preview.classList.toggle('is-behind', depth > 0);
  });
}
function showLabToast(name) {
  activeToast = name;
  document.querySelector('.lab-toast-stage').classList.toggle('is-stacked', name === 'stacked');
  for (const button of document.querySelectorAll('[data-lab-toast]'))
    button.setAttribute('aria-pressed', String(button.dataset.labToast === name));
  for (const preview of toastPreviews)
    preview.hidden = name !== 'stacked' && preview.dataset.labToastPreview !== name;
  refreshLabToastStack();
  toastStatus.textContent = 'Use the buttons to inspect each toast.';
}
for (const button of document.querySelectorAll('[data-lab-toast]'))
  button.addEventListener('click', () => showLabToast(button.dataset.labToast));
for (const button of document.querySelectorAll('[data-lab-toast-action]')) {
  button.addEventListener('click', () => {
    toastStatus.textContent = `${button.dataset.labToastAction} previewed. Select a toast preview to show it again.`;
    button.closest('[data-lab-toast-preview]').hidden = true;
    refreshLabToastStack();
  });
}
render();
