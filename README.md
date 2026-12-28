<img src="assets/icon.svg" width="64" height="64" alt="">

# mitt

A tiny macOS menu bar screenshot tool.

1. Press <kbd>⌘⇧2</kbd> and drag over an area (or press <kbd>Space</kbd> and click a window).
2. In the preview, press <kbd>↩</kbd> or <kbd>⌘C</kbd> to copy it, or <kbd>⌫</kbd> or <kbd>Esc</kbd> to delete it.

To mark it up first, press <kbd>D</kbd>:

| Key | |
| --- | --- |
| <kbd>B</kbd> | Drag out a box |
| <kbd>D</kbd> | Draw freehand |
| <kbd>T</kbd> | Click and type (<kbd>⇧↩</kbd> for a new line, <kbd>↩</kbd> to finish) |
| <kbd>⌘Z</kbd> | Undo |
| <kbd>↩</kbd> | Copy with your drawings |
| <kbd>Esc</kbd> | Back to the small preview, keeping your drawings |

Copying or deleting closes the preview. Nothing is kept on disk.

## Run

```sh
npm install
npm start       # run from source
npm run build   # make dist/Mitt.app
npm run install-app   # build, put it in /Applications and open it
```

macOS asks for Screen Recording access the first time. With `npm start`, the access
belongs to your terminal instead of Mitt. The app is signed ad hoc, so macOS may ask
again after each rebuild.

To change the shortcut, edit `SHORTCUT` in `src/main.js`.
