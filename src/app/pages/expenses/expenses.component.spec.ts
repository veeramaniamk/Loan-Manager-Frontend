import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ExpensesComponent } from './expenses.component';
import { ApiService } from '../../core/services/api.service';
import { ExpenseSuggestion } from '../../core/models/loan.model';

describe('ExpensesComponent Suggestions', () => {
  let component: ExpensesComponent;
  let fixture: ComponentFixture<ExpensesComponent>;
  let apiMock: {
    getExpenseOverview: ReturnType<typeof vi.fn>;
    getExpenseTags: ReturnType<typeof vi.fn>;
    getExpensePaymentMethods: ReturnType<typeof vi.fn>;
    getExpenses: ReturnType<typeof vi.fn>;
    getExpenseSuggestions: ReturnType<typeof vi.fn>;
    createExpense: ReturnType<typeof vi.fn>;
    deleteExpenseSuggestion: ReturnType<typeof vi.fn>;
  };

  const sampleSuggestions: ExpenseSuggestion[] = [
    {
      id: 101,
      title: 'Bus fare to office',
      amount: 35,
      tag_id: 1,
      tag_name: 'Bus & Travel',
      tag_color: '#0284c7',
      tag_icon: '🚌',
      payment_type: 'upi',
      payment_method_id: 10,
      payment_app_name: 'BHIM',
      method_name: 'BHIM',
      method_icon: '🇮🇳',
      notes: 'Morning express bus',
      usage_count: 8
    },
    {
      id: 102,
      title: 'Evening tea and samosa',
      amount: 40,
      tag_id: 2,
      tag_name: 'Snacks & Tea',
      tag_color: '#d97706',
      tag_icon: '☕',
      payment_type: 'cash',
      payment_method_id: null,
      payment_app_name: 'Cash',
      notes: 'Tea break',
      usage_count: 5
    }
  ];

  beforeEach(async () => {
    vi.useFakeTimers();

    apiMock = {
      getExpenseOverview: vi.fn().mockReturnValue(
        of({
          success: true,
          data: {
            mode: 'monthly',
            year: 2026,
            month: 11,
            monthName: 'November',
            totalSpent: 0,
            todaySpent: 0,
            transactionsCount: 0,
            cashSpent: 0,
            upiSpent: 0,
            tagBreakdown: [],
            paymentBreakdown: [],
            dailyBreakdown: []
          }
        })
      ),
      getExpenseTags: vi.fn().mockReturnValue(
        of({
          success: true,
          data: [
            { id: 1, user_id: 1, name: 'Bus & Travel', color: '#0284c7', icon: '🚌' },
            { id: 2, user_id: 1, name: 'Snacks & Tea', color: '#d97706', icon: '☕' }
          ]
        })
      ),
      getExpensePaymentMethods: vi.fn().mockReturnValue(
        of({
          success: true,
          data: [
            { id: 10, user_id: 1, type: 'upi', name: 'BHIM', icon: '🇮🇳', is_default: false, status: 'active' },
            { id: 11, user_id: 1, type: 'upi', name: 'GPay', icon: '🌐', is_default: true, status: 'active' }
          ]
        })
      ),
      getExpenses: vi.fn().mockReturnValue(of({ success: true, data: [] })),
      getExpenseSuggestions: vi.fn().mockImplementation((q: string) => {
        const query = (q || '').trim().toLowerCase();
        const filtered = query
          ? sampleSuggestions.filter((s) => s.title.toLowerCase().includes(query))
          : sampleSuggestions;
        return of({ success: true, source: 'suggestions' as const, data: filtered });
      }),
      createExpense: vi.fn().mockReturnValue(of({ success: true, message: 'Added', expenseId: 999 })),
      deleteExpenseSuggestion: vi.fn().mockReturnValue(of({ success: true, message: 'Removed' }))
    };

    await TestBed.configureTestingModule({
      imports: [ExpensesComponent],
      providers: [{ provide: ApiService, useValue: apiMock }]
    }).compileComponents();

    fixture = TestBed.createComponent(ExpensesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces rapid typing and avoids duplicate API calls for cached queries', () => {
    apiMock.getExpenseSuggestions.mockClear();

    component.onTitleChange('b');
    vi.advanceTimersByTime(100);
    component.onTitleChange('bu');
    vi.advanceTimersByTime(100);
    component.onTitleChange('bus');

    expect(apiMock.getExpenseSuggestions).not.toHaveBeenCalled();

    vi.advanceTimersByTime(220);
    expect(apiMock.getExpenseSuggestions).toHaveBeenCalledTimes(1);
    expect(apiMock.getExpenseSuggestions).toHaveBeenCalledWith('bus', 8);
    expect(component.suggestions.length).toBe(1);
    expect(component.suggestions[0].title).toBe('Bus fare to office');

    // Repeating same cached query should not trigger another HTTP request
    component.onTitleChange('tea');
    vi.advanceTimersByTime(220);
    expect(apiMock.getExpenseSuggestions).toHaveBeenCalledTimes(2);

    component.onTitleChange('bus');
    vi.advanceTimersByTime(220);
    expect(apiMock.getExpenseSuggestions).toHaveBeenCalledTimes(2);
    expect(component.suggestions[0].title).toBe('Bus fare to office');
  });

  it('auto-fills expense form fields when applying a UPI or Cash suggestion', () => {
    component.openAddExpenseModal();
    component.applySuggestion(sampleSuggestions[0]);

    expect(component.expenseFormData.title).toBe('Bus fare to office');
    expect(component.expenseFormData.amount).toBe(35);
    expect(component.expenseFormData.tag_id).toBe(1);
    expect(component.expenseFormData.payment_type).toBe('upi');
    expect(component.expenseFormData.payment_method_id).toBe(10);
    expect(component.expenseFormData.payment_app_name).toBe('BHIM');
    expect(component.expenseFormData.notes).toBe('Morning express bus');
    expect(component.showSuggestionsDropdown).toBe(false);

    component.applySuggestion(sampleSuggestions[1]);
    expect(component.expenseFormData.payment_type).toBe('cash');
    expect(component.expenseFormData.payment_method_id).toBeNull();
    expect(component.expenseFormData.payment_app_name).toBe('Cash');
  });

  it('highlights matching substring segments safely and removes dismissed suggestions', () => {
    const parts = component.highlightTitleParts('Bus fare to office', 'bus');
    expect(parts).toEqual([
      { text: 'Bus', match: true },
      { text: ' fare to office', match: false }
    ]);

    component.suggestions = [...sampleSuggestions];
    component.quickSuggestions = [...sampleSuggestions];
    component.removeSuggestion(sampleSuggestions[0]);

    expect(apiMock.deleteExpenseSuggestion).toHaveBeenCalledWith(101);
    expect(component.suggestions.map((s) => s.id)).toEqual([102]);
    expect(component.quickSuggestions.map((s) => s.id)).toEqual([102]);
  });
});
