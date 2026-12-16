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

  it('loads products and preserves the versioned image URL from the API', () => {
    let products: unknown;

    service.getProducts().subscribe((result) => (products = result));

    const request = http.expectOne(
      (candidate) =>
        candidate.url === 'http://localhost:3000/api/products' &&
        candidate.params.get('page') === '1' &&
        candidate.params.get('limit') === '100',
    );
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      count: 1,
      pagination: { totalPages: 1 },
      data: [
        {
          id: 7,
          name: 'Test product',
          description: 'Description',
          price: 1200,
          categoryId: 1,
          imageUrl: '/api/products/7/image?v=updated-image-hash',
        },
      ],
    });

    expect(products).toEqual([
      {
        id: 7,
        name: 'Test product',
        description: 'Description',
        price: 1200,
        categoryId: 1,
        imageUrl:
          'http://localhost:3000/api/products/7/image?v=updated-image-hash',
      },
    ]);
  });

  it('fetches all pages of products from the paginated API', () => {
    let products: unknown;

    service.getProducts().subscribe((result) => (products = result));

    const firstPage = http.expectOne(
      (candidate) =>
        candidate.url === 'http://localhost:3000/api/products' &&
        candidate.params.get('page') === '1',
    );
    firstPage.flush({
      success: true,
      count: 2,
      pagination: { totalPages: 2 },
      data: [
        {
          id: 7,
          name: 'First product',
          description: 'First description',
          price: 1200,
          categoryId: 1,
          imageUrl: '/products/first.jpg',
        },
      ],
    });

    const secondPage = http.expectOne(
      (candidate) =>
        candidate.url === 'http://localhost:3000/api/products' &&
        candidate.params.get('page') === '2',
    );
    secondPage.flush({
      success: true,
      count: 2,
      pagination: { totalPages: 2 },
      data: [
        {
          id: 8,
          name: 'Second product',
          description: 'Second description',
          price: 1500,
          categoryId: 1,
          imageUrl: '/products/second.jpg',
        },
      ],
    });

    expect(products).toEqual([
      expect.objectContaining({ id: 7, name: 'First product' }),
      expect.objectContaining({ id: 8, name: 'Second product' }),
    ]);
  });
});
