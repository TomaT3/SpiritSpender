import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeHub, settle } from '../testing/test-helpers';
import { AppComponent } from './app.component';
import { routes } from './app.routes';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;

  const element = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fakeHub();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)] });
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  it('shows the version of the server', async () => {
    TestBed.inject(HttpTestingController).expectOne('http://localhost:5000/api/VersionInformation')
      .flush({ version: '1.2.3', releaseNotesUrl: 'https://example.org' });
    await settle(fixture);

    expect(element().querySelector('.version')?.textContent).toContain('v1.2.3');
  });

  it.each([
    ['/', 'app-automatic-main', '/automatic'],
    ['/setup', 'app-setup-main', '/setup'],
    ['/unknown', 'app-page-not-found', '/unknown']
  ])('opens %s', async (url, selector, expectedUrl) => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    await settle(fixture);

    expect(router.url).toBe(expectedUrl);
    expect(element().querySelector(selector)).not.toBeNull();
  });
});
