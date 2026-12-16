
import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartItem, CartService } from '../../services/cart';
import { ProductService } from '../../services/product';
import { StoreNavbar } from '../../shared/store-navbar';
import { TranslatePipe } from '../../shared/translate.pipe';
import { LocalizedCurrencyPipe } from '../../shared/localized-currency.pipe';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [RouterLink, StoreNavbar, TranslatePipe, LocalizedCurrencyPipe],
  templateUrl: './cart.html',
  styleUrl: './cart.css',
})
export class Cart implements OnInit {
  cartItems: CartItem[] = [];
  pricesChanged = false;
  unavailableProducts = false;
  refreshError = '';
  refreshingPrices = false;

  constructor(
    private cartService: CartService,
    private productService: ProductService,
    private cdr: ChangeDetectorRef,
  ) {
    this.loadCart();
  }

  ngOnInit(): void {
    this.refreshPrices();
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    this.refreshPrices();
  }

  refreshPrices(): void {
    if (this.refreshingPrices) {
      return;
    }

    const savedCart = this.cartService.getCart();
    if (savedCart.length === 0) {
      this.cartItems = [];
      return;
    }

    this.refreshingPrices = true;
    this.pricesChanged = false;
    this.unavailableProducts = false;
    this.refreshError = '';

    this.productService.getProducts().subscribe({
      next: (products) => {
        const productsById = new Map(products.map((product) => [product.id, product]));
        const currentCart = this.cartService.getCart();

        this.cartItems = currentCart.map((item) => {
          const currentProduct = productsById.get(item.product.id);

          if (!currentProduct) {
            this.unavailableProducts = true;
            return item;
          }

          if (currentProduct.price !== item.product.price) {
            this.pricesChanged = true;
          }

          return { ...item, product: currentProduct };
        });

        this.cartService.saveCart(this.cartItems);
        this.refreshingPrices = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error refreshing cart prices:', error);
        this.refreshError = 'Could not refresh cart prices. Prices may be outdated.';
        this.refreshingPrices = false;
        this.cdr.detectChanges();
      },
    });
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
      (cartItem) => cartItem.product.id !== item.product.id,
    );

    this.cartService.saveCart(this.cartItems);
    this.loadCart();
  }

  getTotal(): number {
    return this.cartItems.reduce(
      (total, item) => total + item.product.price * item.quantity,
      0,
    );
  }
}
