import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs';

/** Counts what was saved from this page, so an audit log on it knows when to load again. */
@Injectable({ providedIn: 'root' })
export class Changes {
  readonly count = signal(0);
}

export const changesInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.method === 'GET' || request.url.startsWith('/api/auth/')) return next(request);
  const changes = inject(Changes);
  return next(request).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) changes.count.update((count) => count + 1);
    }),
  );
};
