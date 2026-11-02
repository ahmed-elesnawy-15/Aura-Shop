import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ManagerCategories } from './manager-categories';

describe('ManagerCategories', () => {
  let component: ManagerCategories;
  let fixture: ComponentFixture<ManagerCategories>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerCategories],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerCategories);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
