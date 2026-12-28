<img src="assets/icon.svg" width="64" height="64" alt="">

# mitt

A tiny macOS menu bar screenshot tool.

1. Press <kbd>⌘⇧2</kbd> and drag over an area (or press <kbd>Space</kbd> and click a window).
2. In the preview, press <kbd>↩</kbd> or <kbd>⌘C</kbd> to copy it, or <kbd>⌫</kbd> or <kbd>Esc</kbd> to delete it.

Either way the preview closes. Nothing is kept on disk.

## Run

```sh
npm install
npm start       # run from source
npm run build   # make dist/Mitt.app
```

macOS asks for Screen Recording access the first time. With `npm start`, the access
belongs to your terminal instead of Mitt. The app is signed ad hoc, so macOS may ask
again after each rebuild.

To change the shortcut, edit `SHORTCUT` in `src/main.js`.
