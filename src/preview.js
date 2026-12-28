/* global shot -- exposed by preload.js */

const LINE = 4; // sizes as seen on screen while drawing
const TEXT = 22;
const LEADING = 1.25; // matches line-height in preview.css

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { colorSpace: 'display-p3' }); // keep the screen's full colour range
const photo = new Image();

/** Finished drawings, oldest first, in image pixels. */
const marks = [];
let drawing = null; // the box or line being dragged out
let textbox = null; // the text being typed
let editing = false;
let tool = 'box';
let color = '#ff3b30';

// ---- Painting --------------------------------------------------------------

const painters = {
  box({ from, to, size }) {
    ctx.lineWidth = size;
    ctx.strokeRect(from.x, from.y, to.x - from.x, to.y - from.y);
  },
  pen({ points, size }) {
    const [first, ...rest] = points;
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    // Curve through the midpoints so quick strokes don't look angular.
    rest.forEach((point, i) => {
      const next = rest[i + 1] ?? point;
      ctx.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
    });
    if (!rest.length) ctx.lineTo(first.x + 0.01, first.y); // a dot
    ctx.stroke();
  },
  text({ at, lines, size }) {
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText('x');
    const baseline = (size * LEADING + up - down) / 2;
    lines.forEach((line, i) => ctx.fillText(line, at.x, at.y + baseline + i * size * LEADING));
  },
};

function paint() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(photo, 0, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const mark of drawing ? [...marks, drawing] : marks) {
    ctx.strokeStyle = ctx.fillStyle = mark.color;
    painters[mark.tool](mark);
  }
}

// ---- Drawing ---------------------------------------------------------------

/** Image pixels per on-screen pixel. */
const scale = () => canvas.width / canvas.getBoundingClientRect().width;

function toImage(clientX, clientY) {
  const { left, top } = canvas.getBoundingClientRect();
  return { x: (clientX - left) * scale(), y: (clientY - top) * scale() };
}

canvas.addEventListener('pointerdown', (event) => {
  if (!editing || event.button !== 0) return;
  if (textbox) return finishText();
  if (tool === 'text') return startText(event.clientX, event.clientY);
  const at = toImage(event.clientX, event.clientY);
  canvas.setPointerCapture(event.pointerId);
  drawing = { tool, color, size: LINE * scale(), from: at, to: at, points: [at] };
  paint();
});

canvas.addEventListener('pointermove', (event) => {
  if (!drawing) return;
  drawing.to = toImage(event.clientX, event.clientY);
  drawing.points.push(drawing.to);
  paint();
});

canvas.addEventListener('pointerup', () => {
  if (!drawing) return;
  const { from, to, size } = drawing;
  const stray = drawing.tool === 'box' && Math.hypot(to.x - from.x, to.y - from.y) < size;
  if (!stray) marks.push(drawing);
  drawing = null;
  paint();
});

canvas.addEventListener('pointercancel', () => {
  drawing = null;
  paint();
});

function startText(x, y) {
  textbox = document.createElement('textarea');
  textbox.rows = 1;
  textbox.spellcheck = false;
  textbox.setAttribute('aria-label', 'Text');
  textbox.style.fontSize = `${TEXT}px`;
  textbox.style.color = color;
  document.body.append(textbox);

  // Slide back from the edges as it grows, so nothing gets cut off.
  const place = () => {
    const image = canvas.getBoundingClientRect();
    textbox.style.maxWidth = `${image.width}px`;
    const box = textbox.getBoundingClientRect();
    textbox.style.left = `${Math.max(image.left, Math.min(x, image.right - box.width))}px`;
    textbox.style.top = `${Math.max(image.top, Math.min(y - (TEXT * LEADING) / 2, image.bottom - box.height))}px`;
  };
  textbox.addEventListener('input', place);
  place();
  textbox.focus();
}

function finishText() {
  if (!textbox) return;
  const { left, top } = textbox.getBoundingClientRect();
  if (textbox.value.trim()) {
    marks.push({ tool: 'text', color: textbox.style.color, size: TEXT * scale(), at: toImage(left, top), lines: textbox.value.split('\n') });
  }
  textbox.remove();
  textbox = null;
  paint();
}

// ---- Actions ---------------------------------------------------------------

function setEditing(on) {
  finishText();
  editing = on;
  document.body.classList.toggle('editing', on);
  document.getElementById('card-bar').hidden = on;
  document.getElementById('edit-bar').hidden = !on;
  const size = { width: canvas.width / devicePixelRatio, height: canvas.height / devicePixelRatio };
  canvas.style.setProperty('--actual-width', `${size.width}px`);
  shot.resize(on ? size : null);
}

function pick(next) {
  ({ tool, color } = { tool, color, ...next });
  if (next.tool) finishText();
  if (textbox) textbox.style.color = color;
  for (const button of document.querySelectorAll('[data-tool], [data-color]')) {
    button.setAttribute('aria-pressed', button.dataset.tool === tool || button.dataset.color === color);
  }
  canvas.dataset.tool = tool;
}

const actions = {
  edit: () => setEditing(true),
  done: () => setEditing(false),
  delete: () => shot.delete(),
  undo() {
    finishText();
    marks.pop();
    paint();
  },
  async copy() {
    finishText();
    if (!marks.length) return shot.copy(); // the untouched original
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
    shot.copy(new Uint8Array(await blob.arrayBuffer()));
  },
};

for (const button of document.querySelectorAll('button')) {
  const { action, tool: buttonTool, color: buttonColor } = button.dataset;
  if (buttonColor) button.style.setProperty('--swatch', buttonColor);
  button.addEventListener('click', () => {
    if (action) actions[action]();
    else pick(buttonTool ? { tool: buttonTool } : { color: buttonColor });
  });
}

// Keep the cursor in the text being typed when the mouse is used.
document.addEventListener('mousedown', (event) => { if (event.target !== textbox) event.preventDefault(); });

const cardKeys = { d: actions.edit, Backspace: actions.delete, Delete: actions.delete, Escape: actions.delete };
const editKeys = {
  b: () => pick({ tool: 'box' }),
  d: () => pick({ tool: 'pen' }),
  t: () => pick({ tool: 'text' }),
  Escape: actions.done,
};

function keyAction(event) {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (event.target === textbox) {
    const done = key === 'Escape' || (key === 'Enter' && !event.shiftKey);
    return done && !event.isComposing ? finishText : null;
  }
  if (event.metaKey) {
    if (key === 'c') return actions.copy;
    return key === 'z' && !event.shiftKey && editing ? actions.undo : null;
  }
  if (event.ctrlKey || event.altKey) return null;
  if (key === 'Enter') return event.target instanceof HTMLButtonElement ? null : actions.copy;
  return (editing ? editKeys : cardKeys)[key];
}

document.addEventListener('keydown', (event) => {
  const action = keyAction(event);
  if (!action) return;
  event.preventDefault();
  // Ignoring repeats stops a held Esc from leaving the editor and then deleting the screenshot.
  if (!drawing && (!event.repeat || action === actions.undo)) action();
});

pick({});
shot.image().then(async (url) => {
  photo.src = url;
  await photo.decode();
  canvas.width = photo.naturalWidth;
  canvas.height = photo.naturalHeight;
  paint();
});
