/* global shot -- exposed by preload.js */

document.getElementById('copy').addEventListener('click', shot.copy);
document.getElementById('delete').addEventListener('click', shot.delete);

document.addEventListener('keydown', (event) => {
  const onButton = event.target instanceof HTMLButtonElement;
  if ((event.key === 'Enter' && !onButton) || (event.metaKey && event.key === 'c')) {
    event.preventDefault();
    shot.copy();
  } else if (event.key === 'Backspace' || event.key === 'Delete' || event.key === 'Escape') {
    event.preventDefault();
    shot.delete();
  }
});

shot.image().then((url) => { document.getElementById('image').src = url; });
