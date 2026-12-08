// icon-color: deep-purple; icon-glyph: download;
// Installs Goucher: downloads the newest release from GitHub and saves it
// in Scriptable as "Goucher". Run it once; after that, Goucher updates
// itself (Settings → Software Update), and this script can be deleted.
const URL = "https://github.com/Ezuharad/giftcard-wallet/releases/latest/download/Goucher.js";
const req = new Request(URL);
const code = await req.loadString();
if (!/^\/\/ Goucher \d+\.\d+\.\d+ · build \d+/m.test(code.slice(0, 300))) {
  const a = new Alert();
  a.title = "Couldn't download Goucher";
  a.message = "Check your internet connection and try again.";
  a.addAction("OK");
  await a.present();
} else {
  let fm;
  try { fm = FileManager.iCloud(); fm.documentsDirectory(); } catch (e) { fm = FileManager.local(); }
  fm.writeString(fm.joinPath(fm.documentsDirectory(), "Goucher.js"), code);
  const a = new Alert();
  a.title = "Goucher is installed";
  a.message = "Open Goucher from your scripts. You can delete this installer.";
  a.addAction("OK");
  await a.present();
}
Script.complete();
