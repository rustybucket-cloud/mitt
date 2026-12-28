const { app, BrowserWindow, ClipboardItem, Menu, Tray, clipboard, desktopCapturer, dialog, globalShortcut, ipcMain, screen, shell, systemPreferences } = require('electron');
const { execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const SHORTCUT = 'Command+Shift+2';
const CARD = { width: 300, height: 220, gap: 12 };

let tray;
let capturing = false;
/** Open previews, oldest first. Each screenshot lives only here, never on disk. */
const shots = new Map(); // BrowserWindow -> PNG Buffer

// ---- Capture ---------------------------------------------------------------

/** Runs the native macOS picker (drag an area, or Space for a window). Resolves to null if cancelled. */
async function pickScreenshot() {
  const file = path.join(app.getPath('temp'), `mitt-${randomUUID()}.png`);
  try {
    const stderr = await new Promise((resolve) => {
      execFile('/usr/sbin/screencapture', ['-i', '-o', '-x', '-t', 'png', file], (error, _out, err) =>
        resolve(err || (error && typeof error.code !== 'number' ? error.message : '')));
    });
    const png = await fs.readFile(file).catch(() => null);
    if (png?.length) return png;
    if (stderr.trim()) throw new Error(stderr.trim());
    return null;
  } finally {
    await fs.rm(file, { force: true });
  }
}

async function capture() {
  if (capturing) return;
  capturing = true;
  try {
    if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') {
      await askForPermission();
      return;
    }
    // Keep our own previews out of the picture.
    for (const win of shots.keys()) win.hide();
    const png = await pickScreenshot();
    for (const win of shots.keys()) win.showInactive();
    if (png) openPreview(png);
  } catch (error) {
    for (const win of shots.keys()) win.showInactive();
    app.focus({ steal: true });
    dialog.showErrorBox('Screenshot failed', error.message);
  } finally {
    capturing = false;
  }
}

async function askForPermission() {
  // Asking for sources is what makes macOS list the app under Screen Recording.
  await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => {});
  app.focus({ steal: true });
  const { response } = await dialog.showMessageBox({
    message: 'Mitt needs Screen Recording access',
    detail: 'Turn on Mitt in System Settings, then quit and reopen it.',
    buttons: ['Open Settings', 'Not Now'],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) {
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
  }
}

// ---- Preview ---------------------------------------------------------------

/** First free spot, stacking up from the bottom-right corner, then leftwards. */
function nextPosition() {
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const stepX = CARD.width + CARD.gap;
  const stepY = CARD.height + CARD.gap;
  const rows = Math.max(1, Math.floor((workArea.height - CARD.gap) / stepY));
  const taken = new Set([...shots.keys()].map((win) => win.getPosition().join()));
  for (let slot = 0; ; slot++) {
    const x = workArea.x + workArea.width - stepX * (Math.floor(slot / rows) + 1);
    const y = workArea.y + workArea.height - stepY * ((slot % rows) + 1);
    if (slot > shots.size || !taken.has([x, y].join())) return { x, y };
  }
}

function openPreview(png) {
  const win = new BrowserWindow({
    ...nextPosition(),
    width: CARD.width,
    height: CARD.height,
    type: 'panel', // takes key presses without pulling you out of the current app
    frame: false,
    resizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#1c1b1f',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  shots.set(win, png);

  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });
  win.on('closed', () => {
    shots.delete(win);
    const next = [...shots.keys()].at(-1);
    if (next) next.focus();
  });
  win.loadFile(path.join(__dirname, 'preview.html'));
}

const senderWindow = (event) => BrowserWindow.fromWebContents(event.sender);

ipcMain.handle('shot:image', (event) => `data:image/png;base64,${shots.get(senderWindow(event)).toString('base64')}`);

ipcMain.on('shot:copy', async (event) => {
  const win = senderWindow(event);
  try {
    const png = new Blob([shots.get(win)], { type: 'image/png' });
    await clipboard.write([new ClipboardItem({ 'image/png': png })]);
    if (!win.isDestroyed()) win.close();
  } catch (error) {
    // Leave the preview open so the screenshot isn't lost.
    dialog.showErrorBox('Copy failed', error.message);
  }
});

ipcMain.on('shot:delete', (event) => senderWindow(event).close());

// ---- App -------------------------------------------------------------------

function trayMenu(shortcutWorks) {
  return Menu.buildFromTemplate([
    { label: 'Take Screenshot', accelerator: shortcutWorks ? SHORTCUT : undefined, click: capture },
    ...(shortcutWorks ? [] : [{ label: '⌘⇧2 is used by another app', enabled: false }]),
    { type: 'separator' },
    {
      label: 'Open at Login',
      type: 'checkbox',
      visible: app.isPackaged,
      checked: app.isPackaged && app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    },
    { label: 'Quit Mitt', role: 'quit' },
  ]);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.dock?.hide();
  app.on('window-all-closed', () => {}); // keep living in the menu bar
  app.on('second-instance', capture);
  app.whenReady().then(() => {
    const shortcutWorks = globalShortcut.register(SHORTCUT, capture);
    tray = new Tray(path.join(__dirname, '../assets/trayTemplate.png'));
    tray.setToolTip('Mitt');
    tray.setContextMenu(trayMenu(shortcutWorks));
  });
}
