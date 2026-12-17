import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  ParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { Auth } from '../../services/auth';
import { ManagerLogin } from './manager-login';

describe('ManagerLogin', () => {
  let component: ManagerLogin;
  let fixture: ComponentFixture<ManagerLogin>;
  let queryParamMap: BehaviorSubject<ParamMap>;

  beforeEach(async () => {
    queryParamMap = new BehaviorSubject(convertToParamMap({}));
    await TestBed.configureTestingModule({
      imports: [ManagerLogin],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: queryParamMap.asObservable() },
        },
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

  it('shows a message when redirected after the session expires', () => {
    queryParamMap.next(convertToParamMap({ reason: 'session-expired' }));

    expect(component.errorMessage).toBe(
      'Your session expired. Please sign in again.',
    );
  });
});
