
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
  emailSent?: boolean;
  data?: {
    id: number;
    status: string;
    totalPrice: number;
  };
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
}
