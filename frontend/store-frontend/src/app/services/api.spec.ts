import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { ApiService } from './api';

describe('ApiService', () => {
  let service: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('requests the backend health endpoint', () => {
    let response: unknown;

    service.checkHealth().subscribe((result) => (response = result));

    const request = http.expectOne(
      (candidate) =>
        candidate.url === 'http://localhost:3000/api/health' &&
        candidate.params.keys().length === 0,
    );
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, message: 'Store API is healthy' });

    expect(response).toEqual({
      success: true,
      message: 'Store API is healthy',
    });
  });
});
