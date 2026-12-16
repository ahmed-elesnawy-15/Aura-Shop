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

    const request = http.expectOne(
      (candidate) =>
        candidate.url === 'http://localhost:3000/api/orders' &&
        candidate.params.get('page') === '1' &&
        candidate.params.get('limit') === '100',
    );
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      count: 0,
      pagination: { totalPages: 1 },
      data: [],
    });

    expect(orders).toEqual([]);
  });

  it('sends fulfillment status updates without a payment status field', () => {
    let response: unknown;

    service
      .updateFulfillmentStatus(7, 'shipped')
      .subscribe((result) => (response = result));

    const request = http.expectOne(
      'http://localhost:3000/api/orders/7/status',
    );
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ fulfillmentStatus: 'shipped' });
    request.flush({
      success: true,
      message: 'Order status updated successfully.',
      data: {
        id: 7,
        fulfillmentStatus: 'shipped',
        paymentStatus: 'pending',
      },
    });

    expect(response).toEqual({
      success: true,
      message: 'Order status updated successfully.',
      data: {
        id: 7,
        fulfillmentStatus: 'shipped',
        paymentStatus: 'pending',
      },
    });
  });
});
