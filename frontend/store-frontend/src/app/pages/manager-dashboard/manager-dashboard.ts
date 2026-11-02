
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import {
  ManagerOrder,
  ManagerOrderService,
} from '../../services/manager-order';
import { Auth } from '../../services/auth';
import { TranslatePipe } from '../../shared/translate.pipe';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { LocalizedCurrencyPipe } from '../../shared/localized-currency.pipe';
import { LocalizedDatePipe } from '../../shared/localized-date.pipe';

@Component({
  selector: 'app-manager-dashboard',
  standalone: true,
  imports: [
    LocalizedCurrencyPipe,
    LocalizedDatePipe,
    FormsModule,
    RouterLink,
    RouterLinkActive,
    TranslatePipe,
    LanguageSwitcher,
  ],
  templateUrl: './manager-dashboard.html',
  styleUrl: './manager-dashboard.css',
})
export class ManagerDashboard implements OnInit {
  orders: ManagerOrder[] = [];
  loading = true;
  errorMessage = '';
  selectedOrder: ManagerOrder | null = null;
  managerNotes = '';
  savingNotes = false;
  notesMessage = '';
  notesErrorMessage = '';

  constructor(
    private orderService: ManagerOrderService,
    private cdr: ChangeDetectorRef,
    private auth: Auth,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.loadOrders();
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/manager/login']);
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

  updateStatus(order: ManagerOrder): void {
    const newStatus: 'opened' | 'closed' =
      order.status === 'opened' ? 'closed' : 'opened';

    this.orderService.updateOrderStatus(order.id, newStatus).subscribe({
      next: (response) => {
        order.status = response.data.status;

        if (this.selectedOrder?.id === order.id) {
          this.selectedOrder = response.data;
        }

        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error updating order status:', error);
        this.errorMessage = 'Could not update the order status.';
        this.cdr.detectChanges();
      },
    });
  }

  get totalOrders(): number {
    return this.orders.length;
  }

  get openOrders(): number {
    return this.orders.filter((order) => order.status === 'opened').length;
  }

  get closedOrders(): number {
    return this.orders.filter((order) => order.status === 'closed').length;
  }

  viewOrderDetails(order: ManagerOrder): void {
    this.selectedOrder = order;
    this.managerNotes = '';
    this.notesMessage = '';
    this.notesErrorMessage = '';
  }

  closeOrderDetails(): void {
    this.selectedOrder = null;
  }

  saveManagerNotes(): void {
    const order = this.selectedOrder;

    const note = this.managerNotes.trim();

    if (!order || this.savingNotes || !note) {
      return;
    }

    this.savingNotes = true;
    this.notesMessage = '';
    this.notesErrorMessage = '';

    this.orderService.addManagerNote(order.id, note).subscribe({
      next: (response) => {
        this.orders = this.orders.map((item) =>
          item.id === order.id ? response.data : item,
        );

        if (this.selectedOrder?.id === order.id) {
          this.selectedOrder = response.data;
          this.managerNotes = '';
          this.notesMessage = 'Manager notes saved.';
        }

        this.savingNotes = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error saving manager notes:', error);
        this.notesErrorMessage =
          error.error?.message || 'Could not save manager notes.';
        this.savingNotes = false;
        this.cdr.detectChanges();
      },
    });
  }
}
