// ═══════════════════════════════════════════════════════════════
// BladeRunner 42 — proceso principal de Electron
// Creado por davgalle
// ═══════════════════════════════════════════════════════════════
'use strict';
const { app, BrowserWindow, protocol, net, ipcMain, dialog, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');
const os = require('os');

// ─── Argumentos de línea de comandos ───
//   bladerunner42 --screensaver        salvapantallas a pantalla completa
//   bladerunner42 --esper <foto>       abre una foto en ESPER
function parseCli(argv) {
  const out = { screensaver: argv.includes('--screensaver'), esper: null };
  const i = argv.indexOf('--esper');
  if (i >= 0 && argv[i + 1]) out.esper = path.resolve(argv[i + 1]);
  const eq = argv.find((a) => a.startsWith('--esper='));
  if (eq) out.esper = path.resolve(eq.slice(8));
  return out;
}
const CLI = parseCli(process.argv);

// La intro arranca con música sin esperar un clic
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// br42://app/...   → archivos de la aplicación
// br42://media/... → fotos y vídeos que carga el usuario (en su carpeta de datos)
// Un único origen evita que los canvas queden "contaminados" al usar fotos propias.
protocol.registerSchemesAsPrivileged([
  { scheme: 'br42', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

const APP_DIR = path.join(__dirname, 'app');
const mediaDir = () => path.join(app.getPath('userData'), 'media');

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'];
const VIDEO_EXT = ['mp4', 'webm', 'mov', 'mkv', 'ogv', 'm4v'];

function resolveUrl(urlStr) {
  const u = new URL(urlStr);
  const base = u.host === 'app' ? APP_DIR : u.host === 'media' ? mediaDir() : null;
  if (!base) return null;
  const full = path.normalize(path.join(base, decodeURIComponent(u.pathname)));
  return full.startsWith(base) ? full : null;
}

function typeOf(file) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  return null;
}

// Copia un archivo del usuario a su carpeta de medios y devuelve su URL br42://
function importFile(src, moduleName) {
  const type = typeOf(src);
  if (!type) throw new Error('Formato no soportado');
  const safeModule = String(moduleName || 'misc').replace(/[^a-z0-9_-]/gi, '');
  const dir = path.join(mediaDir(), safeModule);
  fs.mkdirSync(dir, { recursive: true });
  const base = path.basename(src).replace(/[^\w.\-]+/g, '_');
  const name = `${Date.now()}-${base}`;
  fs.copyFileSync(src, path.join(dir, name));
  return { url: `br42://media/${safeModule}/${encodeURIComponent(name)}`, name: path.basename(src), type };
}

let mainWin = null;

function sendEsper(win, file) {
  try {
    const item = importFile(file, 'esper');
    const go = () => win.webContents.send('cli:esper', { ...item, module: 'esper', added: Date.now() });
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load', () => setTimeout(go, 300)); else go();
    if (win.isMinimized()) win.restore();
    win.focus();
  } catch (err) { console.error('esper:', err.message); }
}

function createScreensaver() {
  const win = new BrowserWindow({
    fullscreen: true, frame: false, kiosk: true, alwaysOnTop: true,
    backgroundColor: '#000000', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  win.loadURL('br42://app/index.html#screensaver');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 950,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    title: 'BladeRunner 42',
    icon: path.join(APP_DIR, 'assets', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  });
  win.removeMenu();
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadURL('br42://app/index.html' + (CLI.esper ? '#esper' : ''));
  mainWin = win;
  if (CLI.esper) sendEsper(win, CLI.esper);

  // Los enlaces externos se abren en el navegador del sistema, nunca dentro de la app
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('br42://')) e.preventDefault(); });

  // F11 pantalla completa · Ctrl+Q salir · Ctrl+Shift+I herramientas
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.control && input.key.toLowerCase() === 'q') app.quit();
    if (input.control && input.shift && input.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
}

app.whenReady().then(() => {
  fs.mkdirSync(mediaDir(), { recursive: true });

  protocol.handle('br42', (req) => {
    const file = resolveUrl(req.url);
    if (!file || !fs.existsSync(file)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  // Webcam para el Vid-Phon: solo se concede la cámara a la propia app
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    const own = (details.requestingUrl || '').startsWith('br42://');
    cb(own && ['media', 'fullscreen'].includes(permission));
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => origin.startsWith('br42://') && permission === 'media');

  ipcMain.handle('media:pick', async (e, { module, kind }) => {
    const exts = kind === 'image' ? IMAGE_EXT : kind === 'video' ? VIDEO_EXT : IMAGE_EXT.concat(VIDEO_EXT);
    const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
      title: 'BladeRunner 42 // Cargar archivo',
      properties: ['openFile'],
      filters: [{ name: kind === 'image' ? 'Imágenes' : kind === 'video' ? 'Vídeos' : 'Fotos y vídeos', extensions: exts }]
    });
    if (res.canceled || !res.filePaths.length) return null;
    return importFile(res.filePaths[0], module);
  });

  ipcMain.handle('media:import', (e, { filePath, module }) => {
    try { return importFile(filePath, module); } catch (err) { return { error: err.message }; }
  });

  ipcMain.handle('media:remove', (e, url) => {
    const file = resolveUrl(url);
    if (file && file.startsWith(mediaDir()) && fs.existsSync(file)) fs.unlinkSync(file);
    return true;
  });

  ipcMain.handle('media:open-folder', () => shell.openPath(mediaDir()));
  ipcMain.handle('app:info', () => ({ version: app.getVersion(), mediaDir: mediaDir(), platform: process.platform }));
  ipcMain.handle('win:fullscreen', (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    win.setFullScreen(!win.isFullScreen());
    return win.isFullScreen();
  });
  ipcMain.handle('app:quit', () => app.quit());

  // ─── Filtro CRT de pantalla completa: la extensión vigila este archivo ───
  const crtPath = () => path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'bladerunner42', 'crt.json');
  ipcMain.handle('crt:get', () => {
    try { return JSON.parse(fs.readFileSync(crtPath(), 'utf8')); } catch (e) { return null; }
  });
  ipcMain.handle('crt:set', (e, patch) => {
    const allowed = ['enabled', 'animated', 'scanlines', 'mask', 'vignette', 'noise', 'flicker', 'tint', 'color', 'aberration', 'curvature', 'glow'];
    let cfg = {};
    try { cfg = JSON.parse(fs.readFileSync(crtPath(), 'utf8')); } catch (err) { /* nuevo */ }
    for (const k of allowed) if (patch && k in patch) cfg[k] = patch[k];
    fs.mkdirSync(path.dirname(crtPath()), { recursive: true });
    const tmp = crtPath() + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
    fs.renameSync(tmp, crtPath());
    return cfg;
  });

  // ─── SYSTEM SKIN: ejecuta br42-skin.sh y envía su salida a la pantalla ───
  const skinSrc = () => (app.isPackaged ? path.join(process.resourcesPath, 'system-skin') : path.join(__dirname, 'system-skin'));
  // Se copia a la carpeta del usuario: root (pkexec) no puede leer dentro de un AppImage montado
  const skinDir = () => path.join(app.getPath('userData'), 'system-skin');
  function prepareSkin() {
    const dst = skinDir();
    fs.rmSync(dst, { recursive: true, force: true });
    fs.cpSync(skinSrc(), dst, { recursive: true });
    const chmodX = (f) => { try { fs.chmodSync(f, 0o755); } catch (e) { /* */ } };
    chmodX(path.join(dst, 'br42-skin.sh'));
    const binDir = path.join(dst, 'assets', 'shell', 'bin');
    if (fs.existsSync(binDir)) fs.readdirSync(binDir).forEach((f) => chmodX(path.join(binDir, f)));
    return dst;
  }
  let skinProc = null;
  ipcMain.handle('skin:status', () => new Promise((resolve) => {
    try {
      const dir = prepareSkin();
      const p = spawn('/bin/bash', [path.join(dir, 'br42-skin.sh'), 'status', '--json']);
      let out = '';
      p.stdout.on('data', (d) => { out += d; });
      p.on('close', () => { try { resolve(JSON.parse(out.trim().split('\n').pop())); } catch (e) { resolve(null); } });
      p.on('error', () => resolve(null));
    } catch (e) { resolve(null); }
  }));
  ipcMain.handle('skin:run', (e, { action, dryRun, showGrubMenu }) => {
    if (skinProc) return { error: 'Ya hay una operación en curso' };
    if (!['mode-on', 'mode-off', 'uninstall'].includes(action)) return { error: 'Acción no válida' };
    const dir = prepareSkin();
    const args = [path.join(dir, 'br42-skin.sh'), action, '--yes', '--root-helper=pkexec'];
    if (dryRun) args.push('--dry-run');
    if (showGrubMenu) args.push('--show-grub-menu');
    skinProc = spawn('/bin/bash', args, { env: { ...process.env, BR42_FORCE_COLOR: '' } });
    const send = (chunk) => { if (!e.sender.isDestroyed()) e.sender.send('skin:log', chunk.toString()); };
    skinProc.stdout.on('data', send);
    skinProc.stderr.on('data', send);
    skinProc.on('close', (code) => { skinProc = null; if (!e.sender.isDestroyed()) e.sender.send('skin:done', code); });
    skinProc.on('error', (err) => { skinProc = null; send('ERROR: ' + err.message + '\n'); if (!e.sender.isDestroyed()) e.sender.send('skin:done', 1); });
    return { ok: true, user: os.userInfo().username };
  });

  if (CLI.screensaver) { createScreensaver(); return; }
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => app.quit());

// Una sola ventana principal: «esper foto.jpg» con la app abierta reutiliza la ventana
if (!CLI.screensaver) {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
  } else {
    app.on('second-instance', (e, argv) => {
      const cli = parseCli(argv);
      if (cli.screensaver) return;
      if (mainWin) {
        if (cli.esper) sendEsper(mainWin, cli.esper);
        else { if (mainWin.isMinimized()) mainWin.restore(); mainWin.focus(); }
      }
    });
  }
}
