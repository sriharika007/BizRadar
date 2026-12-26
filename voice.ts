"use client";

/** Speech is built into some browsers and missing from others, so everything here may be absent. */
interface Recogniser {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}
type Maker = new () => Recogniser;
const maker = () => {
  const w = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const canListen = () => typeof window !== "undefined" && Boolean(maker());
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Listens for one sentence. Returns the way to stop. */
export function listen(on: { hear: (text: string, final: boolean) => void; fail: (why: string) => void; end: () => void }) {
  const Speech = maker();
  if (!Speech) return () => {};
  const ear = new Speech();
  ear.lang = "en-IN";
  ear.interimResults = true;
  ear.onresult = (e) => {
    const parts = Array.from(e.results);
    on.hear(parts.map((p) => p[0]!.transcript).join(""), parts.every((p) => p.isFinal));
  };
  ear.onerror = (e) => {
    if (e.error === "aborted") return;
    on.fail(e.error === "not-allowed" ? "The microphone is blocked. Allow it in the browser, or type your question." : "I did not catch that. Try again, or type it.");
  };
  ear.onend = on.end;
  ear.start();
  return () => ear.abort();
}

export function speak(text: string) {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  // Voices read the rupee sign and the minus sign badly.
  const words = new SpeechSynthesisUtterance(text.replace(/−/g, "minus ").replace(/₹([\d,.]+)/g, "$1 rupees"));
  words.lang = "en-IN";
  words.voice = speechSynthesis.getVoices().find((v) => v.lang === "en-IN") ?? null;
  speechSynthesis.speak(words);
}
export const hush = () => canSpeak() && speechSynthesis.cancel();
