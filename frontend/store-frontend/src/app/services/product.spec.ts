import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ProductService } from './product';

describe('ProductService', () => {
  let service: ProductService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('loads products and normalizes legacy image paths', () => {
    let products: unknown;

    service.getProducts().subscribe((result) => (products = result));

    const request = http.expectOne('http://localhost:3000/api/products');
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      count: 1,
      data: [
        {
          id: 7,
          name: 'Test product',
          description: 'Description',
          price: 12,
          categoryId: 1,
          imageUrl: '/products/photo.jpg',
        },
      ],
    });

    expect(products).toEqual([
      {
        id: 7,
        name: 'Test product',
        description: 'Description',
        price: 12,
        categoryId: 1,
        imageUrl: 'http://localhost:3000/api/products/7/image',
      },
    ]);
  });
});
