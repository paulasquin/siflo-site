// Brand guidelines page (/charte/): the language, and a colour code copied on click. French static copy lives in
// charte/index.html, its English in charte-strings.js.
import { registerStrings, applyStatic, t } from './kit/i18n.js';
import { CHARTE_STRINGS } from './charte-strings.js';

registerStrings(CHARTE_STRINGS);
applyStatic();

document.querySelectorAll('.hex').forEach((b) => b.addEventListener('click', async () => {
  await navigator.clipboard.writeText(b.dataset.copy);
  b.textContent = t('copied');
  setTimeout(() => { b.textContent = b.dataset.copy; }, 1200);
}));
