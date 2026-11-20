import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CategoryService } from '../../services/category';
import { ManagerCategories } from './manager-categories';

describe('ManagerCategories', () => {
  let component: ManagerCategories;
  let fixture: ComponentFixture<ManagerCategories>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerCategories],
      providers: [
        provideRouter([]),
        { provide: CategoryService, useValue: { getCategories: () => of([]) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerCategories);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
