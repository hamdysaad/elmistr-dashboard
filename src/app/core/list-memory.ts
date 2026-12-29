import { Injectable } from '@angular/core';

export interface ListState {
  /** With the filters, order and page number. */
  url: string;
  rows: unknown;
  scrollY: number;
}

/** How each list looked when it was left, by its path. Only in memory, because the rows are private. */
@Injectable({ providedIn: 'root' })
export class ListMemory {
  private readonly lists = new Map<string, ListState>();

  get(path: string): ListState | undefined {
    return this.lists.get(path);
  }

  save(state: ListState): void {
    this.lists.set(state.url.split('?')[0], state);
  }

  clear(): void {
    this.lists.clear();
  }
}
