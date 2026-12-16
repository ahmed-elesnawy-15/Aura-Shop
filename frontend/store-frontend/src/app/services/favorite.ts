
import { Injectable, signal } from '@angular/core';
import { normalizeProductImageUrl, Product } from './product';

@Injectable({
  providedIn: 'root'
})
export class FavoriteService {
  private storageKey = 'store-favorites';
  private moneyVersionKey = 'store-favorites-money-version';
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
      const needsMoneyConversion =
        localStorage.getItem(this.moneyVersionKey) !== 'cents-v1';
      const favorites = (JSON.parse(savedFavorites) as Product[]).map(
        (product) =>
          normalizeProductImageUrl({
            ...product,
            price: needsMoneyConversion
              ? Math.round(product.price * 100)
              : product.price,
          }),
      );

      if (needsMoneyConversion) {
        this.saveFavorites(favorites);
      }

      return favorites;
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
    localStorage.setItem(this.moneyVersionKey, 'cents-v1');
    this.count.set(updatedFavorites.length);
  }

  saveFavorites(favorites: Product[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(favorites));
    localStorage.setItem(this.moneyVersionKey, 'cents-v1');
    this.count.set(favorites.length);
  }
}
