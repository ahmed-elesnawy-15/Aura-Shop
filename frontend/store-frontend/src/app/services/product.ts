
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

const PRODUCTS_API_URL = 'http://localhost:3000/api/products';

export function normalizeProductImageUrl<T extends Product>(product: T): T {
  const imageUrl = product.imageUrl;
  if (typeof imageUrl !== 'string') {
    return product;
  }

  const apiOrigin = new URL(PRODUCTS_API_URL).origin;
  if (/^\/?products\/[^/\\]+$/i.test(imageUrl)) {
    return {
      ...product,
      imageUrl: `${apiOrigin}/api/products/${product.id}/image`,
    };
  }

  if (imageUrl.startsWith('/api/products/')) {
    return {
      ...product,
      imageUrl: `${apiOrigin}${imageUrl}`,
    };
  }

  return product;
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
  imageData?: string;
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
  private apiUrl = PRODUCTS_API_URL;

  constructor(private http: HttpClient) {}

  getProducts(): Observable<Product[]> {
    return this.http
      .get<ProductsResponse>(this.apiUrl)
      .pipe(
        map((response) =>
          response.data.map((product) => this.withImageUrl(product)),
        ),
      );
  }

  getProductById(id: number): Observable<Product> {
    return this.http
      .get<{ success: boolean; data: Product }>(
        `${this.apiUrl}/${id}`
      )
      .pipe(map((response) => this.withImageUrl(response.data)));
  }

  getManagerProducts(): Observable<ManagerProduct[]> {
    return this.http
      .get<ManagerProductsResponse>(`${this.apiUrl}/manager/all`)
      .pipe(
        map((response) =>
          response.data.map((product) => this.withImageUrl(product)),
        ),
      );
  }

  createProduct(product: ProductInput): Observable<{
    success: boolean;
    message?: string;
    data: ManagerProduct;
  }> {
    return this.http
      .post<{
        success: boolean;
        message?: string;
        data: ManagerProduct;
      }>(this.apiUrl, product)
      .pipe(
        map((response) => ({
          ...response,
          data: this.withImageUrl(response.data),
        })),
      );
  }

  updateProduct(
    id: number,
    product: ProductInput
  ): Observable<{
    success: boolean;
    message?: string;
    data: ManagerProduct;
  }> {
    return this.http
      .put<{
        success: boolean;
        message?: string;
        data: ManagerProduct;
      }>(`${this.apiUrl}/${id}`, product)
      .pipe(
        map((response) => ({
          ...response,
          data: this.withImageUrl(response.data),
        })),
      );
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

  private withImageUrl<T extends Product>(product: T): T {
    return normalizeProductImageUrl(product);
  }
}
