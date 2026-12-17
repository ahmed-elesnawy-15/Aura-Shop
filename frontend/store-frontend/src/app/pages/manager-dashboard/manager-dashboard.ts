
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import {
  FulfillmentStatus,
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
  statusUpdateError = '';
  updatingOrderId: number | null = null;
  refundingOrderId: number | null = null;
  restockingOrderId: number | null = null;
  notifyingOrderId: number | null = null;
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

  updateStatus(order: ManagerOrder, fulfillmentStatus: FulfillmentStatus): void {
    if (
      this.updatingOrderId === order.id ||
      order.fulfillmentStatus === fulfillmentStatus
    ) {
      return;
    }

    this.statusUpdateError = '';
    this.updatingOrderId = order.id;

    this.orderService
      .updateFulfillmentStatus(order.id, fulfillmentStatus)
      .subscribe({
        next: (response) => {
          Object.assign(order, response.data);

          if (this.selectedOrder?.id === order.id) {
            this.selectedOrder = response.data;
          }

          this.updatingOrderId = null;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Error updating order status:', error);
          this.statusUpdateError = 'Could not update the order status.';
          this.updatingOrderId = null;
          this.cdr.detectChanges();
        },
      });
  }

  retryRefund(order: ManagerOrder): void {
    if (this.refundingOrderId !== null) {
      return;
    }

    this.statusUpdateError = '';
    this.refundingOrderId = order.id;
    this.orderService.retryRefund(order.id).subscribe({
      next: (response) => {
        Object.assign(order, response.data);
        if (this.selectedOrder?.id === order.id) {
          this.selectedOrder = response.data;
        }
        this.refundingOrderId = null;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error retrying order refund:', error);
        this.statusUpdateError = 'Could not retry the refund.';
        this.refundingOrderId = null;
        this.cdr.detectChanges();
      },
    });
  }

  retryRestock(order: ManagerOrder): void {
    if (this.restockingOrderId !== null) {
      return;
    }

    this.statusUpdateError = '';
    this.restockingOrderId = order.id;
    this.orderService.retryRestock(order.id).subscribe({
      next: (response) => {
        Object.assign(order, response.data);
        if (this.selectedOrder?.id === order.id) {
          this.selectedOrder = response.data;
        }
        this.restockingOrderId = null;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error retrying order restock:', error);
        this.statusUpdateError = 'Could not restock the order.';
        this.restockingOrderId = null;
        this.cdr.detectChanges();
      },
    });
  }

  retryUnfulfillableNotification(order: ManagerOrder): void {
    if (this.notifyingOrderId !== null) {
      return;
    }

    this.statusUpdateError = '';
    this.notifyingOrderId = order.id;
    this.orderService.retryUnfulfillableNotification(order.id).subscribe({
      next: (response) => {
        Object.assign(order, response.data);
        if (this.selectedOrder?.id === order.id) {
          this.selectedOrder = response.data;
        }
        this.notifyingOrderId = null;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error retrying order notification:', error);
        this.statusUpdateError = 'Could not retry the order notification.';
        this.notifyingOrderId = null;
        this.cdr.detectChanges();
      },
    });
  }

  get totalOrders(): number {
    return this.orders.length;
  }

  get processingOrders(): number {
    return this.orders.filter(
      (order) => order.fulfillmentStatus === 'processing',
    ).length;
  }

  get shippedOrders(): number {
    return this.orders.filter(
      (order) => order.fulfillmentStatus === 'shipped',
    ).length;
  }

  get deliveredOrders(): number {
    return this.orders.filter(
      (order) => order.fulfillmentStatus === 'delivered',
    ).length;
  }

  get cancelledOrders(): number {
    return this.orders.filter(
      (order) => order.fulfillmentStatus === 'cancelled',
    ).length;
  }

  get needsActionOrders(): number {
    return this.orders.filter(
      (order) =>
        order.fulfillmentStatus === 'unfulfillable' ||
        order.refundStatus === 'pending' ||
        order.refundStatus === 'failed' ||
        order.inventoryDeductionStatus === 'restock_failed' ||
        order.unfulfillableEmailStatus === 'failed',
    ).length;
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
