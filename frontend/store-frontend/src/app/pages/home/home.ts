
import { ChangeDetectorRef, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Product, ProductService } from '../../services/product';
import { CartService } from '../../services/cart';
import { FavoriteService } from '../../services/favorite';
import { Category, CategoryService } from '../../services/category';
import { StoreNavbar } from '../../shared/store-navbar';
import { TranslatePipe } from '../../shared/translate.pipe';
import { LocalizedCurrencyPipe } from '../../shared/localized-currency.pipe';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, StoreNavbar, TranslatePipe, LocalizedCurrencyPipe],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  private toastTimeout?: ReturnType<typeof setTimeout>;

  favoriteIds: number[] = [];
  products: Product[] = [];
  categories: Category[] = [];
  selectedCategoryId: number | null = null;

  message = '';

  get filteredProducts(): Product[] {
    if (this.selectedCategoryId === null) {
      return this.products;
    }

    return this.products.filter(
      (product) => product.categoryId === this.selectedCategoryId,
    );
  }

  constructor(
    private productService: ProductService,
    private cartService: CartService,
    private favoriteService: FavoriteService,
    private categoryService: CategoryService,
    private cdr: ChangeDetectorRef,
  ) {
    this.loadProducts();
    this.loadCategories();

    this.loadFavorites();
  }

  loadProducts(): void {
    this.productService.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading products:', error);
      },
    });
  }

  loadCategories(): void {
    this.categoryService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading categories:', error);
      },
    });
  }

  getCategoryName(categoryId: number | null | undefined): string {
    const category = this.categories.find(
      (category) => category.id === categoryId,
    );

    return category ? category.name : 'Uncategorized';
  }

  loadFavorites(): void {
    this.favoriteIds = this.favoriteService
      .getFavorites()
      .map((product) => product.id);
  }

  toggleFavorite(product: Product): void {
    this.favoriteService.toggleFavorite(product);
    this.loadFavorites();
  }

  addToCart(product: Product): void {
  this.cartService.addToCart(product);

  this.message = product.name;

  if (this.toastTimeout) {
    clearTimeout(this.toastTimeout);
  }

  this.toastTimeout = setTimeout(() => {
    this.message = '';
    this.cdr.detectChanges();
  }, 3000);
}
}
