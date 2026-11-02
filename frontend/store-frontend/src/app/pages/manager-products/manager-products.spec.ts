import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ManagerProducts } from './manager-products';

describe('ManagerProducts', () => {
  let component: ManagerProducts;
  let fixture: ComponentFixture<ManagerProducts>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerProducts],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerProducts);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
