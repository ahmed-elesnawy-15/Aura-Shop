import { ChangeDetectorRef, Component } from '@angular/core';
import { ApiService } from '../../services/api';
import { HealthResponse } from '../../services/api';
import { Product, ProductService } from '../../services/product';
import { CartService } from '../../services/cart';
import { FavoriteService } from '../../services/favorite';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  apiMessage = 'Connecting to backend...';
  storeName = 'Store';
  pageTitle = 'Discover Our Collection';
  description = 'Find the products you love, all in one place.';
  favoriteIds: number[] = [];

  products: Product[] = [];
  cartCount = 0;
  message = '';

  constructor(
    private productService: ProductService,
    private cartService: CartService,
    private favoriteService: FavoriteService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    this.productService.getProducts().subscribe({
      next: (products) => {
        this.products = products;
      },
      error: (error) => {
        console.error('Error loading products:', error);
      },
    });
    this.cartCount = this.cartService.getCartCount();
    this.loadFavorites();
    this.apiService.checkHealth().subscribe({
      next: (response) => {
        console.log('Backend response:', response);
        this.apiMessage = response.message;
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.apiMessage = 'Could not connect to the backend.';
        console.error('Backend connection error:', error);
      },
    });
  }

  loadFavorites(): void {
    this.favoriteIds = this.favoriteService.getFavorites().map((product) => product.id);
  }

  toggleFavorite(product: Product): void {
    this.favoriteService.toggleFavorite(product);
    this.loadFavorites();
  }
  addToCart(product: Product): void {
    this.cartService.addToCart(product);
    this.cartCount = this.cartService.getCartCount();
    this.message = `${product.name} added to cart!`;
  }
}
