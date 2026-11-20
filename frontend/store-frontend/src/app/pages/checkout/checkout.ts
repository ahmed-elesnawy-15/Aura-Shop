import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { CartService, CartItem } from '../../services/cart';
import { OrderService, OrderRequest } from '../../services/order';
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

  constructor(
    private cartService: CartService,
    private orderService: OrderService,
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
    }
  }

  private verifyPayment(sessionId: string): void {
    this.submitting = true;
    this.orderService.getPaymentStatus(sessionId).subscribe({
      next: (response) => {
        if (response.paymentStatus === 'paid') {
          this.cartService.saveCart([]);
          this.loadCart();
          this.message = 'Payment successful. Your order is confirmed.';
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

    this.totalPrice = this.cartItems.reduce(
      (total, item) => total + item.product.price * item.quantity,
      0,
    );
  }

  placeOrder(): void {
    this.message = '';
    this.errorMessage = '';
    this.messageIsWarning = false;

    if (this.submitting) {
      return;
    }

    if (this.cartItems.length === 0) {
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

        this.errorMessage =
          error.error?.message || 'Could not start checkout. Please try again.';
        this.submitting = false;
        this.cdr.detectChanges();
      },
    });
  }
}
