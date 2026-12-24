import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppUpdateService } from '../service/app-update.service';
import { unauthorizedInterceptor } from './unauthorized.interceptor';

/** The body `wedding-api`'s `AllExceptionsFilter` writes around an exception's own response. */
const body = (statusCode: number, message: unknown) => ({
  statusCode,
  timestamp: '2026-12-24T12:00:00.000Z',
  path: '/v1/profile',
  message,
});

describe('unauthorizedInterceptor — too-old-client error (T294)', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let appUpdate: AppUpdateService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([unauthorizedInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    appUpdate = TestBed.inject(AppUpdateService);
  });

  function fail(status: number, payload: unknown): { status?: number } {
    const seen: { status?: number } = {};
    http.get('/v1/profile').subscribe({ error: (e) => (seen.status = e.status) });
    backend.expectOne('/v1/profile').flush(payload as object, { status, statusText: 'error' });
    return seen;
  }

  it('offers a reload on 426 + CLIENT_OUTDATED, and still hands the caller its error', () => {
    const seen = fail(426, body(426, { code: 'CLIENT_OUTDATED' }));
    expect(appUpdate.promptOpen()).toBe(true);
    expect(seen.status).toBe(426);
  });

  it.each([
    ['a 426 without the code (e.g. a proxy)', 426, body(426, 'Upgrade Required')],
    ['a 426 with no body', 426, null],
    ['the code on a generic 400', 400, body(400, { code: 'CLIENT_OUTDATED' })],
    ['a plain 500', 500, body(500, 'Internal server error')],
  ])('stays silent for %s', (_label, status, payload) => {
    const seen = fail(status, payload);
    expect(appUpdate.promptOpen()).toBe(false);
    expect(seen.status).toBe(status);
  });

  it('asks again on the next refused call after "Not now"', () => {
    fail(426, body(426, { code: 'CLIENT_OUTDATED' }));
    appUpdate.dismiss();
    expect(appUpdate.promptOpen()).toBe(false);
    fail(426, body(426, { code: 'CLIENT_OUTDATED' }));
    expect(appUpdate.promptOpen()).toBe(true);
  });
});
