import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CartItem, CartService } from '../../services/cart';
import { Product, ProductService } from '../../services/product';
import { Cart } from './cart';

describe('Cart', () => {
  let component: Cart;
  let fixture: ComponentFixture<Cart>;
  let savedCart: CartItem[];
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
    savedCart = [{ product: savedProduct, quantity: 2 }];

    await TestBed.configureTestingModule({
      imports: [Cart],
      providers: [
        provideRouter([]),
        {
          provide: CartService,
          useValue: {
            count: () => savedCart.reduce((total, item) => total + item.quantity, 0),
            getCart: () => savedCart,
            saveCart: (cart: CartItem[]) => {
              savedCart = cart;
            },
            addToCart: () => undefined,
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

    fixture = TestBed.createComponent(Cart);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('refreshes saved cart prices from the current product catalog', () => {
    expect(component.cartItems[0].product.price).toBe(1500);
    expect(savedCart[0].product.price).toBe(1500);
    expect(component.getTotal()).toBe(3000);
    expect(component.pricesChanged).toBe(true);
  });

  it('refreshes cart prices again when the browser window regains focus', () => {
    currentProduct = { ...currentProduct, price: 1800 };

    component.onWindowFocus();

    expect(component.cartItems[0].product.price).toBe(1800);
    expect(savedCart[0].product.price).toBe(1800);
  });
});
