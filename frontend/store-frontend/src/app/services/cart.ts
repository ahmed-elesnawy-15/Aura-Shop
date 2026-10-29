import { Injectable } from '@angular/core';
import { Product } from './product';

export interface CartItem {
  product: Product;
  quantity: number;
}

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private storageKey = 'store-cart';

  getCart(): CartItem[] {
    const savedCart = localStorage.getItem(this.storageKey);

    if (!savedCart) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(savedCart);

      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed as CartItem[];
    } catch {
      return [];
    }
  }

  addToCart(product: Product): void {
    const cart = this.getCart();

    const existingItem = cart.find((item) => item.product.id === product.id);

    if (existingItem) {
      existingItem.quantity++;
    } else {
      cart.push({
        product: product,
        quantity: 1,
      });
    }

    localStorage.setItem(this.storageKey, JSON.stringify(cart));
  }

  saveCart(cart: CartItem[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(cart));
  }

  getCartCount(): number {
    return this.getCart().reduce((total, item) => total + item.quantity, 0);
  }
}
