// Renders build/*.svg to the PNGs electron-builder reads, using Electron's own
// Chromium so no extra image tooling is needed. Run: npm run assets
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const buildDir = path.join(__dirname, "..", "build");

const jobs = [
  { svg: "icon.svg", out: "icon.png", width: 1024, height: 1024 },
  { svg: "background.svg", out: "background.png", width: 540, height: 380 },
  { svg: "background.svg", out: "background@2x.png", width: 1080, height: 760 },
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // One offscreen window, reused for every job: each SVG is swapped into the
  // page and the window resized to the target pixel size before capture.
  const win = new BrowserWindow({
    width: 1080,
    height: 1080,
    show: false,
    frame: false,
    transparent: true,
    useContentSize: true,
    webPreferences: { offscreen: true },
  });
  await win.loadURL(
    "data:text/html;charset=utf-8," +
      encodeURIComponent(
        "<!doctype html><style>html,body{margin:0;overflow:hidden;background:transparent}svg{display:block}</style><body></body>",
      ),
  );

  for (const { svg, out, width, height } of jobs) {
    win.setContentSize(width, height);
    const markup = fs.readFileSync(path.join(buildDir, svg), "utf8");
    await win.webContents.executeJavaScript(`{
      document.body.innerHTML = ${JSON.stringify(markup)};
      const el = document.querySelector("svg");
      el.setAttribute("width", ${width});
      el.setAttribute("height", ${height});
      true;
    }`);
    await wait(400);
    let image = await win.webContents.capturePage({ x: 0, y: 0, width, height });
    const size = image.getSize();
    if (size.width !== width || size.height !== height) {
      image = image.resize({ width, height, quality: "best" });
    }
    fs.writeFileSync(path.join(buildDir, out), image.toPNG());
    console.log(`wrote build/${out} (${width}x${height})`);
  }
  win.destroy();
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  try {
    await main();
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  }
  app.quit();
});
