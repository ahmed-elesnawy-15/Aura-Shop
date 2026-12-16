
import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { Product, ProductService } from '../../services/product';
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
export class Favorites implements OnInit {
  favoriteProducts: Product[] = [];
  priceChanged = false;
  unavailableFavorites = false;
  refreshError = '';
  refreshing = false;

  constructor(
    private favoriteService: FavoriteService,
    private productService: ProductService,
    private cdr: ChangeDetectorRef,
  ) {
    this.favoriteProducts = this.favoriteService.getFavorites();
  }

  ngOnInit(): void {
    this.refreshFavorites();
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    this.refreshFavorites();
  }

  refreshFavorites(): void {
    if (this.refreshing) {
      return;
    }

    const savedFavorites = this.favoriteService.getFavorites();

    if (savedFavorites.length === 0) {
      this.favoriteProducts = [];
      return;
    }

    this.refreshing = true;
    this.priceChanged = false;
    this.unavailableFavorites = false;
    this.refreshError = '';

    this.productService.getProducts().subscribe({
      next: (products) => {
        const productsById = new Map(products.map((product) => [product.id, product]));

        const refreshedFavorites = savedFavorites
          .map((favorite) => {
            const currentProduct = productsById.get(favorite.id);

            if (!currentProduct) {
              this.unavailableFavorites = true;
              return null;
            }

            if (favorite.price !== currentProduct.price) {
              this.priceChanged = true;
            }

            return currentProduct;
          })
          .filter((product): product is Product => product !== null);

        this.favoriteProducts = refreshedFavorites;
        this.favoriteService.saveFavorites(this.favoriteProducts);
        this.refreshing = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error refreshing favorite products:', error);
        this.refreshError =
          'Could not refresh favorite prices. Prices may be outdated.';
        this.refreshing = false;
        this.cdr.detectChanges();
      },
    });
  }

  removeFavorite(product: Product): void {
    this.favoriteService.toggleFavorite(product);
    this.favoriteProducts = this.favoriteService.getFavorites();
  }
}
