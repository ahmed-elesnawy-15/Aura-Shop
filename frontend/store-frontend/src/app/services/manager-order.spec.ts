import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ManagerOrderService } from './manager-order';

describe('ManagerOrderService', () => {
  let service: ManagerOrderService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ManagerOrderService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('loads manager orders and unwraps the API response', () => {
    let orders: unknown;

    service.getOrders().subscribe((result) => (orders = result));

    const request = http.expectOne('http://localhost:3000/api/orders');
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, count: 0, data: [] });

    expect(orders).toEqual([]);
  });
});
