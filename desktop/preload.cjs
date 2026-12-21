const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("vellumDesktop", {
  isDesktop: true,
});
