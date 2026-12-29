import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { I18n } from '../core/i18n';
import { Center } from '../core/models';
import { Toast } from '../core/toast';

function parse(text: string): { lat: number; lng: number } | null {
  const [lat, lng, ...rest] = text.split(/[\s,،]+/).filter(Boolean).map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) && rest.length === 0 ? { lat, lng } : null;
}

/** Adds a center, or edits one. */
@Component({
  selector: 'app-center-dialog',
  imports: [FormsModule],
  template: `
    <dialog #box aria-labelledby="center-title">
      <form (ngSubmit)="save()" novalidate>
        <div class="vstack gap-3 p-4">
          <h2 id="center-title" class="h5 mb-0">{{ i18n.t(center() ? 'editCenter' : 'addCenter') }}</h2>
          <div>
            <label class="form-label" for="center-name">{{ i18n.t('centerName') }}</label>
            <input id="center-name" name="name" class="form-control" [class.is-invalid]="fields()['name']" [(ngModel)]="name" dir="auto" autocomplete="off" />
            @if (fields()['name']; as text) { <div class="invalid-feedback">{{ text }}</div> }
          </div>
          <div>
            <label class="form-label" for="center-address">{{ i18n.t('address') }}</label>
            <input id="center-address" name="address" class="form-control" [class.is-invalid]="fields()['address']" [(ngModel)]="address" dir="auto" autocomplete="off" />
            @if (fields()['address']; as text) { <div class="invalid-feedback">{{ text }}</div> }
          </div>
          <div>
            <label class="form-label" for="center-location">{{ i18n.t('location') }}</label>
            <input id="center-location" name="location" class="form-control" [class.is-invalid]="fields()['lat'] || fields()['lng']" [(ngModel)]="location" dir="ltr" autocomplete="off" placeholder="30.0444, 31.2357" />
            @if (fields()['lat'] || fields()['lng']; as text) { <div class="invalid-feedback">{{ text }}</div> }
            <div class="form-text">{{ i18n.t('locationHint') }}</div>
          </div>
          @if (error()) { <div class="alert alert-danger mb-0" role="alert">{{ error() }}</div> }
        </div>
        <div class="dialog-footer">
          <button type="button" class="btn btn-outline-secondary" (click)="box.close()">{{ i18n.t('cancel') }}</button>
          <button class="btn btn-primary" [disabled]="busy()">{{ i18n.t('save') }}</button>
        </div>
      </form>
    </dialog>
  `,
})
export class CenterDialog {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  /** For the center that is signed in. */
  readonly own = input(false);
  readonly saved = output<void>();

  protected readonly center = signal<Center | null>(null);
  protected readonly name = signal('');
  protected readonly address = signal('');
  /** Latitude and longitude, as Google Maps copies them. */
  protected readonly location = signal('');
  protected readonly error = signal('');
  protected readonly fields = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  open(center: Center | null): void {
    this.center.set(center);
    this.name.set(center?.name ?? '');
    this.address.set(center?.address ?? '');
    this.location.set(center && center.lat !== null ? `${center.lat}, ${center.lng}` : '');
    this.error.set('');
    this.fields.set({});
    this.box().nativeElement.showModal();
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.error.set('');
    this.fields.set({});
    const center = this.center();
    const position = parse(this.location());
    // Left empty, the server says it is required, or keeps an older center without one.
    if (!position && (this.location().trim() || (center && center.lat !== null))) {
      this.fields.set({ lat: this.i18n.t('locationInvalid') });
      return;
    }
    this.busy.set(true);
    try {
      const details = { name: this.name(), address: this.address(), ...position };
      await firstValueFrom(center ? this.api.updateCenter(this.own() ? null : center.id, details) : this.api.createCenter(details));
      this.toast.show(this.i18n.t('saved'));
      this.box().nativeElement.close();
      this.saved.emit();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.fields.set(fields);
    } finally {
      this.busy.set(false);
    }
  }
}
