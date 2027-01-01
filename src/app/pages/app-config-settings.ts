import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, firstValueFrom } from 'rxjs';
import { Api, ApiErrors } from '../core/api';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n';
import { LoadState } from '../core/load-state';
import { APPS, AppSetting, AppVersion, MobileApp, PLATFORMS } from '../core/models';
import { TextKeyPipe } from '../core/text-key.pipe';
import { Toast } from '../core/toast';
import { AuditDetails } from './audit-details';

type VersionForm = Omit<AppVersion, 'id'>;
type SettingForm = Omit<AppSetting, 'id'>;
type Saved = { kind: 'version'; item: AppVersion } | { kind: 'setting'; item: AppSetting };

/** Settings: which versions of the apps still work, and switches and texts that change without a new version. */
@Component({
  selector: 'app-app-config-settings',
  imports: [AuditDetails, FormsModule, LoadState, TextKeyPipe],
  templateUrl: './app-config-settings.html',
})
export class AppConfigSettingsPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly api = inject(Api);
  private readonly errors = inject(ApiErrors);
  private readonly toast = inject(Toast);
  private readonly versionBox = viewChild.required<ElementRef<HTMLDialogElement>>('versionBox');
  private readonly settingBox = viewChild.required<ElementRef<HTMLDialogElement>>('settingBox');
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');

  protected readonly apps = APPS;
  protected readonly platforms = PLATFORMS;
  protected readonly mayChange = computed(() => this.auth.can('APP_CONFIG_UPDATE'));
  protected readonly versions = rxResource({ stream: () => this.api.appVersions() });
  protected readonly settings = rxResource({ stream: () => this.api.appSettings() });

  /** What is changed in the open dialog or is about to be deleted. Null while adding. */
  protected readonly saved = signal<Saved | null>(null);
  protected readonly version = signal<VersionForm>({ app: 'USER', platform: 'ANDROID', minimumVersion: '', latestVersion: '', storeUrl: '' });
  protected readonly setting = signal<SettingForm>({ name: '', enabled: true, value: '', description: '', forApps: false });
  protected readonly error = signal('');
  protected readonly invalid = signal<Record<string, string>>({});
  protected readonly busy = signal(false);

  /** The combinations that have no version yet. Each can only have one. */
  protected readonly free = computed(() => {
    const taken = this.versions.hasValue() ? this.versions.value() : [];
    return APPS.flatMap((app) => PLATFORMS.map((platform) => ({ app, platform }))).filter((it) => !taken.some((other) => other.app === it.app && other.platform === it.platform));
  });

  protected openVersion(item: AppVersion | null): void {
    const first = this.free()[0];
    this.version.set({
      app: item?.app ?? first.app, platform: item?.platform ?? first.platform,
      minimumVersion: item?.minimumVersion ?? '', latestVersion: item?.latestVersion ?? '', storeUrl: item?.storeUrl ?? '',
    });
    this.open(item && { kind: 'version', item }, this.versionBox());
  }

  protected openSetting(item: AppSetting | null): void {
    this.setting.set({ name: item?.name ?? '', enabled: item?.enabled ?? true, value: item?.value ?? '', description: item?.description ?? '', forApps: item?.forApps ?? false });
    this.open(item && { kind: 'setting', item }, this.settingBox());
  }

  protected chosen(value: string): void {
    const [app, platform] = value.split(' ') as [MobileApp, AppVersion['platform']];
    this.version.update((it) => ({ ...it, app, platform }));
  }

  protected setVersion(change: Partial<VersionForm>): void {
    this.version.update((it) => ({ ...it, ...change }));
  }

  protected setSetting(change: Partial<SettingForm>): void {
    this.setting.update((it) => ({ ...it, ...change }));
  }

  protected saveVersion(): Promise<void> {
    const { app, platform, ...changes } = this.version();
    const saved = this.saved();
    return this.save(saved ? this.api.updateAppVersion(saved.item.id, changes) : this.api.createAppVersion({ app, platform, ...changes }), this.versionBox());
  }

  protected saveSetting(): Promise<void> {
    const { name, ...changes } = this.setting();
    const saved = this.saved();
    return this.save(saved ? this.api.updateAppSetting(saved.item.id, changes) : this.api.createAppSetting({ name: name.trim(), ...changes }), this.settingBox());
  }

  protected async switchTo(item: AppSetting, event: Event): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.updateAppSetting(item.id, { enabled: (event.target as HTMLInputElement).checked }));
      this.done();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
      this.settings.reload(); // Puts a refused switch back.
    } finally {
      this.busy.set(false);
    }
  }

  protected askToDelete(saved: Saved): void {
    this.saved.set(saved);
    this.confirm().nativeElement.showModal();
  }

  protected async remove(): Promise<void> {
    const saved = this.saved()!;
    this.busy.set(true);
    try {
      await firstValueFrom(saved.kind === 'version' ? this.api.deleteAppVersion(saved.item.id) : this.api.deleteAppSetting(saved.item.id));
      this.done();
    } catch (error) {
      this.toast.show(this.errors.read(error).message, true);
    } finally {
      this.busy.set(false);
      this.confirm().nativeElement.close();
    }
  }

  private open(saved: Saved | null, box: ElementRef<HTMLDialogElement>): void {
    this.saved.set(saved);
    this.error.set('');
    this.invalid.set({});
    box.nativeElement.showModal();
  }

  private async save(request: Observable<unknown>, box: ElementRef<HTMLDialogElement>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.invalid.set({});
    try {
      await firstValueFrom(request);
      box.nativeElement.close();
      this.done();
    } catch (error) {
      const { message, fields } = this.errors.read(error);
      this.error.set(message);
      this.invalid.set(fields);
    } finally {
      this.busy.set(false);
    }
  }

  private done(): void {
    this.toast.show(this.i18n.t('saved'));
    this.versions.reload();
    this.settings.reload();
  }
}
