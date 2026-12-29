import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { Center, CenterMedia } from '../core/models';
import { Toast } from '../core/toast';
import { CenterMediaView } from './center-media';

const MB = 1024 * 1024;

/** The images and videos of a center, with buttons to add and delete them when [editable]. */
@Component({
  selector: 'app-center-media-card',
  imports: [CenterMediaView],
  template: `
    <section class="card p-4">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h2 class="h5 mb-0">{{ i18n.t('imagesAndVideos') }}</h2>
          @if (editable()) { <div class="small text-secondary">{{ i18n.t('mediaHint') }}</div> }
        </div>
        @if (editable()) { <button class="btn btn-sm btn-primary" [disabled]="busy()" (click)="chooser.click()">{{ i18n.t(uploading() ? 'uploading' : 'addMedia') }}</button> }
        <input #chooser id="center-media" type="file" accept="image/jpeg,image/png,video/mp4" multiple hidden (change)="upload(chooser)" />
      </div>
      @if (center().media.length === 0) { <p class="text-secondary mb-0">{{ i18n.t('noMedia') }}</p> }
      <div class="files">
        @for (item of center().media; track item.id) {
          <div>
            <app-center-media [centerId]="center().id" [media]="item" />
            <div class="d-flex justify-content-between align-items-center mt-1">
              <span class="small text-secondary">{{ i18n.t(item.kind === 'VIDEO' ? 'video' : 'image') }}</span>
              @if (editable()) { <button class="btn btn-sm btn-quiet" [disabled]="busy()" (click)="askToDelete(item)">{{ i18n.t('delete') }}</button> }
            </div>
          </div>
        }
      </div>
    </section>
    <dialog #confirm aria-labelledby="delete-media-title">
      <div class="p-4">
        <h2 id="delete-media-title" class="h5">{{ i18n.t('deleteQuestion') }}</h2>
        <p class="text-secondary mb-0">{{ i18n.t('deleteMediaExplain') }}</p>
      </div>
      <div class="dialog-footer">
        <button class="btn btn-outline-secondary" (click)="confirm.close()">{{ i18n.t('cancel') }}</button>
        <button class="btn btn-danger" [disabled]="busy()" (click)="delete()">{{ i18n.t('delete') }}</button>
      </div>
    </dialog>
  `,
})
export class CenterMediaCard {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');

  readonly center = input.required<Center>();
  /** For the center that is signed in. */
  readonly own = input(false);
  readonly editable = input(false);
  readonly changed = output<void>();

  protected readonly busy = signal(false);
  protected readonly uploading = signal(false);
  private readonly unwanted = signal<CenterMedia | null>(null);

  protected async upload(chooser: HTMLInputElement): Promise<void> {
    const files = [...(chooser.files ?? [])];
    chooser.value = ''; // So the same file can be chosen again.
    // Known before sending, which can take minutes.
    const large = files.find((it) => it.size > (it.type.startsWith('video/') ? 50 : 10) * MB);
    if (large) {
      this.toast.show(`${this.i18n.t('fileTooLarge')} ${large.name}`, true);
      return;
    }
    if (files.length === 0) return;
    this.uploading.set(true);
    await this.run(async () => {
      for (const file of files) await firstValueFrom(this.api.addCenterMedia(this.target(), file));
    });
    this.uploading.set(false);
  }

  protected askToDelete(media: CenterMedia): void {
    this.unwanted.set(media);
    this.confirm().nativeElement.showModal();
  }

  protected async delete(): Promise<void> {
    const media = this.unwanted();
    if (media) await this.run(() => firstValueFrom(this.api.deleteCenterMedia(this.target(), media.id)));
    this.confirm().nativeElement.close();
  }

  private target(): string | null {
    return this.own() ? null : this.center().id;
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.toast.show(this.i18n.t('saved'));
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
      this.changed.emit(); // Also after an error, because some files may have been saved before one failed.
    }
  }
}
