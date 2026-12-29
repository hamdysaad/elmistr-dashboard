import { Component, computed, input } from '@angular/core';

/** The first letters of a name in a circle. Someone without a name yet gets an icon. Decorative: the name is always written next to it. */
@Component({
  selector: 'app-avatar',
  template: `@if (initials()) { {{ initials() }} } @else { <i class="bi bi-person"></i> }`,
  host: { class: 'avatar', 'aria-hidden': 'true' },
})
export class Avatar {
  readonly name = input.required<string>();

  protected readonly initials = computed(() => {
    const words = this.name().trim().split(/\s+/);
    const letters = [words[0], words.length > 1 ? words[words.length - 1] : ''].map((word) => [...word][0] ?? '');
    // The invisible joiner-breaker stops two Arabic letters from connecting into one shape.
    return letters.filter(Boolean).join('\u200c').toUpperCase();
  });
}
