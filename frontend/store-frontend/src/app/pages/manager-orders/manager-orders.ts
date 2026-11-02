
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  ManagerOrder,
  ManagerOrderService,
} from '../../services/manager-order';
import { TranslatePipe } from '../../shared/translate.pipe';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { LocalizedCurrencyPipe } from '../../shared/localized-currency.pipe';
import { LocalizedDatePipe } from '../../shared/localized-date.pipe';

@Component({
  selector: 'app-manager-orders',
  standalone: true,
  imports: [RouterLink, TranslatePipe, LanguageSwitcher, LocalizedCurrencyPipe, LocalizedDatePipe],
  templateUrl: './manager-orders.html',
  styleUrl: './manager-orders.css',
})
export class ManagerOrdersPage implements OnInit {
  orders: ManagerOrder[] = [];
  loading = true;
  errorMessage = '';
  successMessage = '';
  updatingOrderId: number | null = null;

  constructor(
    private orderService: ManagerOrderService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.loading = true;
    this.errorMessage = '';

    this.orderService.getOrders().subscribe({
      next: (orders) => {
        this.orders = orders;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading orders:', error);
        this.errorMessage = 'Could not load orders. Please try again.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  changeStatus(order: ManagerOrder): void {
    const newStatus: 'opened' | 'closed' =
      order.status === 'opened' ? 'closed' : 'opened';

    this.updatingOrderId = order.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.orderService.updateOrderStatus(order.id, newStatus).subscribe({
      next: (response) => {
        this.orders = this.orders.map((item) =>
          item.id === order.id ? response.data : item,
        );

        this.successMessage = response.message;
        this.updatingOrderId = null;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error updating order status:', error);
        this.errorMessage =
          error.error?.message || 'Could not update order status.';
        this.updatingOrderId = null;
        this.cdr.detectChanges();
      },
    });
  }
}
