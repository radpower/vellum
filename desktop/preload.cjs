const { contextBridge } = require("electron");
const pkg = require("../package.json");

contextBridge.exposeInMainWorld("vellumDesktop", {
  isDesktop: true,
  version: pkg.version,
});
