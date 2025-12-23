const LONGEST = 14; // letters, the same as maxlength of the field

/** The giant word on the glass repeats the field and always fits the line. */
export function createWord({ word, field, form, onChange, onEmpty }) {
  let fallback = '';

  function fit() {
    word.style.fontSize = '100px';
    const natural = word.firstChild ? measure() : 1;
    const { clientWidth } = word.parentElement;
    const tallest = Math.min(innerHeight * 0.34, 330);
    word.style.fontSize = `${Math.min(tallest, (clientWidth / natural) * 100)}px`;
    onChange();
  }

  function measure() {
    const range = document.createRange();
    range.selectNodeContents(word);
    return range.getBoundingClientRect().width;
  }

  function show() {
    word.textContent = field.value.trim().slice(0, LONGEST) || fallback;
    fit();
  }

  field.addEventListener('input', show);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (field.value.trim()) field.blur();
    else {
      onEmpty();
      field.focus();
    }
  });
  new ResizeObserver(fit).observe(word.parentElement);
  document.fonts.addEventListener('loadingdone', fit);

  return {
    setFallback(text) {
      fallback = text;
      show();
    },
  };
}
