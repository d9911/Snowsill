/** A menu of languages instead of the native list: mouse, touch, arrows, Home, End and Escape. */
export function createMenu({ root, onChoose }) {
  const button = root.querySelector('[aria-haspopup]');
  const list = root.querySelector('[role="menu"]');
  const name = root.querySelector('[data-language-name]');
  const items = [...list.children];

  function open(item = items.find(({ ariaChecked }) => ariaChecked === 'true')) {
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    item.focus();
  }

  function close() {
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }

  button.addEventListener('click', () => (list.hidden ? open() : close()));
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    open();
  });
  list.addEventListener('click', ({ target }) => {
    const item = target.closest('[role="menuitemradio"]');
    if (!item) return;
    close();
    button.focus();
    onChoose(item.value);
  });
  list.addEventListener('keydown', (event) => {
    const place = items.indexOf(document.activeElement);
    const next = { ArrowDown: place + 1, ArrowUp: place - 1, Home: 0, End: -1 }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      items.at(next % items.length).focus();
    } else if (event.key === 'Escape') {
      close();
      button.focus();
    }
  });
  root.addEventListener('focusout', ({ relatedTarget }) => {
    if (!root.contains(relatedTarget)) close();
  });
  document.addEventListener('pointerdown', ({ target }) => {
    if (!root.contains(target)) close();
  });

  return {
    select(value) {
      for (const item of items) item.setAttribute('aria-checked', String(item.value === value));
      name.textContent = items.find((item) => item.value === value).textContent;
    },
  };
}
