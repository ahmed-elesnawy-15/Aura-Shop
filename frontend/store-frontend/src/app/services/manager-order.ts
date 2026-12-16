
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
}

export type FulfillmentStatus =
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface ManagerOrder {
  id: number;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  managerNotes: string[];
  items: OrderItem[];
  totalPrice: number;
  fulfillmentStatus: FulfillmentStatus;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'not_required';
  createdAt: string;
}

interface OrdersResponse {
  success: boolean;
  count: number;
  pagination?: {
    totalPages: number;
  };
  data: ManagerOrder[];
}

interface OrderResponse {
  success: boolean;
  message: string;
  data: ManagerOrder;
}

@Injectable({
  providedIn: 'root',
})
export class ManagerOrderService {
  private apiUrl = `${environment.apiUrl}/orders`;

  constructor(private http: HttpClient) {}

  getOrders(): Observable<ManagerOrder[]> {
    return this.getOrdersPage(1).pipe(
      switchMap((firstPage) => {
        const totalPages = firstPage.pagination?.totalPages ?? 1;
        const remainingPages = Array.from(
          { length: Math.max(totalPages - 1, 0) },
          (_, index) => this.getOrdersPage(index + 2),
        );

        if (remainingPages.length === 0) {
          return of(firstPage.data);
        }

        return forkJoin(remainingPages).pipe(
          map((pages) => [
            ...firstPage.data,
            ...pages.flatMap((page) => page.data),
          ]),
        );
      }),
    );
  }

  updateFulfillmentStatus(
    id: number,
    fulfillmentStatus: FulfillmentStatus,
  ): Observable<OrderResponse> {
    return this.http.patch<OrderResponse>(
      `${this.apiUrl}/${id}/status`,
      { fulfillmentStatus },
    );
  }

  addManagerNote(id: number, note: string): Observable<OrderResponse> {
    return this.http.patch<OrderResponse>(
      `${this.apiUrl}/${id}/notes`,
      { note },
    );
  }

  private getOrdersPage(page: number): Observable<OrdersResponse> {
    return this.http.get<OrdersResponse>(this.apiUrl, {
      params: { page, limit: 100 },
    });
  }
}
