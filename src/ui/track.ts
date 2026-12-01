declare global {
  interface Window {
    umami?: { track(event: string, data?: Record<string, string | number>): void };
  }
}

/** Umami özel olayı; betik yüklenmediyse (reklam engelleyici, yerel geliştirme) sessizce geçer. */
export function track(event: string, data?: Record<string, string | number>): void {
  window.umami?.track(event, data);
}
