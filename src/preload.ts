import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("fortexi", {
  listApps: () => ipcRenderer.invoke("apps:list"),
  open: (id: string) => ipcRenderer.invoke("apps:open", id),
});
