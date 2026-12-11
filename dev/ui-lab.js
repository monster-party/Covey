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
render();
