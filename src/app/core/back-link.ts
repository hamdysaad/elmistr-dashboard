import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ListMemory } from './list-memory';

/** Leads from a details page to its list, as the user left it. */
@Component({
  selector: 'app-back-link',
  imports: [RouterLink],
  template: `
    <a class="btn btn-link px-0 mb-2" [routerLink]="target()" [state]="{ back: true }"><i class="bi bi-arrow-left flip-rtl me-2 d-inline-block" aria-hidden="true"></i><ng-content /></a>
  `,
})
export class BackLink {
  private readonly router = inject(Router);
  private readonly memory = inject(ListMemory);
  readonly list = input.required<string>();

  protected readonly target = computed(() => this.router.parseUrl(this.memory.get(this.list())?.url ?? this.list()));
}
