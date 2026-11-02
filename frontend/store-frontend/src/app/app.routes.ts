import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { Cart } from './pages/cart/cart';
import { Favorites } from './pages/favorites/favorites';
import { ProductDetails } from './pages/product-details/product-details';
import { Checkout } from './pages/checkout/checkout';
import { ManagerDashboard } from './pages/manager-dashboard/manager-dashboard';
import { ManagerProducts } from './pages/manager-products/manager-products';
import { ManagerCategories } from './pages/manager-categories/manager-categories';
import { ManagerOrdersPage } from './pages/manager-orders/manager-orders';
import { ManagerLogin } from './pages/manager-login/manager-login';
import { authGuard } from './guards/auth-guard';

export const routes: Routes = [
  { path: '', component: Home },
  { path: 'products/:id', component: ProductDetails },
  { path: 'cart', component: Cart },
  { path: 'favorites', component: Favorites },
  { path: 'checkout', component: Checkout },
  { path: 'manager/login', component: ManagerLogin },

  { path: 'manager', component: ManagerDashboard, canActivate: [authGuard] },

  { path: 'manager/products', component: ManagerProducts, canActivate: [authGuard] },

  { path: 'manager/categories', component: ManagerCategories, canActivate: [authGuard] },

  { path: 'manager/orders', component: ManagerOrdersPage, canActivate: [authGuard] },

  { path: '**', redirectTo: '' },
];
