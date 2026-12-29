import { Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Avatar } from '../core/avatar';
import { I18n } from '../core/i18n';
import { ListPage } from '../core/list-page';
import { LoadState } from '../core/load-state';
import { OptionNamePipe } from '../core/option-name.pipe';
import { Pager } from '../core/pager';
import { SortHeader } from '../core/sort-header';
import { TextKeyPipe } from '../core/text-key.pipe';

/** The children of all users. Read only, because users manage them in the app. */
@Component({
  selector: 'app-children',
  imports: [Avatar, LoadState, OptionNamePipe, Pager, RouterLink, SortHeader, TextKeyPipe],
  templateUrl: './children.html',
})
export class ChildrenPage extends ListPage {
  protected readonly i18n = inject(I18n);
  private readonly api = inject(Api);

  readonly grade = input<string>();

  protected readonly grades = rxResource({ params: () => this.i18n.language(), stream: () => this.api.catalogOptions('grades') });
  protected readonly children = rxResource({
    params: () => ({ search: this.q() ?? '', grade: this.grade() ?? '', sort: this.sort() ?? '', page: this.pageNumber(), size: this.size() }),
    stream: ({ params }) => this.api.allChildren(params),
  });
  protected readonly shown = this.keepRows(this.children);

  protected selected(event: Event): string | null {
    return (event.target as HTMLSelectElement).value || null;
  }
}
