import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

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
  emailFailed = false;
  submitting = false;

  constructor(
    private cartService: CartService,
    private orderService: OrderService,
    private router: Router,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadCart();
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
    this.emailFailed = false;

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
        this.cartService.saveCart([]);
        this.cartItems = [];
        this.totalPrice = 0;

        this.message = response.message || 'Order placed successfully!';
        this.emailFailed = response.emailSent === false;
        this.submitting = false;

        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error placing order:', error);

        this.errorMessage = error.error?.message || 'Could not place your order. Please try again.';

        this.submitting = false;
        this.cdr.detectChanges();
      },
    });
  }
}
