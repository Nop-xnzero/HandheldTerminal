const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const MqttService = require('./services/MqttService');
const UartService = require('./services/UartService');

// Windows 安装器启动阶段（Squirrel）不进入业务流程。
if (require('electron-squirrel-startup')) {
  app.quit();
}

// 为 Linux/ARM 设备开启一些 GPU 相关优化开关。
app.commandLine.appendSwitch('enable-gpu-rasterization'); 
app.commandLine.appendSwitch('enable-zero-copy'); 
app.commandLine.appendSwitch('ignore-gpu-blocklist'); 

let mainWindow;
let mqttService;
let uartService;
let uartShutdownPromise = null;
const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shutdownUartOnce = async () => {
  if (!uartService) return;
  if (!uartShutdownPromise) {
    uartShutdownPromise = uartService.shutdown();
  }
  await uartShutdownPromise;
};

ipcMain.handle('app-restart', async () => {
  try {
    await shutdownUartOnce();
    app.relaunch({
      execPath: process.execPath,
      args: process.argv.slice(1),
    });
    setTimeout(() => {
      app.quit();
    }, 0);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      message: error?.message || String(error),
    };
  }
});

ipcMain.handle('app-toggle-fullscreen', async (event) => {
  try {
    const senderWin = BrowserWindow.fromWebContents(event.sender);
    const win = senderWin || mainWindow;
    if (!win || win.isDestroyed?.()) {
      return { success: false, message: 'window is not available' };
    }

    if (typeof win.setFullScreenable === 'function') {
      win.setFullScreenable(true);
    }

    const current = win.isFullScreen();
    const next = !current;
    win.setFullScreen(next);
    await waitMs(40);

    if (win.isFullScreen() !== next) {
      win.setFullScreen(next);
      await waitMs(40);
    }

    return {
      success: true,
      isFullScreen: win.isFullScreen(),
    };
  } catch (error) {
    return {
      success: false,
      message: error?.message || String(error),
    };
  }
});

function createWindow() {
  // 主窗口只负责加载前端页面，业务通信通过 preload + IPC。
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    fullscreen: true,
    webPreferences: {
      // preload 是渲染层可访问系统能力的唯一入口。
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false 
    },
  });

  // 主进程服务：MQTT 网关 + UART 后台服务。
  mqttService = new MqttService(ipcMain, mainWindow.webContents);
  uartService = new UartService(ipcMain, mainWindow.webContents, {
    userDataPath: app.getPath('userData'),
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    // 开发态走 Vite HMR。
    mainWindow.loadURL('http://localhost:5173');
    // mainWindow.webContents.openDevTools(); 
  } else {
    // 生产态加载打包后的静态页面。
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  // Electron ready 后再创建窗口，避免 API 未就绪。
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // 非 macOS 平台关闭最后一个窗口时直接退出。
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  await shutdownUartOnce();
});


