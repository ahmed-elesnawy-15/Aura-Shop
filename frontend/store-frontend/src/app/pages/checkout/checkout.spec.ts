import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { OrderService } from '../../services/order';
import { Checkout } from './checkout';

describe('Checkout', () => {
  let component: Checkout;
  let fixture: ComponentFixture<Checkout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: OrderService,
          useValue: {
            getPaymentStatus: () =>
              of({
                success: true,
                paymentStatus: 'paid',
                fulfillmentStatus: 'unfulfillable',
                refundStatus: 'failed',
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Checkout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows a price warning only for a PRICE_CHANGED response', () => {
    component['handleCheckoutError'](
      {
        error: {
          code: 'PRICE_CHANGED',
          message: 'A product price changed.',
          items: [{ name: 'Test Product' }],
        },
      },
      'Could not start checkout.',
    );

    expect(component.priceChangedMessage).toBe('A product price changed.');
    expect(component.errorMessage).toBe('');
  });

  it('shows a named out-of-stock item without treating it as a price change', () => {
    const response = {
      error: {
        code: 'OUT_OF_STOCK',
        message: 'The requested product quantity is not available.',
        items: [{ productId: 7, name: 'Weekend Layer' }],
      },
    };

    expect(response.error.items).toEqual([
      { productId: 7, name: 'Weekend Layer' },
    ]);

    component['handleCheckoutError'](
      response,
      'Could not start checkout.',
    );

    expect(component.priceChangedMessage).toBe('');
    expect(component.outOfStockItemName).toBe('Weekend Layer');
    expect(component.errorMessage).toBe(
      'This item is out of stock. Adjust the quantity in your cart.',
    );
  });

  it('distinguishes a failed refund from a refund still processing', () => {
    component['verifyPayment']('cs_test_example');

    expect(component.message).toBe(
      'Payment was captured, but the refund could not be completed yet.',
    );
    expect(component.messageIsWarning).toBe(true);
  });
});
