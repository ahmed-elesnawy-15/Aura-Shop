
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
}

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
  status: 'opened' | 'closed';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'not_required';
  createdAt: string;
}

interface OrdersResponse {
  success: boolean;
  count: number;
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
  private apiUrl = 'http://localhost:3000/api/orders';

  constructor(private http: HttpClient) {}

  getOrders(): Observable<ManagerOrder[]> {
    return this.http
      .get<OrdersResponse>(this.apiUrl)
      .pipe(map((response) => response.data));
  }

  updateOrderStatus(
    id: number,
    status: 'opened' | 'closed',
  ): Observable<OrderResponse> {
    return this.http.patch<OrderResponse>(
      `${this.apiUrl}/${id}/status`,
      { status },
    );
  }

  addManagerNote(id: number, note: string): Observable<OrderResponse> {
    return this.http.patch<OrderResponse>(
      `${this.apiUrl}/${id}/notes`,
      { note },
    );
  }
}
