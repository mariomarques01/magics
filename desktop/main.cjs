// Aplicativo de computador (Steam). O jogo é o mesmo da web, servido por um protocolo próprio.
const { app, BrowserWindow, ipcMain, net, protocol, session, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');

const ROOT = app.isPackaged ? path.join(process.resourcesPath, 'jogo') : path.join(__dirname, '..', 'dist');
const { appId } = require('./steam.json'); // número recebido no Steamworks; null = roda sem Steam
let steam = null;
if (appId) try { const sw = require('steamworks.js'); if (sw.restartAppIfNecessary(appId)) app.exit(); steam = sw.init(appId); sw.electronEnableSteamOverlay(); } catch (e) { console.warn('Steam indisponível:', e.message); }

protocol.registerSchemesAsPrivileged([{ scheme: 'magics', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let win;
app.whenReady().then(() => {
  protocol.handle('magics', (req) => {
    const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file === ROOT || file.endsWith(path.sep) ? path.join(ROOT, 'index.html') : file).toString());
  });
  session.defaultSession.setPermissionRequestHandler((_, what, done) => done(what === 'clipboard-sanitized-write' || what === 'fullscreen'));
  win = new BrowserWindow({ width: 1280, height: 800, minWidth: 640, minHeight: 400, backgroundColor: '#0b0d1c', autoHideMenuBar: true, show: false, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.removeMenu(); win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('magics://jogo/')) e.preventDefault(); });
  win.loadURL('magics://jogo/index.html');
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

// progresso em arquivo: é este que o Steam Cloud (Auto-Cloud) sincroniza entre computadores
const FILE = () => path.join(app.getPath('userData'), 'progresso.json');
ipcMain.handle('load', () => { try { return fs.readFileSync(FILE(), 'utf8'); } catch { return null; } });
ipcMain.handle('save', (_, t) => { if (typeof t !== 'string' || t.length > 1e6) return; const f = FILE(); fs.writeFileSync(f + '.tmp', t); fs.renameSync(f + '.tmp', f); });
ipcMain.handle('achieve', (_, ids) => { if (steam && Array.isArray(ids)) for (const id of ids) if (/^[A-Z0-9_]{1,40}$/.test(id) && !steam.achievement.isActivated(id)) steam.achievement.activate(id); });
ipcMain.handle('fullscreen', () => win.setFullScreen(!win.isFullScreen()));
ipcMain.handle('quit', () => app.quit());
