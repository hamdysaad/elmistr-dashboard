/// <reference types="google.maps" />
import { Injectable, signal } from '@angular/core';

export type Maps = typeof google.maps;

interface MapsWindow {
  googleMapsReady?: () => void;
  gm_authFailure?: () => void;
}

/** Loads the script of Google Maps, once, and only for pages that have a map. */
@Injectable({ providedIn: 'root' })
export class GoogleMaps {
  private maps?: Promise<Maps>;
  private readonly refusedKey = signal(false);
  /** Google loads its script with any key, and only then says that the key is wrong or not allowed here. */
  readonly refused = this.refusedKey.asReadonly();

  /** The language stays the first one until the page is loaded again, because Google takes only one. */
  load(key: string, language: string): Promise<Maps> {
    return (this.maps ??= this.addScript(key, language).catch((error: unknown) => {
      this.maps = undefined;
      throw error;
    }));
  }

  private async addScript(key: string, language: string): Promise<Maps> {
    const page = window as unknown as MapsWindow;
    // A key is only for certain websites, so Google has to see which one asks. The server tells browsers to hide it.
    document.head.append(Object.assign(document.createElement('meta'), { name: 'referrer', content: 'strict-origin-when-cross-origin' }));
    page.gm_authFailure = () => this.refusedKey.set(true);
    await new Promise<void>((resolve, reject) => {
      page.googleMapsReady = () => resolve();
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?${new URLSearchParams({ key, language, region: 'EG', v: 'quarterly', auth_referrer_policy: 'origin', loading: 'async', callback: 'googleMapsReady' })}`;
      script.onerror = () => {
        script.remove();
        reject(new Error('Google Maps did not load'));
      };
      document.head.append(script);
    });
    await Promise.all([google.maps.importLibrary('core'), google.maps.importLibrary('maps')]);
    return google.maps;
  }
}
