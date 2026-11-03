import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CategoryService } from '../../services/category';
import { ProductService } from '../../services/product';
import { ManagerProducts } from './manager-products';

describe('ManagerProducts', () => {
  let component: ManagerProducts;
  let fixture: ComponentFixture<ManagerProducts>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerProducts],
      providers: [
        provideRouter([]),
        {
          provide: ProductService,
          useValue: { getManagerProducts: () => of([]) },
        },
        {
          provide: CategoryService,
          useValue: { getCategories: () => of([]) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerProducts);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('reads a selected image into data for database upload', async () => {
    const bytes = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const file = new File([bytes], 'product.png', { type: 'image/png' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });
    const changeEvent = new Event('change');
    Object.defineProperty(changeEvent, 'currentTarget', { value: input });

    component.onImageSelected(changeEvent);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(component.newProduct.imageData).toBe(
      `data:image/png;base64,${btoa(String.fromCharCode(...bytes))}`,
    );
    expect(component.isReadingImage).toBe(false);
  });

  it('rejects files larger than 2 MB', () => {
    const file = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.png', {
      type: 'image/png',
    });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });
    const changeEvent = new Event('change');
    Object.defineProperty(changeEvent, 'currentTarget', { value: input });

    component.onImageSelected(changeEvent);

    expect(component.errorMessage).toBe('Image must be 2 MB or smaller.');
    expect(component.isReadingImage).toBe(false);
  });
});
