import { Injectable, signal } from '@angular/core';
import { normalizeProductImageUrl, Product } from './product';

export interface CartItem {
  product: Product;
  quantity: number;
}

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private storageKey = 'store-cart';
  readonly count = signal(0);

  constructor() {
    this.count.set(this.getCart().reduce((total, item) => total + item.quantity, 0));
  }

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

      return (parsed as CartItem[]).map((item) => ({
        ...item,
        product: normalizeProductImageUrl(item.product),
      }));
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

    this.saveCart(cart);
  }

  saveCart(cart: CartItem[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(cart));
    this.count.set(cart.reduce((total, item) => total + item.quantity, 0));
  }

  getCartCount(): number {
    return this.count();
  }
}
