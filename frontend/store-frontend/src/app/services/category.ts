
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Category {
  id: number;
  name: string;
  description: string;
}

interface CategoriesResponse {
  success: boolean;
  count: number;
  data: Category[];
}

interface CategoryResponse {
  success: boolean;
  message?: string;
  data: Category;
}

@Injectable({
  providedIn: 'root',
})
export class CategoryService {
  private apiUrl = `${environment.apiUrl}/categories`;

  constructor(private http: HttpClient) {}

  // Get all categories
  getCategories(): Observable<Category[]> {
    return this.http
      .get<CategoriesResponse>(this.apiUrl)
      .pipe(map(response => response.data));
  }

  // Get one category
  getCategoryById(id: number): Observable<Category> {
    return this.http
      .get<CategoryResponse>(`${this.apiUrl}/${id}`)
      .pipe(map(response => response.data));
  }

  // Create a category
  createCategory(category: {
    name: string;
    description: string;
  }): Observable<CategoryResponse> {
    return this.http.post<CategoryResponse>(
      this.apiUrl,
      category
    );
  }

  // Update a category
  updateCategory(
    id: number,
    category: {
      name: string;
      description: string;
    }
  ): Observable<CategoryResponse> {
    return this.http.put<CategoryResponse>(
      `${this.apiUrl}/${id}`,
      category
    );
  }

  // Delete a category
  deleteCategory(id: number): Observable<{
    success: boolean;
    message: string;
  }> {
    return this.http.delete<{
      success: boolean;
      message: string;
    }>(`${this.apiUrl}/${id}`);
  }
}
