import { Component, DestroyRef, ElementRef, computed, effect, inject, input, linkedSignal, resource, signal, untracked, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { GoogleMaps, Maps } from '../core/google-maps';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { Place, STATUSES, TeacherLocation } from '../core/models';
import { OptionNamePipe } from '../core/option-name.pipe';
import { TextKeyPipe } from '../core/text-key.pipe';

/** Everyone who teaches at the same spot shares one marker, such as the teachers of a center. */
interface Spot {
  key: string;
  lat: number;
  lng: number;
  name: string;
  atCenter: boolean;
  teachers: Set<string>;
  /** How far a teacher travels from here, for the widest one. */
  maxDistanceKm: number;
}

interface Pin {
  overlay: google.maps.OverlayView;
  button: HTMLButtonElement;
}

const CAIRO = { lat: 30.0444, lng: 31.2357 };
/** Close enough to read the streets. */
const STREETS = 14;

/** Where all teachers are. The points of homes are the real ones, which parents never see. */
@Component({
  selector: 'app-teachers-map',
  imports: [LoadState, OptionNamePipe, RouterLink, TextKeyPipe],
  template: `
    <header class="mb-4">
      <h1 class="h3 mb-1">{{ i18n.t('teachersMap') }}</h1>
      <p class="text-secondary mb-0">{{ i18n.t('teachersMapHint') }}</p>
    </header>
    <div class="card">
      <div class="d-flex flex-wrap gap-3 p-3 border-bottom">
        <div class="status-tabs" role="group" [attr.aria-label]="i18n.t('teachingPlaces')">
          <button [class.active]="!place()" [attr.aria-pressed]="!place()" (click)="filter({ place: null })">{{ i18n.t('all') }}</button>
          @for (option of places; track option) {
            <button [class.active]="option === place()" [attr.aria-pressed]="option === place()" (click)="filter({ place: option })">{{ i18n.t('mapPlace.' + option | textKey) }}</button>
          }
        </div>
        <select class="form-select role-filter" (change)="filter({ status: selected($event) })" [attr.aria-label]="i18n.t('status')">
          <option value="" [selected]="!status()">{{ i18n.t('allStatuses') }}</option>
          @for (option of statuses; track option) { <option [value]="option" [selected]="option === status()">{{ i18n.t('status.' + option | textKey) }}</option> }
        </select>
        <select class="form-select role-filter" (change)="filter({ subject: selected($event) })" [attr.aria-label]="i18n.t('subjects')">
          <option value="" [selected]="!subject()">{{ i18n.t('allSubjects') }}</option>
          @for (option of subjectNames() ?? []; track option.code) { <option [value]="option.code" [selected]="option.code === subject()">{{ option.name }}</option> }
        </select>
        <select class="form-select role-filter" (change)="filter({ grade: selected($event) })" [attr.aria-label]="i18n.t('grades')">
          <option value="" [selected]="!grade()">{{ i18n.t('allGrades') }}</option>
          @for (option of gradeNames() ?? []; track option.code) { <option [value]="option.code" [selected]="option.code === grade()">{{ option.name }}</option> }
        </select>
        <div class="search flex-grow-1">
          <i class="bi bi-search" aria-hidden="true"></i>
          <input type="search" class="form-control" [value]="q() ?? ''" (input)="searchLater($event)" [placeholder]="i18n.t('searchTeachers')" [attr.aria-label]="i18n.t('searchTeachers')" dir="auto" />
        </div>
      </div>
      <div class="teachers-map">
        <div class="map" role="region" [attr.aria-label]="i18n.t('teachersMap')">
          <!-- Always there, because Google fills it. -->
          <div #box class="google"></div>
          @if (problem(); as problem) {
            <div class="empty" role="alert">
              <i class="bi bi-map" aria-hidden="true"></i>
              <p class="mb-0">{{ i18n.t(problem) }}</p>
              @if (problem === 'mapNotLoaded') { <button class="btn btn-outline-secondary" (click)="retryMap()">{{ i18n.t('retry') }}</button> }
            </div>
          } @else if (!map()) { <app-load-state /> }
        </div>
        <div class="map-list" [class.refreshing]="teachers.isLoading()" [attr.aria-busy]="teachers.isLoading()">
          @if (teachers.error()) {
            <app-load-state [error]="teachers.error()" (retry)="teachers.reload()" />
          } @else if (loaded()) {
            <div class="d-flex flex-wrap align-items-center gap-2 p-3 border-bottom" aria-live="polite">
              @if (spot(); as spot) {
                <strong class="me-auto"><bdi>{{ spot.name }}</bdi></strong>
                <button class="btn btn-sm btn-outline-secondary" (click)="spotKey.set(null)">{{ i18n.t('showAllTeachers') }}</button>
              } @else {
                <strong>{{ i18n.t('teachers') }}: {{ listed().length }}</strong>
                @if (missing(); as count) { <span class="text-secondary small">{{ i18n.t('notOnMap') }}: {{ count }}</span> }
              }
            </div>
            @for (teacher of listed(); track teacher.id) {
              <div class="p-3 border-bottom">
                <div class="d-flex align-items-start gap-2">
                  <a class="fw-medium me-auto" [routerLink]="['/users', teacher.id]"><bdi>{{ teacher.fullName }}</bdi></a>
                  @if (teacher.status !== 'ACTIVE') { <span class="status" [attr.data-status]="teacher.status">{{ i18n.t('status.' + teacher.status | textKey) }}</span> }
                </div>
                <div class="small text-secondary">@for (code of teacher.subjects; track code) { {{ code | optionName: subjectNames() }}@if (!$last) {, } }</div>
                @if (!teacher.takingNewStudents) { <div class="small text-secondary">{{ i18n.t('notTakingNewStudents') }}</div> }
                @for (point of teacher.places; track $index) {
                  <button class="btn btn-link btn-sm p-0 d-block text-start" [attr.aria-label]="i18n.t('showOnMap') + ': ' + teacher.fullName + ', ' + nameOf(point)" (click)="show(point)">
                    <i class="bi bi-geo-alt me-1" aria-hidden="true"></i><bdi>{{ nameOf(point) }}</bdi>@if (point.maxDistanceKm) {, {{ i18n.t('upTo') }} {{ point.maxDistanceKm }} {{ i18n.t('km') }} }
                  </button>
                } @empty { <div class="small text-secondary"><i class="bi bi-slash-circle me-1" aria-hidden="true"></i>{{ i18n.t('noLocation') }}</div> }
              </div>
            } @empty {
              <div class="empty">
                <i class="bi bi-geo-alt" aria-hidden="true"></i>
                <h2 class="h5 mb-0">{{ i18n.t('noResults') }}</h2>
                @if (filtered()) { <button class="btn btn-outline-secondary" (click)="filter({ q: null, place: null, status: null, subject: null, grade: null })">{{ i18n.t('clearFilters') }}</button> }
              </div>
            }
          } @else { <app-load-state /> }
        </div>
      </div>
    </div>
  `,
})
export class TeachersMapPage extends ListPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('box');

  readonly place = input<string>();
  readonly status = input<string>();
  readonly subject = input<string>();
  readonly grade = input<string>();
  protected readonly places: Place[] = ['CENTER', 'TEACHER_HOME', 'STUDENT_HOME'];
  protected readonly statuses = STATUSES;
  protected readonly filtered = computed(() => !!(this.q() || this.place() || this.status() || this.subject() || this.grade()));

  private readonly subjects = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('subjects') });
  private readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
  protected readonly subjectNames = computed(() => (this.subjects.hasValue() ? this.subjects.value() : undefined));
  protected readonly gradeNames = computed(() => (this.grades.hasValue() ? this.grades.value() : undefined));

  protected readonly teachers = rxResource({
    params: () => ({ search: this.q() ?? '', status: this.status() ?? '', subject: this.subject() ?? '', grade: this.grade() ?? '' }),
    stream: ({ params }) => this.api.teacherLocations(params),
  });
  /** The ones from before stay on the map while others load. */
  protected readonly loaded = linkedSignal<TeacherLocation[] | undefined, TeacherLocation[] | undefined>({
    source: () => (this.teachers.hasValue() ? this.teachers.value() : undefined),
    computation: (loaded, previous) => loaded ?? previous?.value,
  });
  /** With only the points of the chosen kind of place. Those without a location come last. */
  private readonly matching = computed(() => {
    const place = this.place();
    const all = this.loaded() ?? [];
    return place ? all.map((it) => ({ ...it, places: it.places.filter((point) => point.place === place) })).filter((it) => it.places.length > 0) : [...all.filter((it) => it.places.length), ...all.filter((it) => !it.places.length)];
  });
  protected readonly missing = computed(() => this.matching().filter((it) => it.places.length === 0).length);

  private readonly spots = computed(() => {
    const spots = new Map<string, Spot>();
    for (const teacher of this.matching()) {
      for (const point of teacher.places) {
        const key = this.keyOf(point);
        const spot = spots.get(key) ?? { key, lat: point.lat, lng: point.lng, name: '', atCenter: false, teachers: new Set<string>(), maxDistanceKm: 0 };
        if (point.center) spot.name = point.center.name;
        else spot.name ||= teacher.fullName;
        spot.atCenter ||= !!point.center;
        spot.teachers.add(teacher.id);
        spot.maxDistanceKm = Math.max(spot.maxDistanceKm, point.maxDistanceKm ?? 0);
        spots.set(key, spot);
      }
    }
    return spots;
  });
  protected readonly spotKey = signal<string | null>(null);
  /** Null again when a filter took it off the map. */
  protected readonly spot = computed(() => this.spots().get(this.spotKey() ?? '') ?? null);
  protected readonly listed = computed(() => {
    const spot = this.spot();
    return spot ? this.matching().filter((it) => spot.teachers.has(it.id)) : this.matching();
  });

  private readonly google = inject(GoogleMaps);
  private readonly settings = rxResource({ stream: () => this.api.mapSettings() });
  private readonly maps = resource({
    params: () => (this.settings.hasValue() ? (this.settings.value().googleMapsKey ?? undefined) : undefined),
    loader: ({ params: key }) => this.google.load(key, untracked(this.i18n.language)),
  });
  /** The list works without the map. */
  protected readonly problem = computed<'mapNotLoaded' | 'mapKeyRefused' | 'mapKeyMissing' | null>(() => {
    if (this.settings.error() || this.maps.error()) return 'mapNotLoaded';
    if (this.google.refused()) return 'mapKeyRefused';
    return this.settings.hasValue() && !this.settings.value().googleMapsKey ? 'mapKeyMissing' : null;
  });
  protected readonly map = signal<google.maps.Map | null>(null);
  private readonly pins = new Map<string, Pin>();
  private reach?: google.maps.Circle;

  constructor() {
    super();
    effect(() => {
      const maps = this.maps.hasValue() ? this.maps.value() : undefined;
      if (!maps || untracked(this.map)) return;
      this.map.set(new maps.Map(this.container().nativeElement, {
        center: CAIRO, zoom: 10, scaleControl: true, mapTypeControl: false, streetViewControl: false, clickableIcons: false,
      }));
    });
    effect(() => {
      const map = this.map();
      const spots = [...this.spots().values()];
      if (!map) return;
      const maps = this.maps.value()!;
      this.removePins();
      for (const spot of spots) this.pins.set(spot.key, this.pin(maps, map, spot));
    });
    // Shows all of them, each time they change.
    effect(() => {
      const map = this.map();
      const spots = [...this.spots().values()];
      if (!map || !spots.length || untracked(this.spot)) return;
      const maps = this.maps.value()!;
      const bounds = new maps.LatLngBounds();
      for (const { lat, lng } of spots) bounds.extend({ lat, lng });
      // One spot alone would be shown much too close.
      maps.event.addListenerOnce(map, 'idle', () => {
        if (map.getZoom()! > STREETS) map.setZoom(STREETS);
      });
      map.fitBounds(bounds, 40);
    });
    // After the pins, which it marks.
    effect(() => {
      const map = this.map();
      const chosen = this.spot();
      if (!map) return;
      for (const [key, { button }] of this.pins) {
        button.classList.toggle('chosen', key === chosen?.key);
        button.setAttribute('aria-pressed', String(key === chosen?.key));
      }
      this.reach?.setMap(null);
      this.reach = undefined;
      if (chosen?.maxDistanceKm) {
        const center = { lat: chosen.lat, lng: chosen.lng };
        this.reach = new (this.maps.value()!.Circle)({ map, center, radius: chosen.maxDistanceKm * 1000, strokeColor: '#364d8c', strokeWeight: 1, fillColor: '#4561ad', fillOpacity: 0.12, clickable: false });
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.removePins();
      this.reach?.setMap(null);
    });
  }

  /** A button of our own. The markers of Google need an id for the style of the map as well. */
  private pin(maps: Maps, map: google.maps.Map, spot: Spot): Pin {
    const count = spot.teachers.size;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `map-pin${spot.atCenter ? ' at-center' : ''}`;
    button.title = `${spot.name} (${this.i18n.t('teachers')}: ${count})`;
    button.setAttribute('aria-label', button.title);
    button.append(Object.assign(document.createElement('i'), { className: `bi ${spot.atCenter ? 'bi-building' : 'bi-house-door'}` }));
    if (count > 1) button.append(Object.assign(document.createElement('span'), { textContent: String(count) }));
    button.addEventListener('click', () => this.spotKey.set(spot.key));

    const overlay = new maps.OverlayView();
    const position = new maps.LatLng(spot.lat, spot.lng);
    overlay.onAdd = () => {
      maps.OverlayView.preventMapHitsAndGesturesFrom(button);
      overlay.getPanes()!.overlayMouseTarget.append(button);
    };
    overlay.draw = () => {
      const point = overlay.getProjection().fromLatLngToDivPixel(position);
      if (point) Object.assign(button.style, { left: `${point.x}px`, top: `${point.y}px` });
    };
    overlay.onRemove = () => button.remove();
    overlay.setMap(map);
    return { overlay, button };
  }

  private removePins(): void {
    for (const { overlay } of this.pins.values()) overlay.setMap(null);
    this.pins.clear();
  }

  protected retryMap(): void {
    if (this.settings.error()) this.settings.reload();
    else this.maps.reload();
  }

  protected show(point: TeacherLocation['places'][number]): void {
    this.spotKey.set(this.keyOf(point));
    const map = this.map();
    map?.setCenter({ lat: point.lat, lng: point.lng });
    if (map && map.getZoom()! < STREETS) map.setZoom(STREETS);
    // On a small screen the map is above the list.
    this.container().nativeElement.scrollIntoView?.({ block: 'nearest' });
  }

  protected nameOf(point: TeacherLocation['places'][number]): string {
    return point.center?.name ?? this.i18n.t(point.place === 'STUDENT_HOME' ? 'mapPlace.STUDENT_HOME' : 'mapPlace.TEACHER_HOME');
  }

  private keyOf({ lat, lng }: { lat: number; lng: number }): string {
    return `${lat},${lng}`;
  }

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
  }
}
