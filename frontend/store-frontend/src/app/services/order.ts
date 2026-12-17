
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface OrderRequest {
  customerName: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  items: {
    productId: number;
    quantity: number;
    price: number;
  }[];
}

export interface OrderQuoteRequest {
  items: {
    productId: number;
    quantity: number;
  }[];
}

export interface OrderQuoteResponse {
  success: boolean;
  data: {
    items: {
      productId: number;
      price: number;
    }[];
    totalPrice: number;
  };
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
  fulfillmentStatus?: 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'unfulfillable';
  refundStatus?: 'not_required' | 'pending' | 'processing' | 'refunded' | 'failed';
}

@Injectable({
  providedIn: 'root',
})
export class OrderService {
  private apiUrl = `${environment.apiUrl}/orders`;

  constructor(private http: HttpClient) {}

  getQuote(quote: OrderQuoteRequest): Observable<OrderQuoteResponse> {
    return this.http.post<OrderQuoteResponse>(`${this.apiUrl}/quote`, quote);
  }

  createOrder(order: OrderRequest): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(this.apiUrl, order);
  }

  getPaymentStatus(sessionId: string): Observable<PaymentStatusResponse> {
    return this.http.get<PaymentStatusResponse>(
      `${this.apiUrl}/payment-status/${encodeURIComponent(sessionId)}`,
    );
  }
}
