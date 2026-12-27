const path = require("node:path");
const { app, BrowserWindow, screen, shell } = require("electron");

/**
 * The web app the window shows. `BENTO_URL` points it elsewhere for testing,
 * e.g. the dev server: `npm run start:local` (after `pnpm dev` in the root).
 */
const APP_URL = process.env.BENTO_URL || "https://note.wauxstudio.men/";
const ERROR_PAGE = path.join(__dirname, "error.html");

/** The window opens at this size and can't be made smaller... */
const MIN_WIDTH = 1200;
const MIN_HEIGHT = 800;

function createWindow() {
  // ...unless the screen itself is smaller (a 13" laptop's work area is
  // under 900pt tall): then the minimum is the whole work area.
  const { workAreaSize } = screen.getPrimaryDisplay();
  const minWidth = Math.min(MIN_WIDTH, workAreaSize.width);
  const minHeight = Math.min(MIN_HEIGHT, workAreaSize.height);

  const win = new BrowserWindow({
    width: minWidth,
    height: minHeight,
    minWidth,
    minHeight,
    // The splash's own colour (`.boot-splash` in index.html): the window
    // shows it until the page arrives, so opening doesn't flash.
    backgroundColor: "#12161c",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Keep the compiled code of the first run on disk, so the next start
      // skips compiling it. By default that waits for repeated visits.
      v8CacheOptions: "bypassHeatCheck",
    },
  });

  // Open links to other sites in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(APP_URL)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });

  /** Replaces a dead or blank window with a page that can try again. */
  const showError = (reason) => {
    if (win.isDestroyed()) return;
    win.loadFile(ERROR_PAGE, { query: { url: APP_URL, reason } });
  };

  // The app couldn't be reached (offline, DNS, TLS).
  win.webContents.on(
    "did-fail-load",
    (_event, code, description, url, isMainFrame) => {
      // -3 is ERR_ABORTED: a navigation replaced by another, not a failure.
      if (!isMainFrame || code === -3 || url.startsWith("file:")) return;
      showError(`${description} (${code})`);
    },
  );

  // The page's process crashed or was killed: the window would stay black.
  win.webContents.on("render-process-gone", (_event, details) => {
    if (details.reason === "clean-exit") return;
    showError(`The page stopped (${details.reason}).`);
  });

  win.loadURL(APP_URL);
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
