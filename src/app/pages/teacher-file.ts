import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Api } from '../core/api';
import { I18n } from '../core/i18n';
import { TeacherFile } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';

/** A small picture of a private file that opens it in a new tab. It is loaded with the token, so it has no plain address. */
@Component({
  selector: 'app-teacher-file',
  imports: [TextKeyPipe],
  template: `
    <a class="file" [attr.href]="url()" target="_blank" rel="noopener">
      <span class="file-preview">
        @if (content.error()) { <i class="bi bi-exclamation-triangle" aria-hidden="true"></i> }
        @else if (file().contentType === 'application/pdf') { <i class="bi bi-file-earmark-pdf" aria-hidden="true"></i> }
        @else if (url()) { <img [src]="url()" alt="" /> }
        @else { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> }
      </span>
      {{ i18n.t('file.' + file().kind | textKey) }}
    </a>
  `,
})
export class TeacherFileView {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  readonly userId = input.required<string>();
  readonly file = input.required<TeacherFile>();

  protected readonly url = signal<string | null>(null);
  /** On its own, so marking the file as checked does not load the picture again. */
  private readonly fileId = computed(() => this.file().id);
  protected readonly content = rxResource({
    params: () => ({ userId: this.userId(), fileId: this.fileId() }),
    stream: ({ params }) => this.api.fileContent(params.userId, params.fileId),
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
