import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Auth } from '../../services/auth';
import { ManagerLogin } from './manager-login';

describe('ManagerLogin', () => {
  let component: ManagerLogin;
  let fixture: ComponentFixture<ManagerLogin>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerLogin],
      providers: [
        provideRouter([]),
        {
          provide: Auth,
          useValue: {
            login: () => of({ success: true, token: 'test-token', user: { email: '', role: 'manager' } }),
            isLoggedIn: () => false,
            logout: () => undefined,
            saveToken: () => undefined,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerLogin);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('starts with an empty email field', () => {
    expect(component.email).toBe('');
  });
});
