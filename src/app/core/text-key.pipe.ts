import { Pipe, PipeTransform } from '@angular/core';
import { TextKey } from './i18n';

/** Lets templates look up keys such as 'role.ADMIN' that are built from a value. */
@Pipe({ name: 'textKey' })
export class TextKeyPipe implements PipeTransform {
  transform(key: string): TextKey {
    return key as TextKey;
  }
}
