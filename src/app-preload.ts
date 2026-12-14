import { contextBridge } from "electron";

/** Marqueur exposé aux pages Angular : hors shell, les apps refusent de démarrer. */
contextBridge.exposeInMainWorld("fortexiShell", {
  present: true,
  channel: "DESKTOP_SHELL",
  version: "0.1.0",
  name: "Fortexi Browser",
});
