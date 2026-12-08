// The data model. Keep in step with CLAUDE.md.

/** One change to a card's balance. */
export interface Change {
  id: string;
  /** Cents: negative = spent, positive = added. */
  cents: number;
  /** spend / add from the card's sheet; fix = the balance typed into Edit Card. */
  kind: "spend" | "add" | "fix";
  note?: string;
  ts: number;
}

/** A gift card in data.json. Its number and PIN are in the Keychain, never here. */
export interface Card {
  id: string;
  store: string;
  /** Balance when added, cents. */
  start: number;
  /** A FORMATS id (shared/rules.js). */
  format: string;
  /** A COLORS name. */
  color: string;
  notes: string;
  created: number;
  /** Last time it was used or changed (for sorting). */
  used: number;
  /** When it reached $0 (or was archived): it's in the Archive. */
  archived?: number;
  log: Change[];
}

export interface Settings {
  /** Card order: recently used (absent), by store, or by balance. */
  sort?: "store" | "balance";
}

export interface Data {
  version: number;
  cards?: Card[];
  settings?: Settings;
}
export interface LoadedData extends Data {
  cards: Card[];
  settings: Settings;
}

/** A card's number and PIN, kept in the Keychain (key goucher.card.<id>). */
export interface Secret {
  number: string;
  pin?: string;
}

/** What the Scriptable side puts in the page (script/page.js). */
export interface Boot {
  data: Data;
  secrets: Record<string, Secret>;
  cur: string;
  ver: string;
  build: string;
}
