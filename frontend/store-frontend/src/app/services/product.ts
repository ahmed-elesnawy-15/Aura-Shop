
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  categoryId: number;
  imageUrl: string;
}

const API_BASE_URL = environment.apiUrl.replace(/\/$/, '');
const PRODUCTS_API_URL = `${API_BASE_URL}/products`;
const API_ORIGIN = /^https?:\/\//i.test(environment.apiUrl)
  ? new URL(environment.apiUrl).origin
  : '';

export function normalizeProductImageUrl<T extends Product>(product: T): T {
  const imageUrl = product.imageUrl;
  if (typeof imageUrl !== 'string') {
    return product;
  }

  if (/^\/?products\/[^/\\]+$/i.test(imageUrl)) {
    return {
      ...product,
      imageUrl: `${PRODUCTS_API_URL}/${product.id}/image`,
    };
  }

  if (imageUrl.startsWith('/api/products/')) {
    return {
      ...product,
      imageUrl: `${API_ORIGIN}${imageUrl}`,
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
  pagination?: {
    totalPages: number;
  };
  data: Product[];
}

interface ManagerProductsResponse {
  success: boolean;
  count: number;
  pagination?: {
    totalPages: number;
  };
  data: ManagerProduct[];
}

@Injectable({
  providedIn: 'root',
})
export class ProductService {
  private apiUrl = PRODUCTS_API_URL;

  constructor(private http: HttpClient) {}

  getProducts(): Observable<Product[]> {
    return this.getProductsPage(1).pipe(
      switchMap((firstPage) => {
        const totalPages = firstPage.pagination?.totalPages ?? 1;
        const remainingPages = Array.from(
          { length: Math.max(totalPages - 1, 0) },
          (_, index) => this.getProductsPage(index + 2),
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
      map((products) => products.map((product) => this.withImageUrl(product))),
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
    return this.getManagerProductsPage(1).pipe(
      switchMap((firstPage) => {
        const totalPages = firstPage.pagination?.totalPages ?? 1;
        const remainingPages = Array.from(
          { length: Math.max(totalPages - 1, 0) },
          (_, index) => this.getManagerProductsPage(index + 2),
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
      map((products) => products.map((product) => this.withImageUrl(product))),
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

  private getProductsPage(page: number): Observable<ProductsResponse> {
    return this.http.get<ProductsResponse>(this.apiUrl, {
      params: { page, limit: 100 },
    });
  }

  private getManagerProductsPage(
    page: number,
  ): Observable<ManagerProductsResponse> {
    return this.http.get<ManagerProductsResponse>(
      `${this.apiUrl}/manager/all`,
      { params: { page, limit: 100 } },
    );
  }
}
