import { Pipe, PipeTransform } from '@angular/core';
import { CatalogOption } from './models';

/** The name of a grade or subject. Shows the code itself until the names arrive. */
@Pipe({ name: 'optionName' })
export class OptionNamePipe implements PipeTransform {
  transform(code: string, options: CatalogOption[] | undefined): string {
    return options?.find((it) => it.code === code)?.name ?? code;
  }
}
