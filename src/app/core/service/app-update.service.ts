import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

/**
 * Whether the guest should be offered a reload because their bundle is too old
 * for the API (hub ADR-0037 §7, T294). Raised by the HTTP error interceptor on
 * a call the user already made, rendered once by `App` — nothing here polls or
 * checks for updates in the background, by decision.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly document = inject(DOCUMENT);
  private readonly promptOpenSignal = signal(false);

  readonly promptOpen = this.promptOpenSignal.asReadonly();

  /** The API refused this bundle. Several calls failing at once raise one prompt. */
  requireReload(): void {
    this.promptOpenSignal.set(true);
  }

  /** "Not now" — e.g. to copy unsaved text first. The next refused call asks again. */
  dismiss(): void {
    this.promptOpenSignal.set(false);
  }

  /** A real document reload, never a route change: only refetching `index.html`
   *  replaces the stale JavaScript with the current hashed bundle. */
  reload(): void {
    this.document.location.reload();
  }
}
