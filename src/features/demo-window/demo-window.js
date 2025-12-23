/** The window that shows how the snow moves to an open dialog. */
export function createDemoWindow({ dialog, opener, onToggle }) {
  opener.addEventListener('click', () => {
    dialog.showModal();
    onToggle();
  });
  dialog.addEventListener('close', onToggle);
}
