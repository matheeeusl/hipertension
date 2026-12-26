import type { Locale } from "@/locales";

/** Marks the page while a Portuguese visitor would still see the published English words. See globals.css. */
export const HIDE_WORDS = "data-hide-words";

/**
 * The language to start in: the one chosen on this device, otherwise the
 * browser's. Also runs inside the page's first script as text, so it can't use
 * anything from outside itself.
 */
export function startingLocale(): Locale {
  try {
    const chosen = localStorage.getItem("locale");
    if (chosen === "en" || chosen === "pt-BR") return chosen;
  } catch {
    // Storage is blocked: go by the browser.
  }
  return /^pt\b/i.test(navigator.language) ? "pt-BR" : "en";
}

/**
 * Runs before the page is first painted. The published pages are in English, so
 * for Portuguese it declares the language and hides the words, not the frame,
 * until LocaleProvider has replaced them. If that takes over 3 seconds, because the
 * app's script is slow or fails, the English words show.
 */
export const beforeFirstPaint = `(function(){
var locale=(${startingLocale.toString()})(),page=document.documentElement;
if(locale==="en")return;
page.lang=locale;
page.setAttribute("${HIDE_WORDS}","");
setTimeout(function(){
if(!page.hasAttribute("${HIDE_WORDS}"))return;
page.removeAttribute("${HIDE_WORDS}");
page.lang="en";
},3000);
})()`;
