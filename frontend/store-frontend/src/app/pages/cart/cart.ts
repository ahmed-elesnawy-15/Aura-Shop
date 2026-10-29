
import { Component } from '@angular/core';
import { CartItem, CartService } from '../../services/cart';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [],
  templateUrl: './cart.html',
  styleUrl: './cart.css'
})
export class Cart {
  cartItems: CartItem[] = [];

  constructor(private cartService: CartService) {
    this.loadCart();
  }

  loadCart(): void {
    this.cartItems = this.cartService.getCart();
  }

  increaseQuantity(item: CartItem): void {
    this.cartService.addToCart(item.product);
    this.loadCart();
  }

  decreaseQuantity(item: CartItem): void {
    if (item.quantity > 1) {
      item.quantity--;
      this.cartService.saveCart(this.cartItems);
    } else {
      this.removeItem(item);
    }

    this.loadCart();
  }

  removeItem(item: CartItem): void {
    this.cartItems = this.cartItems.filter(
      cartItem => cartItem.product.id !== item.product.id
    );

    this.cartService.saveCart(this.cartItems);
  }

  getTotal(): number {
    return this.cartItems.reduce(
      (total, item) => total + item.product.price * item.quantity,
      0
    );
  }
}
