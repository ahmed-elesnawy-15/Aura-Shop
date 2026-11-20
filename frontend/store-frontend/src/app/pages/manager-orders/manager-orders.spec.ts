import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { ManagerOrdersPage } from './manager-orders';

describe('ManagerOrdersPage', () => {
  let component: ManagerOrdersPage;
  let fixture: ComponentFixture<ManagerOrdersPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerOrdersPage],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerOrdersPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
