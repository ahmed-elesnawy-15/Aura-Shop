import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { Auth } from '../services/auth';
import { CartService } from '../services/cart';
import { FavoriteService } from '../services/favorite';
import { LanguageSwitcher } from './language-switcher';
import { TranslatePipe } from './translate.pipe';

@Component({
  selector: 'app-store-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LanguageSwitcher, TranslatePipe],
  templateUrl: './store-navbar.html',
  styleUrl: './store-navbar.css',
})
export class StoreNavbar {
  isManagerLoggedIn: boolean;

  constructor(
    private cartService: CartService,
    private favoriteService: FavoriteService,
    private auth: Auth,
    private router: Router,
  ) {
    this.isManagerLoggedIn = this.auth.isLoggedIn();
  }

  get cartCount(): number {
    return this.cartService.count();
  }

  get favoriteCount(): number {
    return this.favoriteService.count();
  }

  logoutManager(): void {
    this.auth.logout();
    this.isManagerLoggedIn = false;
    this.router.navigate(['/']);
  }
}
