// OL Budget — coque Windows sécurisée (pas de Node dans la page, sandbox, protocole privé, aucune navigation externe)
const { app, BrowserWindow, protocol, net, session, Menu, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

// Version portable : les données restent à côté de l'exécutable
const fs = require('fs');
const exeDir = path.dirname(process.execPath);
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR || (fs.existsSync(path.join(exeDir, 'portable.txt')) ? exeDir : null);
if (portableDir) app.setPath('userData', path.join(portableDir, 'OL Budget - donnees'));

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();

const ROOT = path.join(__dirname, '..', 'dist');

function createWindow() {
  const win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 980, minHeight: 640, show: false,
    backgroundColor: '#f6f2ea', title: 'OL Budget', autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      devTools: !app.isPackaged, spellcheck: false,
    },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://ol-budget/')) e.preventDefault(); });
  win.loadURL('app://ol-budget/index.html');
  if (process.env.OLB_SHOT && !app.isPackaged) win.webContents.once('did-finish-load', () => setTimeout(async () => {
    fs.writeFileSync(process.env.OLB_SHOT, (await win.webContents.capturePage()).toPNG()); app.quit();
  }, 2500));
}

app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('com.leonolivier.olbudget');
  Menu.setApplicationMenu(null);
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const p = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
    if (!p.startsWith(ROOT)) return new Response('Interdit', { status: 403 });
    return net.fetch(pathToFileURL(p).toString());
  });
  // aucune requête réseau sortante, aucune permission (caméra, micro, géoloc…)
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(app|blob|data|devtools):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'notifications'));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => perm === 'notifications');
  createWindow();
});
app.on('window-all-closed', () => app.quit());
app.on('web-contents-created', (_e, wc) => wc.on('will-attach-webview', (ev) => ev.preventDefault()));
