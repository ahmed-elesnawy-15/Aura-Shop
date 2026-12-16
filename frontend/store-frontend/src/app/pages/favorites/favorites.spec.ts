import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FavoriteService } from '../../services/favorite';
import { Product, ProductService } from '../../services/product';
import { Favorites } from './favorites';

describe('Favorites', () => {
  let component: Favorites;
  let fixture: ComponentFixture<Favorites>;
  let savedFavorites: Product[];
  let currentProduct: Product;

  beforeEach(async () => {
    const savedProduct: Product = {
      id: 7,
      name: 'Test Product',
      description: 'A test product',
      price: 1200,
      categoryId: 1,
      imageUrl: '/products/7/image',
    };
    currentProduct = {
      ...savedProduct,
      price: 1500,
    };
    savedFavorites = [savedProduct];

    await TestBed.configureTestingModule({
      imports: [Favorites],
      providers: [
        provideRouter([]),
        {
          provide: FavoriteService,
          useValue: {
            count: () => savedFavorites.length,
            getFavorites: () => savedFavorites,
            saveFavorites: (favorites: Product[]) => {
              savedFavorites = favorites;
            },
            toggleFavorite: () => undefined,
          },
        },
        {
          provide: ProductService,
          useValue: {
            getProducts: () => of([currentProduct]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Favorites);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('refreshes saved favorite prices from the current product catalog', () => {
    expect(component.favoriteProducts[0].price).toBe(1500);
    expect(savedFavorites[0].price).toBe(1500);
    expect(component.priceChanged).toBe(true);
  });

  it('refreshes favorite prices again when the browser window regains focus', () => {
    currentProduct = { ...currentProduct, price: 1800 };

    component.onWindowFocus();

    expect(component.favoriteProducts[0].price).toBe(1800);
    expect(savedFavorites[0].price).toBe(1800);
  });
});
