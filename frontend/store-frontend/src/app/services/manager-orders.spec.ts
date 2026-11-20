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

  it('sends manager order status updates to the API', () => {
    service.updateOrderStatus(42, 'closed').subscribe();

    const request = http.expectOne('http://localhost:3000/api/orders/42/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'closed' });
    request.flush({
      success: true,
      message: 'Order status updated successfully.',
      data: {},
    });
  });
});
