const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');
const mobile = matchMedia('(max-width: 50rem)');
function showMenu(open) {
  menu.hidden = !mobile.matches;
  menu.setAttribute('aria-expanded', String(open));
  navigation.hidden = mobile.matches && !open;
}
showMenu(false);
mobile.addEventListener('change', () => showMenu(false));
menu.addEventListener('click', () => showMenu(navigation.hidden));
navigation.addEventListener('click', () => showMenu(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && mobile.matches && !navigation.hidden) {
    showMenu(false);
    menu.focus();
  }
});

// Keep links into the original guide working after the launch page moves in.
if (
  !location.pathname.endsWith('guide.html') &&
  ['#phase0', '#agents', '#conflicts', '#stages', '#languages'].includes(location.hash)
) {
  location.replace('guide.html' + location.hash);
}

for (const group of document.querySelectorAll('[role="tablist"]')) {
  const buttons = [...group.querySelectorAll('button')];
  function select(current) {
    for (const button of buttons) {
      const chosen = button === current;
      button.setAttribute('aria-selected', String(chosen));
      button.tabIndex = chosen ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !chosen;
    }
  }
  group.hidden = false;
  for (const button of buttons) button.addEventListener('click', () => select(button));
  select(buttons.find((button) => button.getAttribute('aria-selected') === 'true'));
  group.addEventListener('keydown', (event) => {
    const index = buttons.indexOf(event.target);
    const last = buttons.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(buttons[next]);
    buttons[next].focus();
  });
}

for (const button of document.querySelectorAll('.copy')) {
  const source = button.previousElementSibling;
  const label = button.textContent;
  button.hidden = false;
  button.setAttribute('aria-live', 'polite');
  let timer;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(source.innerText.trim());
      button.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      button.textContent = 'Selected for manual copy';
    }
    timer = setTimeout(() => {
      button.textContent = label;
    }, 2500);
  });
}
