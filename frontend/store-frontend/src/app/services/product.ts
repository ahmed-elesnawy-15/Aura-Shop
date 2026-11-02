
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  categoryId: number;
  imageUrl: string;
}

export interface ManagerProduct extends Product {
  quantity: number;
}

export interface ProductInput {
  name: string;
  description: string;
  price: number;
  quantity: number;
  categoryId: number;
  imageUrl: string;
}

interface ProductsResponse {
  success: boolean;
  count: number;
  data: Product[];
}

interface ManagerProductsResponse {
  success: boolean;
  count: number;
  data: ManagerProduct[];
}

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private apiUrl = 'http://localhost:3000/api/products';

  constructor(private http: HttpClient) {}

  getProducts(): Observable<Product[]> {
    return this.http
      .get<ProductsResponse>(this.apiUrl)
      .pipe(map((response) => response.data));
  }

  getProductById(id: number): Observable<Product> {
    return this.http
      .get<{ success: boolean; data: Product }>(
        `${this.apiUrl}/${id}`
      )
      .pipe(map((response) => response.data));
  }

  getManagerProducts(): Observable<ManagerProduct[]> {
    return this.http
      .get<ManagerProductsResponse>(`${this.apiUrl}/manager/all`)
      .pipe(map((response) => response.data));
  }

  createProduct(product: ProductInput): Observable<{
    success: boolean;
    message?: string;
    data: ManagerProduct;
  }> {
    return this.http.post<{
      success: boolean;
      message?: string;
      data: ManagerProduct;
    }>(this.apiUrl, product);
  }

  updateProduct(
    id: number,
    product: ProductInput
  ): Observable<{
    success: boolean;
    message?: string;
    data: ManagerProduct;
  }> {
    return this.http.put<{
      success: boolean;
      message?: string;
      data: ManagerProduct;
    }>(`${this.apiUrl}/${id}`, product);
  }

  deleteProduct(id: number): Observable<{
    success: boolean;
    message: string;
  }> {
    return this.http.delete<{
      success: boolean;
      message: string;
    }>(`${this.apiUrl}/${id}`);
  }
}
