import { app, BrowserWindow, ipcMain, Menu, nativeImage, session, type WebContents } from "electron";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  API_URL_FILTERS,
  APPS,
  CERTIFICATE_PINS,
  IDENTITY_BASE_URL,
  allowedOrigins,
  appById,
  type ShellApp,
} from "./catalog";
import { certCallbackCode, decideCertificate, isNavigationAllowed } from "./security";
import { defaultShellBindingOptions, installShellBindingOnPartition } from "./shell-binding";

const selfTest = process.env.CORIS_SELFTEST === "1";
const launcherFile = pathToFileURL(path.join(__dirname, "../renderer/index.html")).href;
const appIcon = nativeImage.createFromPath(path.join(__dirname, "../renderer/mark.png"));
const windows = new Map<string, BrowserWindow>();
const boundPartitions = new Set<string>();
let launcher: BrowserWindow | null = null;

if (selfTest) {
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch("disable-gpu");
}

function guard(contents: WebContents, origins: readonly string[]): void {
  const block = (event: { preventDefault: () => void }, url: string) => {
    if (!isNavigationAllowed(url, origins)) event.preventDefault();
  };
  contents.on("will-navigate", block);
  contents.on("will-redirect", block);
  contents.setWindowOpenHandler(({ url }) => {
    if (isNavigationAllowed(url, origins)) contents.loadURL(url);
    return { action: "deny" };
  });
}

function protectSession(partition: string): void {
  const ses = session.fromPartition(partition);
  const ua = ses.getUserAgent();
  if (!ua.includes("FortexiBrowser/")) {
    ses.setUserAgent(`${ua} FortexiBrowser/0.1.0`);
  }
  ses.setCertificateVerifyProc((request, callback) => {
    const decision = decideCertificate(request.hostname, request.certificate.fingerprint, CERTIFICATE_PINS);
    callback(certCallbackCode(decision));
  });
  ses.setPermissionRequestHandler((_contents, _permission, callback) => {
    callback(false);
  });
  if (!boundPartitions.has(partition)) {
    installShellBindingOnPartition(partition, {
      ...defaultShellBindingOptions(),
      identityBaseUrl: IDENTITY_BASE_URL,
      apiUrlFilters: API_URL_FILTERS,
    });
    boundPartitions.add(partition);
  }
}

function openApp(appDef: ShellApp): void {
  const existing = windows.get(appDef.id);
  if (existing && !existing.isDestroyed()) {
    existing.show();
    existing.focus();
    return;
  }
  const partition = `persist:coris-${appDef.id}`;
  protectSession(partition);
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    title: appDef.label,
    icon: appIcon.isEmpty() ? undefined : appIcon,
    show: !selfTest,
    webPreferences: {
      preload: path.join(__dirname, "app-preload.js"),
      partition,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  guard(win.webContents, allowedOrigins(appDef));
  windows.set(appDef.id, win);
  win.on("closed", () => windows.delete(appDef.id));
  void win.loadURL(appDef.url);
}

function openLauncher(): void {
  launcher = new BrowserWindow({
    width: 920,
    height: 700,
    minWidth: 720,
    minHeight: 560,
    title: "Fortexi Browser",
    backgroundColor: "#F8FAFC",
    icon: appIcon.isEmpty() ? undefined : appIcon,
    show: !selfTest,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  guard(launcher.webContents, []);
  launcher.on("closed", () => {
    launcher = null;
  });
  void launcher.loadURL(launcherFile);
}

function installMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: "Fortexi Browser",
      submenu: [
        { role: "about", label: "À propos" },
        { type: "separator" },
        { role: "quit", label: "Quitter" },
      ],
    },
    {
      label: "Navigation",
      submenu: [
        {
          label: "Accueil",
          accelerator: "CmdOrCtrl+H",
          click: () => {
            if (launcher && !launcher.isDestroyed()) launcher.show();
            else openLauncher();
          },
        },
        {
          label: "Retour",
          accelerator: "CmdOrCtrl+Left",
          click: () => BrowserWindow.getFocusedWindow()?.webContents.goBack(),
        },
        {
          label: "Recharger",
          accelerator: "CmdOrCtrl+R",
          click: () => BrowserWindow.getFocusedWindow()?.webContents.reload(),
        },
      ],
    },
    {
      label: "Applications",
      submenu: APPS.map((appDef) => ({
        label: appDef.label,
        click: () => openApp(appDef),
      })),
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function listen(): void {
  ipcMain.handle("apps:list", () =>
    APPS.map((appDef) => ({
      id: appDef.id,
      label: appDef.label,
      detail: appDef.detail,
      blurb: appDef.blurb,
      group: appDef.group,
      monogram: appDef.monogram,
      accent: appDef.accent,
      url: appDef.url,
    })),
  );
  ipcMain.handle("apps:open", (_event, id: unknown) => {
    if (typeof id !== "string") return;
    const appDef = appById(id);
    if (appDef) openApp(appDef);
  });
  app.on("select-client-certificate", (event, _contents, _url, list, callback) => {
    if (list.length === 1) {
      event.preventDefault();
      callback(list[0]);
    }
  });
}

async function runSelfTest(): Promise<number> {
  openLauncher();
  if (!launcher) return 1;
  await launcher.loadURL(launcherFile);
  const required = ["fortexi", "Browser", "Back-office", "Corporate", "Agent", "Console paiement", "Canaux", "Pilotage"];
  let text = "";
  for (let i = 0; i < 40; i++) {
    text = await launcher.webContents.executeJavaScript("document.body.innerText");
    const normalized = text.toLocaleLowerCase("fr");
    if (required.every((label) => normalized.includes(label.toLocaleLowerCase("fr")))) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const normalized = text.toLocaleLowerCase("fr");
  if (required.some((label) => !normalized.includes(label.toLocaleLowerCase("fr")))) {
    console.error("selftest: lanceur incomplet", text);
    return 1;
  }

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end("<!doctype html><title>ok</title><p>ok</p>");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") return 1;
  const origin = `http://127.0.0.1:${address.port}`;
  const probe = new BrowserWindow({
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  guard(probe.webContents, [origin]);
  await probe.loadURL(`${origin}/`);
  await probe.webContents.executeJavaScript("location.href = 'https://example.com/'");
  await new Promise((resolve) => setTimeout(resolve, 400));
  const stayed = probe.webContents.getURL().startsWith(origin);
  probe.destroy();
  server.close();
  if (!stayed) {
    console.error("selftest: navigation externe non bloquée");
    return 1;
  }
  console.log("selftest: ok");
  return 0;
}

app.whenReady().then(async () => {
  listen();
  installMenu();
  if (!appIcon.isEmpty() && process.platform === "darwin") {
    app.dock?.setIcon(appIcon);
  }
  if (selfTest) {
    const code = await runSelfTest().catch((error: unknown) => {
      console.error(error);
      return 1;
    });
    app.exit(code);
    return;
  }
  const locked = app.requestSingleInstanceLock();
  if (!locked) {
    app.quit();
    return;
  }
  app.on("second-instance", () => launcher?.show());
  openLauncher();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) openLauncher();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && !selfTest) app.quit();
});
