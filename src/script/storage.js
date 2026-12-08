// Reading and backing up data.json (iCloud, or the phone if iCloud is off).
// Card numbers and PINs are not in it: they're in the Keychain (secrets.js).
export let fm;
try { fm = FileManager.iCloud(); fm.documentsDirectory(); }
catch (e) { fm = FileManager.local(); }
export const DIR = fm.joinPath(fm.documentsDirectory(), "Goucher");
export const PATH = fm.joinPath(DIR, "data.json");
const BACKUP = fm.joinPath(DIR, "data-backup.json");

/** @returns {Promise<import("../shared/types").Data>} */
export async function loadData(backup = true) {
  if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
  if (fm.fileExists(PATH)) {
    if (fm.isFileStoredIniCloud(PATH)) await fm.downloadFileFromiCloud(PATH);
    const raw = fm.readString(PATH);
    try {
      const d = JSON.parse(raw);
      if (backup) fm.writeString(BACKUP, raw);
      return d;
    } catch (e) {
      fm.writeString(fm.joinPath(DIR, `data-corrupt-${Date.now()}.json`), raw);
    }
  }
  return { version: 1, cards: [] };
}
