import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Auth } from '../../services/auth';
import { ManagerOrder, ManagerOrderService } from '../../services/manager-order';
import { ManagerDashboard } from './manager-dashboard';

describe('ManagerDashboard', () => {
  let component: ManagerDashboard;
  let fixture: ComponentFixture<ManagerDashboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManagerDashboard],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: { logout: () => undefined } },
        {
          provide: ManagerOrderService,
          useValue: {
            getOrders: () => of([]),
            updateFulfillmentStatus: (_id: number, fulfillmentStatus: string) =>
              of({
                success: true,
                message: 'Order status updated successfully.',
                data: {
                  id: 7,
                  fulfillmentStatus,
                  inventoryDeductionStatus: 'deducted',
                  unfulfillableItems: [],
                  unfulfillableEmailStatus: 'not_sent',
                  refundStatus: 'not_required',
                  refundId: null,
                  refundError: '',
                  paymentStatus: 'pending',
                },
              }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ManagerDashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('updates fulfillment status while leaving payment status unchanged', () => {
    const order: ManagerOrder = {
      id: 7,
      customerName: 'Test Customer',
      phone: '555-0100',
      email: 'customer@example.com',
      address: '1 Test Street',
      notes: '',
      managerNotes: [],
      items: [],
      totalPrice: 1200,
      fulfillmentStatus: 'processing',
      inventoryDeductionStatus: 'deducted',
      unfulfillableItems: [],
      unfulfillableEmailStatus: 'not_sent',
      refundStatus: 'not_required',
      refundId: null,
      refundError: '',
      paymentStatus: 'pending',
      createdAt: '2026-12-16T00:00:00.000Z',
    };
    component.orders = [order];

    component.updateStatus(order, 'shipped');

    expect(order.fulfillmentStatus).toBe('shipped');
    expect(order.paymentStatus).toBe('pending');
    expect(component.shippedOrders).toBe(1);
  });
});
