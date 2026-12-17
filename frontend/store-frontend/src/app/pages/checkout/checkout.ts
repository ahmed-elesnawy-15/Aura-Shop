import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { CartService, CartItem } from '../../services/cart';
import { OrderService, OrderRequest } from '../../services/order';
import { ProductService } from '../../services/product';
import { StoreNavbar } from '../../shared/store-navbar';
import { TranslatePipe } from '../../shared/translate.pipe';
import { LocalizedCurrencyPipe } from '../../shared/localized-currency.pipe';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [RouterLink, FormsModule, StoreNavbar, TranslatePipe, LocalizedCurrencyPipe],
  templateUrl: './checkout.html',
  styleUrl: './checkout.css',
})
export class Checkout implements OnInit {
  cartItems: CartItem[] = [];
  totalPrice = 0;

  customerName = '';
  phone = '';
  email = '';
  address = '';
  notes = '';

  message = '';
  errorMessage = '';
  messageIsWarning = false;
  submitting = false;
  pricingLoading = false;
  pricingReady = false;
  priceChangedMessage = '';
  outOfStockItemName = '';

  constructor(
    private cartService: CartService,
    private orderService: OrderService,
    private productService: ProductService,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadCart();

    const queryParams = this.route.snapshot.queryParamMap;
    const payment = queryParams.get('payment');

    if (payment === 'cancelled') {
      this.message = 'Payment was cancelled. Your cart is still here.';
      this.messageIsWarning = true;
    }

    if (payment === 'success') {
      const sessionId = queryParams.get('session_id');
      if (sessionId) {
        this.verifyPayment(sessionId);
      } else {
        this.errorMessage = 'Could not verify the payment. Please try again.';
      }
    } else {
      this.refreshCartPrices();
    }
  }

  private verifyPayment(sessionId: string): void {
    this.submitting = true;
    this.orderService.getPaymentStatus(sessionId).subscribe({
      next: (response) => {
        if (response.paymentStatus === 'paid') {
          this.cartService.saveCart([]);
          this.loadCart();
          if (response.fulfillmentStatus === 'unfulfillable') {
            this.message =
              response.refundStatus === 'refunded'
                ? 'Your payment was refunded because an item was out of stock.'
                : response.refundStatus === 'failed'
                  ? 'Payment was captured, but the refund could not be completed yet.'
                  : 'Payment was captured, but an item was unavailable. A refund is being processed.';
            this.messageIsWarning = true;
          } else {
            this.message = 'Payment successful. Your order is confirmed.';
          }
        } else if (response.paymentStatus === 'pending') {
          this.message = 'Your payment is still processing. Your cart has not been cleared.';
          this.messageIsWarning = true;
        } else {
          this.message = 'Payment was not completed. Your cart is still here.';
          this.messageIsWarning = true;
        }

        this.submitting = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error verifying payment:', error);
        this.errorMessage =
          error.error?.message || 'Could not verify the payment. Please try again.';
        this.submitting = false;
        this.cdr.detectChanges();
      },
    });
  }

  loadCart(): void {
    this.cartItems = this.cartService.getCart();
    this.totalPrice = 0;
    this.pricingReady = false;
  }

  private refreshCartPrices(showPriceWarning = true): void {
    if (this.cartItems.length === 0) {
      this.pricingLoading = false;
      this.pricingReady = false;
      return;
    }

    const savedItems = this.cartItems;
    this.pricingLoading = true;
    this.pricingReady = false;
    this.errorMessage = '';

    this.productService.getProducts().subscribe({
      next: (products) => {
        const productsById = new Map(products.map((product) => [product.id, product]));
        const refreshedItems = savedItems.map((item) => {
          const product = productsById.get(item.product.id);
          return product ? { ...item, product } : null;
        });

        if (refreshedItems.some((item) => item === null)) {
          this.errorMessage =
            'A cart product is no longer available. Return to your cart and remove it.';
          this.pricingLoading = false;
          this.cdr.detectChanges();
          return;
        }

        const availableItems = refreshedItems.filter(
          (item): item is CartItem => item !== null,
        );

        this.orderService
          .getQuote({
            items: availableItems.map((item) => ({
              productId: item.product.id,
              quantity: item.quantity,
            })),
          })
          .subscribe({
            next: (quote) => {
              const quotedPrices = new Map(
                quote.data.items.map((item) => [item.productId, item.price]),
              );
              const priceChanged = availableItems.some((item) => {
                const currentPrice = quotedPrices.get(item.product.id);
                return currentPrice === undefined || item.product.price !== currentPrice;
              });

              const quotedItems = availableItems.map((item) => ({
                ...item,
                product: {
                  ...item.product,
                  price: quotedPrices.get(item.product.id) ?? item.product.price,
                },
              }));

              if (showPriceWarning && priceChanged) {
                this.priceChangedMessage =
                  'A product price changed. Review the updated total before continuing.';
              }

              this.cartItems = quotedItems;
              this.cartService.saveCart(quotedItems);
              this.totalPrice = quote.data.totalPrice;
              this.pricingLoading = false;
              this.pricingReady = true;
              this.cdr.detectChanges();
            },
            error: (error) => {
              console.error('Error refreshing checkout prices:', error);
              this.handleCheckoutError(
                error,
                'Could not refresh prices. Please try again.',
              );
              this.pricingLoading = false;
              this.cdr.detectChanges();
            },
          });
      },
      error: (error) => {
        console.error('Error refreshing checkout products:', error);
        this.errorMessage =
          error.error?.message || 'Could not refresh prices. Please try again.';
        this.pricingLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  placeOrder(): void {
    this.message = '';
    this.errorMessage = '';
    this.outOfStockItemName = '';
    this.messageIsWarning = false;

    if (this.submitting) {
      return;
    }

    if (this.cartItems.length === 0 || !this.pricingReady) {
      this.errorMessage = 'Your cart is empty.';
      return;
    }

    const order: OrderRequest = {
      customerName: this.customerName.trim(),
      phone: this.phone.trim(),
      email: this.email.trim(),
      address: this.address.trim(),
      notes: this.notes.trim(),
      items: this.cartItems.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
        price: item.product.price,
      })),
    };

    if (!order.customerName || !order.phone || !order.email || !order.address) {
      this.errorMessage = 'Please complete all required fields.';
      return;
    }

    this.submitting = true;
    this.cdr.detectChanges();

    this.orderService.createOrder(order).subscribe({
      next: (response) => {
        const checkoutUrl = response.data?.checkoutUrl;
        if (!checkoutUrl) {
          this.errorMessage = 'Could not start checkout. Please try again.';
          this.submitting = false;
          this.cdr.detectChanges();
          return;
        }

        window.location.assign(checkoutUrl);
      },
      error: (error) => {
        console.error('Error starting Stripe Checkout:', error);

        this.submitting = false;

        this.handleCheckoutError(
          error,
          'Could not start checkout. Please try again.',
        );

        this.cdr.detectChanges();
      },
    });
  }

  private handleCheckoutError(error: {
    error?: {
      code?: string;
      message?: string;
      items?: { name?: string }[];
    };
  }, fallback: string): void {
    this.priceChangedMessage = '';
    this.outOfStockItemName = '';

    if (error.error?.code === 'PRICE_CHANGED') {
      this.priceChangedMessage =
        error.error.message ||
        'A product price changed. Review the updated total before continuing.';
      this.refreshCartPrices(false);
      return;
    }

    if (error.error?.code === 'OUT_OF_STOCK') {
      this.outOfStockItemName = error.error.items?.[0]?.name || '';
      this.errorMessage = 'This item is out of stock. Adjust the quantity in your cart.';
      return;
    }

    this.errorMessage = error.error?.message || fallback;
  }
}
