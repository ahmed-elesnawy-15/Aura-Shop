import { TestBed } from '@angular/core/testing';
import { ManagerOrders } from './manager-orders';

describe('ManagerOrders', () => {
  let service: ManagerOrders;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ManagerOrders);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
