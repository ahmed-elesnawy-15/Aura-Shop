
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface OrderRequest {
  customerName: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  items: {
    productId: number;
    quantity: number;
  }[];
}

export interface OrderResponse {
  success: boolean;
  message: string;
  data?: {
    orderId: number;
    checkoutUrl: string;
  };
}

export interface PaymentStatusResponse {
  success: boolean;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'not_required';
}

@Injectable({
  providedIn: 'root',
})
export class OrderService {
  private apiUrl = 'http://localhost:3000/api/orders';

  constructor(private http: HttpClient) {}

  createOrder(order: OrderRequest): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(this.apiUrl, order);
  }

  getPaymentStatus(sessionId: string): Observable<PaymentStatusResponse> {
    return this.http.get<PaymentStatusResponse>(
      `${this.apiUrl}/payment-status/${encodeURIComponent(sessionId)}`,
    );
  }
}
