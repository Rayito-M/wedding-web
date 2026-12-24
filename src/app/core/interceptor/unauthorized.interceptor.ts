import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError } from 'rxjs';
import { isOutdatedClientError } from '../helper/outdated-client';
import { AppUpdateService } from '../service/app-update.service';
import { TokenStorageService } from '../service/token-storage.service';

export const unauthorizedInterceptor: HttpInterceptorFn = (req, next) => {
  // Skip interceptor for translation files to avoid circular dependency during init
  if (req.url.includes('/i18n/')) {
    return next(req);
  }

  const tokenStorage = inject(TokenStorageService);
  const router = inject(Router);
  const appUpdate = inject(AppUpdateService);

  return next(req).pipe(
    catchError((error) => {
      if (error.status === 401) {
        tokenStorage.clear();
        router.navigate(['/login']);
      }
      // Hub ADR-0037 §7 (T294): this bundle is too old for the API. Still
      // rethrown below, so the calling screen clears its own loading state.
      if (isOutdatedClientError(error)) {
        appUpdate.requireReload();
      }
      throw error;
    })
  );
};
