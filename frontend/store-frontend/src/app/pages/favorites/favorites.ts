
import { Component } from '@angular/core';
import { Product } from '../../services/product';
import { FavoriteService } from '../../services/favorite';
import { StoreNavbar } from '../../shared/store-navbar';
import { TranslatePipe } from '../../shared/translate.pipe';
import { RouterLink } from '@angular/router';
import { LocalizedCurrencyPipe } from '../../shared/localized-currency.pipe';

@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [StoreNavbar, TranslatePipe, RouterLink, LocalizedCurrencyPipe],
  templateUrl: './favorites.html',
  styleUrl: './favorites.css'
})
export class Favorites {
  favoriteProducts: Product[] = [];

  constructor(private favoriteService: FavoriteService) {
    this.loadFavorites();
  }

  loadFavorites(): void {
    this.favoriteProducts = this.favoriteService.getFavorites();
  }

  removeFavorite(product: Product): void {
    this.favoriteService.toggleFavorite(product);
    this.loadFavorites();
  }
}
