// Names the page has that the type checker can't know about.
import type { Boot } from "../shared/types";

declare global {
  interface Window {
    /** Put in the page by the Scriptable side (script/page.js). */
    __boot: Boot;
    /** Called by the Scriptable side to wait for the page's next message. */
    __wait: () => void;
    /** The Scriptable side's answer to a request (secret, photo or update). */
    __reply: (reply: { id: number; ok: boolean; result?: any; error?: any }) => void;
    /** Set once the page has been drawn on screen (see page/main.js). */
    __painted?: boolean;
  }
  /** Scriptable's callback for evaluateJavaScript(js, true): hands it a result. */
  function completion(result?: unknown): void;
}
export {};
