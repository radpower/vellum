const { app, BrowserWindow, dialog, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const { spawn } = require("node:child_process");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const fs = require("node:fs");

let mainWindow = null;
let serverProcess = null;
let updateCheckInterval = null;
let serverStderr = "";
let serverExitError = null;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      const port = typeof address === "object" && address ? address.port : 3000;
      srv.close(() => resolve(port));
    });
  });
}

function loadPublicEnv(standaloneDir) {
  const envPath = path.join(standaloneDir, ".env");
  const loaded = {};
  if (!fs.existsSync(envPath)) {
    return loaded;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key.startsWith("NEXT_PUBLIC_")) {
      loaded[key] = value;
    }
  }
  return loaded;
}

function waitForServer(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      if (serverExitError) {
        reject(serverExitError);
        return;
      }

      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (serverExitError) {
          reject(serverExitError);
          return;
        }
        if (Date.now() - startedAt > timeoutMs) {
          const details = serverStderr.trim().slice(-600);
          reject(
            new Error(
              `Tempo limite excedido ao iniciar o servidor local do Vellum.${details ? `\n\n${details}` : ""}`
            )
          );
          return;
        }
        setTimeout(check, 250);
      });
      req.setTimeout(2000, () => {
        req.destroy();
      });
    };
    check();
  });
}

function resolveStandaloneDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "standalone");
  }
  return path.join(__dirname, "..", ".next", "standalone");
}

async function startEmbeddedServer() {
  const standaloneDir = resolveStandaloneDir();
  const serverEntry = path.join(standaloneDir, "server.js");

  if (!fs.existsSync(serverEntry)) {
    throw new Error(
      `Servidor standalone não encontrado em ${serverEntry}. Execute "npm run desktop:build" primeiro.`
    );
  }

  serverStderr = "";
  serverExitError = null;

  const port = await getFreePort();
  const url = `http://127.0.0.1:${port}`;
  const publicEnv = loadPublicEnv(standaloneDir);

  serverProcess = spawn(process.execPath, [serverEntry], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      ...publicEnv,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
    },
    stdio: "pipe",
  });

  serverProcess.stderr.on("data", (chunk) => {
    const text = chunk.toString();
    serverStderr = (serverStderr + text).slice(-4000);
    console.error("[vellum-server]", text);
  });

  serverProcess.on("error", (err) => {
    serverExitError = new Error(
      `Falha ao iniciar o processo do servidor interno: ${err.message}`
    );
  });

  serverProcess.on("exit", (code) => {
    if (!app.isQuitting && code !== null && code !== 0) {
      const details = serverStderr.trim().slice(-600);
      serverExitError = new Error(
        `O servidor interno terminou inesperadamente (código ${code}).${details ? `\n\n${details}` : ""}`
      );
      console.error(`[vellum-server] terminou com código ${code}`);
    }
    serverProcess = null;
  });

  await waitForServer(url);
  return url;
}

function stopEmbeddedServer() {
  if (serverProcess) {
    try {
      serverProcess.kill();
    } catch {
      // Ignore cleanup errors on exit
    }
    serverProcess = null;
  }
}

function setupAutoUpdater() {
  if (!app.isPackaged) {
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("update-downloaded", async (info) => {
    const { response } = await dialog.showMessageBox(mainWindow ?? undefined, {
      type: "info",
      title: "Atualização do Vellum disponível",
      message: `A versão ${info.version} foi transferida e está pronta a instalar.`,
      detail:
        "Pretende reiniciar o Vellum agora para aplicar a atualização? Caso contrário, será instalada automaticamente quando fechar a aplicação.",
      buttons: ["Reiniciar e atualizar", "Mais tarde"],
      defaultId: 0,
      cancelId: 1,
    });

    if (response === 0) {
      app.isQuitting = true;
      stopEmbeddedServer();
      autoUpdater.quitAndInstall();
    }
  });

  autoUpdater.on("error", (err) => {
    console.error("[vellum-updater]", err?.message ?? err);
  });

  const checkForUpdates = () => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.error("[vellum-updater] check failed:", err?.message ?? err);
    });
  };

  setTimeout(checkForUpdates, 5000);
  updateCheckInterval = setInterval(checkForUpdates, 30 * 60 * 1000);
}

async function createWindow() {
  const url = await startEmbeddedServer();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    title: "Vellum",
    backgroundColor: "#09090b",
    autoHideMenuBar: true,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    if (targetUrl.startsWith("https://") || targetUrl.startsWith("http://")) {
      if (!targetUrl.startsWith(url)) {
        shell.openExternal(targetUrl);
        return { action: "deny" };
      }
    }
    return { action: "allow" };
  });

  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    if (!targetUrl.startsWith(url) && /^https?:\/\//i.test(targetUrl)) {
      event.preventDefault();
      shell.openExternal(targetUrl);
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(url);
  mainWindow.show();
  setupAutoUpdater();
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      await createWindow();
    } catch (error) {
      dialog.showErrorBox(
        "Erro ao iniciar o Vellum",
        error instanceof Error ? error.message : String(error)
      );
      app.quit();
    }
  });

  app.on("before-quit", () => {
    app.isQuitting = true;
    if (updateCheckInterval) {
      clearInterval(updateCheckInterval);
      updateCheckInterval = null;
    }
    stopEmbeddedServer();
  });

  app.on("window-all-closed", () => {
    stopEmbeddedServer();
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
