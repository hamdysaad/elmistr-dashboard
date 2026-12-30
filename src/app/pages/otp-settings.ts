import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { CodeProvider, OtpChannel } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';

function swapped<T>(items: T[], index: number, by: -1 | 1): T[] {
  const copy = [...items];
  [copy[index], copy[index + by]] = [copy[index + by], copy[index]];
  return copy;
}

/** Settings: how one-time codes are sent. The channels, and the providers that serve all of them. Both are tried in order. */
@Component({
  selector: 'app-otp-settings',
  imports: [FormsModule, LoadState, TextKeyPipe],
  templateUrl: './otp-settings.html',
})
export class OtpSettingsPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);

  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly testBox = viewChild.required<ElementRef<HTMLDialogElement>>('testBox');

  protected readonly mayChange = computed(() => this.auth.can('CODE_PROVIDER_UPDATE'));
  protected readonly settings = rxResource({ stream: () => this.api.codeSettings() });

  /** The provider in the open dialog. */
  protected readonly provider = signal<CodeProvider | null>(null);
  protected readonly values = signal<Record<string, string>>({});
  protected readonly channel = signal<OtpChannel>('SMS');
  protected readonly to = signal('');
  protected readonly byEmail = computed(() => this.channel() === 'EMAIL');
  protected readonly testResult = signal<{ sent: boolean; error: string | null } | null>(null);
  protected readonly error = signal('');
  protected readonly invalid = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  protected failedLast(provider: CodeProvider): boolean {
    return !!provider.lastFailedAt && (!provider.lastSentAt || provider.lastFailedAt > provider.lastSentAt);
  }

  protected edit(provider: CodeProvider): void {
    this.provider.set(provider);
    this.values.set({ ...provider.settings });
    this.clearErrors();
    this.box().nativeElement.showModal();
  }

  protected setValue(field: string, value: string): void {
    this.values.update((values) => ({ ...values, [field]: value }));
  }

  protected save(): Promise<void> {
    return this.submit(async () => {
      const provider = this.provider()!;
      const settings = Object.fromEntries(provider.fields.map((field) => [field.name, this.values()[field.name] ?? '']));
      await firstValueFrom(this.api.updateCodeProvider(provider.id, settings));
      this.box().nativeElement.close();
      // So that no secret stays in the page.
      this.values.set({});
      this.done();
    });
  }

  protected setActive(provider: CodeProvider, event: Event): Promise<void> {
    return this.run(() => firstValueFrom(this.api.setCodeProviderActive(provider.id, (event.target as HTMLInputElement).checked)));
  }

  protected setChannelActive(channel: OtpChannel, event: Event): Promise<void> {
    return this.run(() => firstValueFrom(this.api.setCodeChannelActive(channel, (event.target as HTMLInputElement).checked)));
  }

  protected move(index: number, by: -1 | 1): Promise<void> {
    const channels = this.settings.value()!.channels.map((it) => it.channel);
    return this.run(() => firstValueFrom(this.api.orderCodeChannels(swapped(channels, index, by))));
  }

  protected moveProvider(index: number, by: -1 | 1): Promise<void> {
    const ids = this.settings.value()!.providers.map((it) => it.id);
    return this.run(() => firstValueFrom(this.api.orderCodeProviders(swapped(ids, index, by))));
  }

  protected askToTest(provider: CodeProvider): void {
    this.provider.set(provider);
    this.channel.set(provider.readyChannels[0]);
    this.to.set('');
    this.testResult.set(null);
    this.clearErrors();
    this.testBox().nativeElement.showModal();
  }

  protected test(): Promise<void> {
    this.testResult.set(null);
    return this.submit(async () => {
      this.testResult.set(await firstValueFrom(this.api.testCodeProvider(this.provider()!.id, this.channel(), this.to())));
      this.settings.reload();
    });
  }

  protected chooseChannel(channel: OtpChannel): void {
    this.channel.set(channel);
    this.to.set('');
    this.testResult.set(null);
    this.clearErrors();
  }

  private clearErrors(): void {
    this.error.set('');
    this.invalid.set({});
  }

  /** For a form: what is wrong shows in its dialog. */
  private async submit(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.clearErrors();
    try {
      await action();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.invalid.set(fields);
    } finally {
      this.busy.set(false);
    }
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.done();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
      this.settings.reload(); // Puts a refused switch back.
    } finally {
      this.busy.set(false);
    }
  }

  private done(): void {
    this.toast.show(this.i18n.t('saved'));
    this.settings.reload();
  }
}
