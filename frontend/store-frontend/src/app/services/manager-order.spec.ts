import { TestBed } from '@angular/core/testing';
import { ManagerOrder } from './manager-order';

describe('ManagerOrder', () => {
  let service: ManagerOrder;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ManagerOrder);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
