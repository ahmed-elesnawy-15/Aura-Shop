import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { OrderRequest, OrderService } from './order';

describe('OrderService', () => {
  let service: OrderService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(OrderService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('starts checkout by posting customer and item details to the API', () => {
    const order: OrderRequest = {
      customerName: 'Test Customer',
      phone: '555-0100',
      email: 'customer@example.com',
      address: '1 Test Street',
      notes: '',
      items: [{ productId: 7, quantity: 2, price: 1250 }],
    };

    service.createOrder(order).subscribe();

    const request = http.expectOne('http://localhost:3000/api/orders');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(order);
    request.flush({
      success: true,
      message: 'Continue to Stripe to complete your payment.',
      data: { orderId: 42, checkoutUrl: 'https://checkout.stripe.com/test' },
    });
  });

  it('requests a server-calculated quote for the cart', () => {
    const quote = {
      items: [{ productId: 7, quantity: 2 }],
    };

    service.getQuote(quote).subscribe((response) => {
      expect(response.data.totalPrice).toBe(2500);
    });

    const request = http.expectOne('http://localhost:3000/api/orders/quote');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(quote);
    request.flush({
      success: true,
      data: {
        items: [{ productId: 7, price: 1250 }],
        totalPrice: 2500,
      },
    });
  });

  it('URL-encodes the Checkout Session ID when verifying payment', () => {
    service.getPaymentStatus('cs_test_abc/123').subscribe();

    const request = http.expectOne(
      'http://localhost:3000/api/orders/payment-status/cs_test_abc%2F123',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ success: true, paymentStatus: 'paid' });
  });
});
