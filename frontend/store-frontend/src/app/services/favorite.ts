
import { Injectable, signal } from '@angular/core';
import { normalizeProductImageUrl, Product } from './product';

@Injectable({
  providedIn: 'root'
})
export class FavoriteService {
  private storageKey = 'store-favorites';
  readonly count = signal(0);

  constructor() {
    this.count.set(this.getFavorites().length);
  }

  getFavorites(): Product[] {
    const savedFavorites = localStorage.getItem(this.storageKey);

    if (!savedFavorites) {
      return [];
    }

    try {
      return (JSON.parse(savedFavorites) as Product[]).map(
        normalizeProductImageUrl,
      );
    } catch {
      return [];
    }
  }

  isFavorite(productId: number): boolean {
    return this.getFavorites().some(
      product => product.id === productId
    );
  }

  toggleFavorite(product: Product): void {
    const favorites = this.getFavorites();

    const exists = favorites.some(
      item => item.id === product.id
    );

    const updatedFavorites = exists
      ? favorites.filter(item => item.id !== product.id)
      : [...favorites, product];

    localStorage.setItem(
      this.storageKey,
      JSON.stringify(updatedFavorites)
    );
    this.count.set(updatedFavorites.length);
  }
}
