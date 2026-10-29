
import { Component } from '@angular/core';
import { Product } from '../../services/product';
import { FavoriteService } from '../../services/favorite';

@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [],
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
