import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { CenterMedia } from '../core/models';

/** An image of a center, or a video that is loaded only when played. Loaded with the token, so they have no plain address. */
@Component({
  selector: 'app-center-media',
  template: `
    @if (media().kind === 'VIDEO' && !wanted()) {
      <button type="button" class="file-preview w-100" (click)="wanted.set(true)" [attr.aria-label]="i18n.t('playVideo')"><i class="bi bi-play-circle" aria-hidden="true"></i></button>
    } @else if (content.error()) {
      <span class="file-preview"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i></span>
    } @else if (url(); as url) {
      @if (media().kind === 'VIDEO') { <video class="file-preview w-100" [src]="url" controls autoplay></video> }
      @else { <a class="file" [href]="url" target="_blank" rel="noopener"><span class="file-preview"><img [src]="url" [alt]="i18n.t('image')" /></span></a> }
    } @else {
      <span class="file-preview"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span></span>
    }
  `,
})
export class CenterMediaView {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly centerId = input.required<string>();
  readonly media = input.required<CenterMedia>();

  protected readonly wanted = signal(false);
  protected readonly url = signal<string | null>(null);
  private readonly mediaId = computed(() => this.media().id);
  private readonly load = computed(() => this.wanted() || this.media().kind === 'IMAGE');
  protected readonly content = rxResource({
    params: () => (this.load() ? { centerId: this.centerId(), mediaId: this.mediaId() } : undefined),
    stream: ({ params }) => this.api.centerMedia(params.centerId, params.mediaId),
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.content.hasValue()) return;
      const url = URL.createObjectURL(this.content.value());
      this.url.set(url);
      onCleanup(() => {
        URL.revokeObjectURL(url);
        this.url.set(null);
      });
    });
  }
}
