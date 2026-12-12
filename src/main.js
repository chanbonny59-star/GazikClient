const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { Client, Authenticator } = require('minecraft-launcher-core');
const { Auth } = require('msmc');
const { fabric } = require('tomate-loaders');

let win;
let currentAuthorization = null;
let currentProfile = null;
let gameProcess = null;
let launching = false;

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}
function log(message) {
  const line = String(message);
  send('launcher-log', line);
}
function makeWindow() {
  win = new BrowserWindow({
    width: 1120, height: 740, minWidth: 900, minHeight: 620,
    backgroundColor: '#09090d',
    title: 'GazikClient',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}
app.whenReady().then(makeWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('open-external', async (_, url) => {
  if (typeof url === 'string' && url.startsWith('https://')) await shell.openExternal(url);
});

ipcMain.handle('login-offline', async (_, username) => {
  const name = String(username || '').trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Error('Nick musi mieć 3–16 znaków: litery, cyfry lub _.');
  currentAuthorization = Authenticator.getAuth(name);
  currentProfile = { name, mode: 'offline' };
  send('profile', currentProfile);
  log(`Profil offline ustawiony: ${name}. Serwery premium nie zaakceptują tego profilu.`);
  return currentProfile;
});

ipcMain.handle('login-microsoft', async () => {
  log('Otwieram logowanie Microsoft...');
  const authManager = new Auth('select_account');
  const xboxManager = await authManager.launch('electron', { width: 520, height: 720, resizable: true });
  const token = await xboxManager.getMinecraft();
  const mcToken = token.mclc();
  if (!mcToken || !token.profile || !token.profile.name) {
    throw new Error('Microsoft nie zwrócił profilu Minecraft. Sprawdź, czy konto ma Minecraft Java Edition.');
  }
  currentAuthorization = mcToken;
  currentProfile = { name: token.profile.name, mode: 'microsoft' };
  send('profile', currentProfile);
  log(`Zalogowano jako ${token.profile.name}.`);
  return currentProfile;
});

ipcMain.handle('launch-game', async (_, settings) => {
  if (launching) throw new Error('Minecraft jest już uruchamiany.');
  if (!currentAuthorization || !currentProfile) throw new Error('Najpierw zaloguj się przez Microsoft albo wybierz profil offline.');
  const ram = Math.max(2, Math.min(8, Number(settings?.ram) || 4));
  const gameDir = path.join(app.getPath('userData'), 'minecraft');
  fs.mkdirSync(gameDir, { recursive: true });
  launching = true;
  send('launch-state', { busy: true, text: 'Przygotowywanie Minecrafta 1.21.4 Fabric...' });
  log(`Przygotowuję Minecraft 1.21.4 + Fabric. RAM: ${ram} GB.`);
  try {
    const fabricConfig = await fabric.getMCLCLaunchConfig({
      gameVersion: '1.21.4',
      rootPath: gameDir
    });
    const launcher = new Client();
    launcher.on('debug', e => log(e));
    launcher.on('data', e => log(e));
    launcher.on('download', e => log(`Pobrano: ${e}`));
    launcher.on('progress', e => {
      if (e && typeof e === 'object') send('launch-progress', e);
    });
    launcher.on('close', code => {
      log(`Minecraft zakończył działanie (kod ${code}).`);
      launching = false;
      gameProcess = null;
      send('launch-state', { busy: false, text: 'Minecraft został zamknięty.' });
    });
    launcher.on('error', e => log(`BŁĄD: ${e?.message || e}`));
    const options = {
      ...fabricConfig,
      authorization: currentAuthorization,
      root: gameDir,
      memory: { min: '2G', max: `${ram}G` },
      window: { width: 1280, height: 720, fullscreen: false }
    };
    gameProcess = await launcher.launch(options);
    log('Polecenie uruchomienia gry zostało przekazane.');
    return { started: true };
  } catch (e) {
    launching = false;
    send('launch-state', { busy: false, text: 'Nie udało się uruchomić gry.' });
    throw new Error(e?.message || String(e));
  }
});
