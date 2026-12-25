import { app, BrowserWindow, Menu, screen, shell } from 'electron';
import { fileURLToPath } from 'node:url';

const page = fileURLToPath(new URL('../www/index.html', import.meta.url));

function open() {
  const height = Math.min(900, screen.getPrimaryDisplay().workAreaSize.height - 60);
  const win = new BrowserWindow({
    width: Math.round(height * 0.56), height, minWidth: 300, minHeight: 500,
    useContentSize: true, autoHideMenuBar: true, backgroundColor: '#17110f', title: 'LCycle',
    icon: fileURLToPath(new URL('./icon.png', import.meta.url)),
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });
  // Links open in the user's browser, never in a window of the game.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadFile(page);
}

// The default menu's shortcuts (reload, zoom) get in the way; macOS still needs one for Quit.
if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
app.whenReady().then(() => {
  open();
  app.on('activate', () => BrowserWindow.getAllWindows().length || open());
});
app.on('window-all-closed', () => app.quit());
