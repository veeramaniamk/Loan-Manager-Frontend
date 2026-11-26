import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import {
  BankLoan,
  BankLoanCalculation,
  BankLoanCategory,
  BankLoanSource,
  BankLoansOverviewSummary,
  BankPayoffPlan,
  FamilyMemberIncome,
  FamilyRelationship,
  LoanCalculationMethod,
  LoanPaymentFrequency,
  LoanRateType
} from '../../core/models/loan.model';
import {
  getFrequencyLabel,
  previewBankLoanCalculation
} from '../../core/utils/bank-loan-calc.util';

@Component({
  selector: 'app-bank-loans',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe],
  template: `
    <div class="container bank-loans-container">
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">🏦 Bank Loans, Local Interest & Family Payoff</h1>
          <p class="page-subtitle">
            Track Gold, Personal, Home, Farming & Local Monthly Interest loans with complete bank calculations and family-income payoff timelines
          </p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="openAddLoanModal('bank')">
            <span>➕ Add Bank / Local Loan</span>
          </button>
          <button class="btn btn-secondary" (click)="openFamilyModal()">
            <span>👨‍👩‍👧‍👦 Add Family Salary</span>
          </button>
          <button class="btn btn-secondary" (click)="loadAll()" [disabled]="loading">
            <span>🔄 Refresh</span>
          </button>
        </div>
      </div>

      @if (errorMessage) {
        <div class="alert alert-danger">
          <span>⚠️ {{ errorMessage }}</span>
        </div>
      }
      @if (successMessage) {
        <div class="alert alert-success">
          <span>✅ {{ successMessage }}</span>
        </div>
      }

      <!-- KPI Summary Cards -->
      @if (summary) {
        <div class="kpi-grid">
          <div class="kpi-card kpi-bank">
            <div class="kpi-top">
              <span class="kpi-icon">🏦</span>
              <span class="kpi-label">Bank Loans Remaining</span>
            </div>
            <div class="kpi-value text-primary">
              {{ summary.bankSummary.remainingPrincipal | currency:'INR':'symbol':'1.0-0' }}
            </div>
            <div class="kpi-sub">
              {{ summary.bankSummary.activeCount }} active · Full payable w/ interest:
              <strong>{{ summary.bankSummary.totalPayable | currency:'INR':'symbol':'1.0-0' }}</strong>
            </div>
          </div>

          <div class="kpi-card kpi-emi">
            <div class="kpi-top">
              <span class="kpi-icon">📅</span>
              <span class="kpi-label">Monthly Bank Obligation</span>
            </div>
            <div class="kpi-value text-danger">
              {{ summary.bankSummary.monthlyEquivalentEmi | currency:'INR':'symbol':'1.0-0' }}
              <small>/mo</small>
            </div>
            <div class="kpi-sub">
              Total bank interest: <strong>{{ summary.bankSummary.totalInterest | currency:'INR':'symbol':'1.0-0' }}</strong>
            </div>
          </div>

          <div class="kpi-card kpi-local">
            <div class="kpi-top">
              <span class="kpi-icon">💸</span>
              <span class="kpi-label">Local Interest-Only Loans</span>
            </div>
            <div class="kpi-value text-warning">
              {{ summary.localSummary.monthlyInterestOnly | currency:'INR':'symbol':'1.0-0' }}
              <small>/mo interest</small>
            </div>
            <div class="kpi-sub">
              {{ summary.localSummary.activeCount }} active · Principal held:
              <strong>{{ summary.localSummary.principalRemaining | currency:'INR':'symbol':'1.0-0' }}</strong>
            </div>
          </div>

          <div class="kpi-card kpi-income">
            <div class="kpi-top">
              <span class="kpi-icon">👨‍👩‍👧‍👦</span>
              <span class="kpi-label">Family Monthly Salary</span>
            </div>
            <div class="kpi-value text-success">
              {{ summary.incomeSummary.totalMonthlySalary | currency:'INR':'symbol':'1.0-0' }}
              <small>/mo</small>
            </div>
            <div class="kpi-sub">
              {{ summary.incomeSummary.contributingCount }} contributing · Net available:
              <strong>{{ summary.incomeSummary.netDisposableIncome | currency:'INR':'symbol':'1.0-0' }}</strong>
            </div>
          </div>
        </div>
      }

      <!-- Main Navigation Tabs -->
      <div class="tab-bar">
        <button
          class="tab-btn"
          [class.active]="activeTab === 'loans'"
          (click)="activeTab = 'loans'">
          <span>📋 Bank & Local Loans</span>
          <span class="badge badge-info">{{ loans.length }}</span>
        </button>
        <button
          class="tab-btn"
          [class.active]="activeTab === 'payoff'"
          (click)="switchToPayoffTab()">
          <span>👨‍👩‍👧‍👦 Salary & Bank Payoff Timeline</span>
          <span class="badge badge-success">{{ familyMembers.length }} Members</span>
        </button>
        <button
          class="tab-btn"
          [class.active]="activeTab === 'calculator'"
          (click)="activeTab = 'calculator'">
          <span>🧮 Interest & Schedule Calculator</span>
        </button>
      </div>

      <!-- ============================================================== -->
      <!-- TAB 1: BANK & LOCAL LOANS PORTFOLIO                            -->
      <!-- ============================================================== -->
      @if (activeTab === 'loans') {
        <div class="card filter-card">
          <div class="filter-grid">
            <div class="filter-item">
              <label class="form-label">Search</label>
              <input
                type="text"
                class="form-control"
                placeholder="Loan name, bank, account..."
                [(ngModel)]="filters.search"
                (ngModelChange)="loadLoans()"
              />
            </div>

            <div class="filter-item">
              <label class="form-label">Loan Source</label>
              <select class="form-control" [(ngModel)]="filters.loan_source" (change)="loadLoans()">
                <option value="">All (Bank + Local)</option>
                <option value="bank">🏦 Bank Loans Only</option>
                <option value="local">💸 Local Interest Loans</option>
              </select>
            </div>

            <div class="filter-item">
              <label class="form-label">Category</label>
              <select class="form-control" [(ngModel)]="filters.loan_category" (change)="loadLoans()">
                <option value="">All Categories</option>
                <option value="gold">🥇 Gold Loan</option>
                <option value="personal">👤 Personal Loan</option>
                <option value="home">🏠 Home Loan</option>
                <option value="farming">🌾 Farming / Agri Loan</option>
                <option value="vehicle">🚗 Vehicle Loan</option>
                <option value="education">🎓 Education Loan</option>
                <option value="business">💼 Business Loan</option>
                <option value="local_interest">💸 Local Interest-Only</option>
                <option value="other">📌 Other</option>
              </select>
            </div>

            <div class="filter-item">
              <label class="form-label">Payment Cycle</label>
              <select class="form-control" [(ngModel)]="filters.payment_frequency" (change)="loadLoans()">
                <option value="">All Frequencies</option>
                <option value="monthly">Every Month</option>
                <option value="half_yearly">6 Months Once</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div class="filter-item">
              <label class="form-label">Status</label>
              <select class="form-control" [(ngModel)]="filters.status" (change)="loadLoans()">
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>
        </div>

        @if (loading) {
          <div class="card empty-card">
            <p>Loading bank & local loans...</p>
          </div>
        } @else if (loans.length === 0) {
          <div class="card empty-card">
            <span class="empty-icon">🏦</span>
            <h3>No Bank or Local Loans Yet</h3>
            <p class="text-muted">
              Add your Gold, Personal, Home, Farming, or Local monthly interest-only loan to see full bank interest breakdowns and payoff timelines.
            </p>
            <div class="empty-actions">
              <button class="btn btn-primary" (click)="openAddLoanModal('bank')">➕ Add Bank Loan</button>
              <button class="btn btn-secondary" (click)="openAddLoanModal('local')">💸 Add Local Interest Loan</button>
            </div>
          </div>
        } @else {
          <div class="loans-cards-grid">
            @for (loan of loans; track loan.id) {
              <div class="card loan-item-card" [class.local-card]="loan.loan_source === 'local'" [class.closed-card]="loan.status === 'closed'">
                <div class="loan-card-top">
                  <div class="loan-title-wrap">
                    <span class="cat-pill">{{ getCategoryIcon(loan.loan_category) }} {{ getCategoryLabel(loan.loan_category) }}</span>
                    <span class="badge" [ngClass]="loan.loan_source === 'bank' ? 'badge-info' : 'badge-warning'">
                      {{ loan.loan_source === 'bank' ? 'Bank Loan' : 'Local Interest-Only' }}
                    </span>
                    <span class="badge" [ngClass]="loan.status === 'active' ? 'badge-success' : 'badge-secondary'">
                      {{ loan.status }}
                    </span>
                  </div>
                  @if (loan.family_member_name) {
                    <span class="member-chip">👤 {{ loan.family_member_name }}</span>
                  }
                </div>

                <h3 class="loan-title">{{ loan.loan_title }}</h3>
                <p class="loan-lender text-muted">
                  {{ loan.lender_name }}
                  @if (loan.account_number) {
                    <span> · A/C: {{ loan.account_number }}</span>
                  }
                </p>

                <!-- Actual vs Interest vs Full Payable Breakdown -->
                <div class="loan-numbers-grid">
                  <div class="num-box">
                    <span class="num-lbl">Actual Amount</span>
                    <strong class="num-val">{{ loan.principal_amount | currency:'INR':'symbol':'1.0-0' }}</strong>
                  </div>
                  <div class="num-box">
                    <span class="num-lbl">Total Interest ({{ loan.interest_rate }}% {{ loan.rate_type === 'monthly' ? '/mo' : 'p.a.' }})</span>
                    <strong class="num-val text-warning">{{ loan.total_interest_amount | currency:'INR':'symbol':'1.0-0' }}</strong>
                  </div>
                  <div class="num-box">
                    <span class="num-lbl">Full Payable w/ Interest</span>
                    <strong class="num-val text-primary">{{ loan.total_payable_amount | currency:'INR':'symbol':'1.0-0' }}</strong>
                  </div>
                  <div class="num-box highlight-box">
                    <span class="num-lbl">Payable ({{ getFreqLabel(loan.payment_frequency) }})</span>
                    <strong class="num-val text-danger">
                      {{ loan.periodic_payable_amount | currency:'INR':'symbol':'1.0-0' }}
                    </strong>
                    <small class="text-muted">
                      {{ loan.calculation_method === 'interest_only' ? 'Interest Only' : (loan.calculation_method === 'flat' ? 'Flat EMI' : 'Reducing EMI') }}
                    </small>
                  </div>
                </div>

                <!-- Principal Repayment Progress -->
                <div class="progress-block">
                  <div class="progress-labels">
                    <span>Remaining Principal: <strong>{{ loan.remaining_principal | currency:'INR':'symbol':'1.0-0' }}</strong></span>
                    <span>Paid: {{ loan.total_paid | currency:'INR':'symbol':'1.0-0' }} ({{ getProgressPct(loan) }}%)</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" [style.width.%]="getProgressPct(loan)"></div>
                  </div>
                </div>

                <div class="loan-meta-footer text-muted">
                  <span>📅 Start: {{ loan.start_date | date:'dd MMM yyyy' }} · {{ loan.tenure_months }} mos</span>
                  @if (loan.next_due_date && loan.status === 'active') {
                    <span>⏰ Next Due: <strong>{{ loan.next_due_date | date:'dd MMM yyyy' }}</strong></span>
                  }
                </div>

                <div class="loan-card-actions">
                  <button class="btn btn-primary btn-sm flex-1" (click)="openDetailModal(loan.id)">
                    📊 Bank Calculation & Pay
                  </button>
                  <button class="btn btn-secondary btn-sm" (click)="openEditLoanModal(loan)" title="Edit Loan">
                    ✏️
                  </button>
                  <button class="btn btn-danger btn-sm" (click)="deleteLoan(loan)" title="Delete Loan">
                    🗑️
                  </button>
                </div>
              </div>
            }
          </div>
        }
      }

      <!-- ============================================================== -->
      <!-- TAB 2: FAMILY SALARY DETAILS & BANK-ONLY PAYOFF PLANNER        -->
      <!-- ============================================================== -->
      @if (activeTab === 'payoff') {
        <div class="payoff-layout">
          <!-- Section 1: Family Members & Monthly Salary -->
          <div class="card section-card">
            <div class="section-header">
              <div>
                <h2>👨‍👩‍👧‍👦 Monthly Salary & Family Members</h2>
                <p class="text-muted">Add your monthly salary and family members' income to compute loan completion time</p>
              </div>
              <button class="btn btn-primary btn-sm" (click)="openFamilyModal()">
                ➕ Add Family Member
              </button>
            </div>

            @if (familyMembers.length === 0) {
              <div class="empty-inline">
                <p class="text-muted">No salary or family member income records added yet.</p>
                <button class="btn btn-primary btn-sm" (click)="openFamilyModal()">Add Your Monthly Salary</button>
              </div>
            } @else {
              <div class="family-grid">
                @for (m of familyMembers; track m.id) {
                  <div class="family-card" [class.excluded]="!m.is_contributing">
                    <div class="family-card-head">
                      <div>
                        <strong>{{ m.name }}</strong>
                        <span class="badge badge-info ml-1">{{ m.relationship }}</span>
                      </div>
                      <label class="toggle-chip" title="Include in monthly income payoff calculation">
                        <input
                          type="checkbox"
                          [checked]="!!m.is_contributing"
                          (change)="toggleMemberContribution(m)"
                        />
                        <span>{{ m.is_contributing ? 'Included' : 'Excluded' }}</span>
                      </label>
                    </div>
                    @if (m.occupation) {
                      <div class="text-muted small-text">💼 {{ m.occupation }}</div>
                    }
                    <div class="family-nums">
                      <div>
                        <span class="num-lbl">Monthly Salary</span>
                        <strong class="text-success">{{ m.monthly_salary | currency:'INR':'symbol':'1.0-0' }}</strong>
                      </div>
                      <div>
                        <span class="num-lbl">Monthly Expenses</span>
                        <strong class="text-danger">{{ m.monthly_expenses | currency:'INR':'symbol':'1.0-0' }}</strong>
                      </div>
                      <div>
                        <span class="num-lbl">Net Available</span>
                        <strong class="text-primary">{{ (m.monthly_salary - m.monthly_expenses) | currency:'INR':'symbol':'1.0-0' }}</strong>
                      </div>
                    </div>
                    <div class="family-actions">
                      <button class="btn btn-secondary btn-sm" (click)="openFamilyModal(m)">✏️ Edit</button>
                      <button class="btn btn-danger btn-sm" (click)="deleteFamilyMember(m)">🗑️</button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>

          <!-- Section 2: Bank-Side Loans ONLY Payoff Timeline (Total & Single Filter) -->
          <div class="card section-card">
            <div class="section-header">
              <div>
                <h2>⏱️ How Long to Complete Bank Loans</h2>
                <p class="text-muted">
                  Calculates completion time based on monthly income ·
                  <span class="badge badge-info">Bank-Side Loans Only</span>
                </p>
              </div>
            </div>

            <!-- Filter Bar: Total vs Single Loan + Monthly Budget Override -->
            <div class="payoff-controls">
              <div class="scope-toggle">
                <button
                  type="button"
                  class="toggle-btn"
                  [class.active]="payoffFilterMode === 'total'"
                  (click)="setPayoffScope('total')">
                  🏦 Total (All Bank Loans)
                </button>
                <button
                  type="button"
                  class="toggle-btn"
                  [class.active]="payoffFilterMode === 'single'"
                  (click)="setPayoffScope('single')">
                  🔍 Single Bank Loan
                </button>
              </div>

              @if (payoffFilterMode === 'single') {
                <div class="single-loan-select">
                  <label class="form-label">Select Bank Loan</label>
                  <select class="form-control" [(ngModel)]="selectedSingleBankLoanId" (change)="loadPayoffPlan()">
                    @for (bl of activeBankLoansOnly; track bl.id) {
                      <option [value]="bl.id">
                        {{ bl.loan_title }} ({{ bl.lender_name }}) — Rem: ₹{{ bl.remaining_principal | number:'1.0-0' }}
                      </option>
                    }
                  </select>
                </div>
              }

              <div class="budget-input-group">
                <label class="form-label">Monthly Income / Loan Payment Budget (₹)</label>
                <div class="budget-row">
                  <input
                    type="number"
                    class="form-control"
                    placeholder="Auto (Family Net Income)"
                    [(ngModel)]="customMonthlyBudget"
                  />
                  <button class="btn btn-primary btn-sm" (click)="loadPayoffPlan()">Calculate</button>
                  @if (customMonthlyBudget) {
                    <button class="btn btn-secondary btn-sm" (click)="customMonthlyBudget = null; loadPayoffPlan()">Reset</button>
                  }
                </div>
                <small class="text-muted">Leave blank to use Net Family Income ({{ summary?.incomeSummary?.netDisposableIncome | currency:'INR':'symbol':'1.0-0' }}/mo)</small>
              </div>
            </div>

            @if (payoffPlan) {
              @if (payoffPlan.bankLoansCount === 0) {
                <div class="empty-inline">
                  <p class="text-muted">No active bank-side loans found to calculate payoff duration.</p>
                </div>
              } @else {
                <div class="payoff-results-grid">
                  <div class="payoff-stat-box">
                    <span class="num-lbl">Selected Scope</span>
                    <strong>{{ payoffPlan.scope === 'total' ? 'All Active Bank Loans (' + payoffPlan.bankLoansCount + ')' : 'Single Bank Loan' }}</strong>
                    <small class="text-muted">Remaining Principal: {{ payoffPlan.totalRemainingPrincipal | currency:'INR':'symbol':'1.0-0' }}</small>
                  </div>

                  <div class="payoff-stat-box">
                    <span class="num-lbl">Required Monthly Bank EMI</span>
                    <strong class="text-danger">{{ payoffPlan.requiredMonthlyEmi | currency:'INR':'symbol':'1.0-0' }} / mo</strong>
                    <small [ngClass]="'health-' + payoffPlan.healthStatus">
                      EMI is {{ payoffPlan.incomeCoverageRatio }}% of Gross Salary ({{ payoffPlan.healthStatus | uppercase }})
                    </small>
                  </div>

                  <div class="payoff-stat-box">
                    <span class="num-lbl">Normal Bank Schedule</span>
                    <strong>{{ payoffPlan.scheduledDurationText }}</strong>
                    <small class="text-muted">
                      Est. Finish: {{ payoffPlan.scheduledCompletionDate | date:'MMM yyyy' }} · Int: {{ payoffPlan.scheduledRemainingInterest | currency:'INR':'symbol':'1.0-0' }}
                    </small>
                  </div>

                  <div class="payoff-stat-box highlight-green">
                    <span class="num-lbl">With Your Monthly Income Plan</span>
                    @if (payoffPlan.canCompleteWithBudget) {
                      <strong class="text-success big-duration">{{ payoffPlan.incomePlanDurationText }}</strong>
                      <small class="text-success">
                        Debt-Free by <strong>{{ payoffPlan.incomePlanCompletionDate | date:'MMM yyyy' }}</strong>
                        @if (payoffPlan.monthsSavedVsSchedule > 0) {
                          · {{ payoffPlan.monthsSavedVsSchedule }} mos faster!
                        }
                      </small>
                    } @else {
                      <strong class="text-danger">Income Budget Too Low</strong>
                      <small class="text-danger">
                        Need at least {{ (payoffPlan.firstMonthInterest + 1) | currency:'INR':'symbol':'1.0-0' }}/mo to cover interest (Shortfall: {{ payoffPlan.shortfallPerMonth | currency:'INR':'symbol':'1.0-0' }}/mo)
                      </small>
                    }
                  </div>
                </div>

                @if (payoffPlan.canCompleteWithBudget && payoffPlan.interestSavedVsSchedule > 0) {
                  <div class="alert alert-success mt-1">
                    <span>
                      🎉 Paying <strong>{{ payoffPlan.monthlyBudgetUsed | currency:'INR':'symbol':'1.0-0' }}/month</strong> from your monthly income completes your bank loan(s) in
                      <strong>{{ payoffPlan.incomePlanDurationText }}</strong> and saves
                      <strong>{{ payoffPlan.interestSavedVsSchedule | currency:'INR':'symbol':'1.0-0' }}</strong> in bank interest!
                    </span>
                  </div>
                }

                @if (payoffPlan.projection.length > 0) {
                  <h4 class="sub-heading">📈 Month-by-Month Bank Payoff Projection</h4>
                  <div class="table-container">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th>Target Date</th>
                          <th>Monthly Outflow</th>
                          <th>Interest Portion</th>
                          <th>Principal Reduced</th>
                          <th>Remaining Bank Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of payoffPlan.projection; track row.month) {
                          <tr>
                            <td><strong>Month {{ row.month }}</strong></td>
                            <td>{{ row.date | date:'dd MMM yyyy' }}</td>
                            <td>{{ row.payment | currency:'INR':'symbol':'1.0-0' }}</td>
                            <td class="text-warning">{{ row.interestPaid | currency:'INR':'symbol':'1.0-0' }}</td>
                            <td class="text-success">{{ row.principalPaid | currency:'INR':'symbol':'1.0-0' }}</td>
                            <td><strong>{{ row.remainingBalance | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              }
            }
          </div>
        </div>
      }

      <!-- ============================================================== -->
      <!-- TAB 3: COMPLETE BANK INTEREST & FREQUENCY CALCULATOR           -->
      <!-- ============================================================== -->
      @if (activeTab === 'calculator') {
        <div class="calc-layout">
          <div class="card calc-inputs-card">
            <div class="section-header">
              <h2>🧮 Bank & Local Loan Calculator</h2>
              <button class="btn btn-primary btn-sm" (click)="saveFromCalculator()">
                💾 Save as My Loan
              </button>
            </div>

            <div class="calc-form-grid">
              <div class="form-group">
                <label class="form-label">Actual Loan Amount (₹)</label>
                <input type="number" class="form-control" [(ngModel)]="calcInput.principalAmount" (ngModelChange)="recomputeCalc()" min="1" />
              </div>

              <div class="form-group">
                <label class="form-label">Interest Rate (%)</label>
                <div class="inline-pair">
                  <input type="number" step="0.1" class="form-control" [(ngModel)]="calcInput.interestRate" (ngModelChange)="recomputeCalc()" min="0" />
                  <select class="form-control" [(ngModel)]="calcInput.rateType" (change)="recomputeCalc()">
                    <option value="yearly">% Yearly (p.a.)</option>
                    <option value="monthly">% Monthly (e.g. Local ₹2)</option>
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Tenure (Months)</label>
                <input type="number" class="form-control" [(ngModel)]="calcInput.tenureMonths" (ngModelChange)="recomputeCalc()" min="1" />
              </div>

              <div class="form-group">
                <label class="form-label">Calculation Method</label>
                <select class="form-control" [(ngModel)]="calcInput.calculationMethod" (change)="recomputeCalc()">
                  <option value="reducing">🏦 Bank Reducing Balance (EMI)</option>
                  <option value="flat">📊 Flat Interest Rate</option>
                  <option value="interest_only">💸 Local Interest-Only Monthly</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Payment Frequency</label>
                <select class="form-control" [(ngModel)]="calcInput.paymentFrequency" (change)="recomputeCalc()">
                  <option value="monthly">Every Month (12/year)</option>
                  <option value="half_yearly">6 Months Once (2/year)</option>
                  <option value="yearly">Yearly (1/year)</option>
                </select>
              </div>
            </div>

            @if (calcResult) {
              <!-- Primary Breakdown Cards -->
              <div class="calc-summary-grid">
                <div class="num-box">
                  <span class="num-lbl">Actual Principal Amount</span>
                  <strong class="num-val">{{ calcResult.principalAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                </div>
                <div class="num-box">
                  <span class="num-lbl">Total Bank Interest Amount</span>
                  <strong class="num-val text-warning">{{ calcResult.totalInterestAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                  <small class="text-muted">{{ calcResult.interestPercentageOfTotal }}% of total payable</small>
                </div>
                <div class="num-box">
                  <span class="num-lbl">Full Payable Amount (Actual + Interest)</span>
                  <strong class="num-val text-primary">{{ calcResult.totalPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                </div>
                <div class="num-box highlight-box">
                  <span class="num-lbl">Payable ({{ getFreqLabel(calcInput.paymentFrequency) }})</span>
                  <strong class="num-val text-danger">{{ calcResult.periodicPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                  <small class="text-muted">{{ calcResult.installmentsCount }} installments · ~{{ calcResult.monthlyEquivalentPayable | currency:'INR':'symbol':'1.0-0' }}/mo</small>
                </div>
              </div>

              <!-- Visual Principal vs Interest Bar -->
              <div class="split-bar-wrap">
                <div class="split-bar">
                  <div class="split-principal" [style.width.%]="100 - calcResult.interestPercentageOfTotal"></div>
                  <div class="split-interest" [style.width.%]="calcResult.interestPercentageOfTotal"></div>
                </div>
                <div class="split-legend">
                  <span>🟦 Actual Principal: {{ (100 - calcResult.interestPercentageOfTotal) | number:'1.0-1' }}%</span>
                  <span>🟧 Total Interest: {{ calcResult.interestPercentageOfTotal | number:'1.0-1' }}%</span>
                </div>
              </div>

              <!-- Step-by-Step How Bank Calculates -->
              <div class="formula-box">
                <h4>📐 How Bank Calculates This Amount</h4>
                <ul>
                  @for (step of calcResult.formulaSteps; track step) {
                    <li>{{ step }}</li>
                  }
                </ul>
              </div>

              <!-- 3-Frequency Comparison: Every Month vs 6 Months Once vs Yearly -->
              <h4 class="sub-heading">🔄 Comparison: Every Month vs 6 Months Once vs Yearly</h4>
              <div class="table-container">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Payment Frequency</th>
                      <th>Installments</th>
                      <th>Payable Per Cycle</th>
                      <th>Monthly Equivalent</th>
                      <th>Total Interest</th>
                      <th>Full Payable (w/ Interest)</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (freqKey of ['monthly', 'half_yearly', 'yearly']; track freqKey) {
                      @let item = getComparisonItem(calcResult, freqKey);
                      <tr [class.selected-freq-row]="calcInput.paymentFrequency === freqKey">
                        <td><strong>{{ item.label }}</strong></td>
                        <td>{{ item.installmentsCount }}</td>
                        <td class="text-danger"><strong>{{ item.periodicPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                        <td>{{ item.monthlyEquivalentPayable | currency:'INR':'symbol':'1.0-0' }} /mo</td>
                        <td class="text-warning">{{ item.totalInterestAmount | currency:'INR':'symbol':'1.0-0' }}</td>
                        <td class="text-primary"><strong>{{ item.totalPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <!-- Amortization Schedule -->
              <h4 class="sub-heading">📆 Full Installment Schedule ({{ calcResult.schedule.length }} Cycles)</h4>
              <div class="table-container schedule-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Due Date</th>
                      <th>Opening Balance</th>
                      <th>Payable Amount</th>
                      <th>Interest Part</th>
                      <th>Principal Part</th>
                      <th>Closing Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of calcResult.schedule; track row.period) {
                      <tr>
                        <td>{{ row.period }}</td>
                        <td>{{ row.dueDate | date:'dd MMM yyyy' }}</td>
                        <td>{{ row.openingBalance | currency:'INR':'symbol':'1.0-0' }}</td>
                        <td><strong>{{ row.payableAmount | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                        <td class="text-warning">{{ row.interestPart | currency:'INR':'symbol':'1.0-0' }}</td>
                        <td class="text-success">{{ row.principalPart | currency:'INR':'symbol':'1.0-0' }}</td>
                        <td>{{ row.closingBalance | currency:'INR':'symbol':'1.0-0' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        </div>
      }

      <!-- ============================================================== -->
      <!-- MODAL 1: ADD / EDIT BANK OR LOCAL LOAN                         -->
      <!-- ============================================================== -->
      @if (showLoanModal) {
        <div class="modal-overlay" (click)="closeLoanModal()">
          <div class="modal-dialog modal-lg" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingLoanId ? '✏️ Edit Loan' : '➕ Add Bank / Local Interest Loan' }}</h3>
              <button class="btn btn-sm btn-secondary" (click)="closeLoanModal()">✕</button>
            </div>
            <div class="modal-body">
              @if (modalError) {
                <div class="alert alert-danger">{{ modalError }}</div>
              }

              <!-- Source Selector -->
              <div class="form-group">
                <label class="form-label">Loan Type</label>
                <div class="scope-toggle">
                  <button
                    type="button"
                    class="toggle-btn"
                    [class.active]="loanForm.loan_source === 'bank'"
                    (click)="onLoanSourceChange('bank')">
                    🏦 Bank Side Loan (Gold / Personal / Home / Farming)
                  </button>
                  <button
                    type="button"
                    class="toggle-btn"
                    [class.active]="loanForm.loan_source === 'local'"
                    (click)="onLoanSourceChange('local')">
                    💸 Local Loan (Pay Only Interest Monthly)
                  </button>
                </div>
              </div>

              <div class="modal-form-grid">
                <div class="form-group">
                  <label class="form-label">Category *</label>
                  <select class="form-control" [(ngModel)]="loanForm.loan_category" (change)="updateLoanModalPreview()">
                    @if (loanForm.loan_source === 'bank') {
                      <option value="gold">🥇 Gold Loan</option>
                      <option value="personal">👤 Personal Loan</option>
                      <option value="home">🏠 Home Loan</option>
                      <option value="farming">🌾 Farming / Agriculture Loan</option>
                      <option value="vehicle">🚗 Vehicle Loan</option>
                      <option value="education">🎓 Education Loan</option>
                      <option value="business">💼 Business Loan</option>
                      <option value="other">📌 Other Bank Loan</option>
                    } @else {
                      <option value="local_interest">💸 Local Interest-Only Monthly Loan</option>
                      <option value="gold">🥇 Local Pawn / Gold Interest</option>
                      <option value="other">📌 Other Local Loan</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label">Family Member (Optional)</label>
                  <select class="form-control" [(ngModel)]="loanForm.family_member_id">
                    <option [ngValue]="null">-- Not Assigned / Self --</option>
                    @for (m of familyMembers; track m.id) {
                      <option [ngValue]="m.id">{{ m.name }} ({{ m.relationship }})</option>
                    }
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label">Loan Title *</label>
                  <input type="text" class="form-control" placeholder="e.g. SBI Gold Loan / Appa Farming Loan" [(ngModel)]="loanForm.loan_title" />
                </div>

                <div class="form-group">
                  <label class="form-label">{{ loanForm.loan_source === 'bank' ? 'Bank Name *' : 'Local Lender Name *' }}</label>
                  <input type="text" class="form-control" placeholder="e.g. State Bank of India / Mani Finance" [(ngModel)]="loanForm.lender_name" />
                </div>

                <div class="form-group">
                  <label class="form-label">Actual Loan Amount (Principal ₹) *</label>
                  <input type="number" class="form-control" [(ngModel)]="loanForm.principal_amount" (ngModelChange)="updateLoanModalPreview()" min="1" />
                </div>

                <div class="form-group">
                  <label class="form-label">Interest Rate *</label>
                  <div class="inline-pair">
                    <input type="number" step="0.1" class="form-control" [(ngModel)]="loanForm.interest_rate" (ngModelChange)="updateLoanModalPreview()" min="0" />
                    <select class="form-control" [(ngModel)]="loanForm.rate_type" (change)="updateLoanModalPreview()">
                      <option value="yearly">% Per Year (p.a.)</option>
                      <option value="monthly">% Per Month</option>
                    </select>
                  </div>
                </div>

                <div class="form-group">
                  <label class="form-label">Calculation Method</label>
                  <select class="form-control" [(ngModel)]="loanForm.calculation_method" (change)="updateLoanModalPreview()">
                    <option value="reducing">🏦 Bank Reducing Balance (EMI)</option>
                    <option value="flat">📊 Flat Interest Rate</option>
                    <option value="interest_only">💸 Pay Only Interest Monthly/Cycle</option>
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label">Payment Frequency</label>
                  <select class="form-control" [(ngModel)]="loanForm.payment_frequency" (change)="updateLoanModalPreview()">
                    <option value="monthly">Every Month</option>
                    <option value="half_yearly">6 Months Once</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>

                <div class="form-group">
                  <label class="form-label">Tenure (Months)</label>
                  <input type="number" class="form-control" [(ngModel)]="loanForm.tenure_months" (ngModelChange)="updateLoanModalPreview()" min="1" />
                </div>

                <div class="form-group">
                  <label class="form-label">Start Date</label>
                  <input type="date" class="form-control" [(ngModel)]="loanForm.start_date" (change)="updateLoanModalPreview()" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Notes / Account Ref</label>
                <input type="text" class="form-control" placeholder="Optional notes or A/C number" [(ngModel)]="loanForm.notes" />
              </div>

              <!-- Live Bank Calculation Preview Inside Modal -->
              @if (loanModalPreview) {
                <div class="live-preview-box">
                  <div class="preview-title">📊 Live Bank Calculation Preview ({{ getFreqLabel(loanForm.payment_frequency) }})</div>
                  <div class="preview-stats">
                    <div>
                      <span>Actual Amount</span>
                      <strong>{{ loanModalPreview.principalAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                    </div>
                    <div>
                      <span>Total Interest</span>
                      <strong class="text-warning">{{ loanModalPreview.totalInterestAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                    </div>
                    <div>
                      <span>Full Payable w/ Interest</span>
                      <strong class="text-primary">{{ loanModalPreview.totalPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                    </div>
                    <div>
                      <span>Payable ({{ getFreqLabel(loanForm.payment_frequency) }})</span>
                      <strong class="text-danger">{{ loanModalPreview.periodicPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong>
                    </div>
                  </div>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeLoanModal()">Cancel</button>
              <button class="btn btn-primary" (click)="saveLoan()" [disabled]="saving">
                {{ saving ? 'Saving...' : (editingLoanId ? 'Update Loan' : 'Save Loan') }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ============================================================== -->
      <!-- MODAL 2: LOAN DETAIL, BANK BREAKDOWN, SCHEDULE & PAYMENTS      -->
      <!-- ============================================================== -->
      @if (showDetailModal && selectedLoanDetail) {
        <div class="modal-overlay" (click)="closeDetailModal()">
          <div class="modal-dialog modal-xl" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <div>
                <h3>{{ getCategoryIcon(selectedLoanDetail.loan_category) }} {{ selectedLoanDetail.loan_title }}</h3>
                <small class="text-muted">{{ selectedLoanDetail.lender_name }} · {{ getFreqLabel(selectedLoanDetail.payment_frequency) }}</small>
              </div>
              <button class="btn btn-sm btn-secondary" (click)="closeDetailModal()">✕</button>
            </div>
            <div class="modal-body">
              @if (detailError) {
                <div class="alert alert-danger">{{ detailError }}</div>
              }

              <!-- Top Summary Numbers -->
              <div class="calc-summary-grid">
                <div class="num-box">
                  <span class="num-lbl">Actual Loan Amount</span>
                  <strong>{{ selectedLoanDetail.principal_amount | currency:'INR':'symbol':'1.0-0' }}</strong>
                </div>
                <div class="num-box">
                  <span class="num-lbl">Remaining Principal</span>
                  <strong class="text-danger">{{ selectedLoanDetail.remaining_principal | currency:'INR':'symbol':'1.0-0' }}</strong>
                </div>
                <div class="num-box">
                  <span class="num-lbl">Total Interest</span>
                  <strong class="text-warning">{{ selectedLoanDetail.total_interest_amount | currency:'INR':'symbol':'1.0-0' }}</strong>
                </div>
                <div class="num-box">
                  <span class="num-lbl">Full Payable w/ Interest</span>
                  <strong class="text-primary">{{ selectedLoanDetail.total_payable_amount | currency:'INR':'symbol':'1.0-0' }}</strong>
                </div>
              </div>

              <!-- Record Payment Form -->
              @if (selectedLoanDetail.status === 'active') {
                <div class="payment-form-card">
                  <h4>💳 Record Payment</h4>
                  <div class="pay-form-grid">
                    <div class="form-group">
                      <label class="form-label">Payment Type</label>
                      <select class="form-control" [(ngModel)]="paymentForm.payment_type" (change)="onPaymentTypeChange()">
                        @if (selectedLoanDetail.calculation_method === 'interest_only') {
                          <option value="interest_only">💸 Interest Only (Monthly/Cycle)</option>
                          <option value="principal_part">💰 Principal Part-Payment</option>
                          <option value="full_settlement">✅ Full Principal + Interest Closure</option>
                        } @else {
                          <option value="emi">🏦 Regular Installment (EMI)</option>
                          <option value="principal_part">💰 Extra Principal Prepayment</option>
                          <option value="interest_only">💸 Interest Only</option>
                          <option value="full_settlement">✅ Full Settlement</option>
                        }
                      </select>
                    </div>
                    <div class="form-group">
                      <label class="form-label">Amount (₹)</label>
                      <input type="number" class="form-control" [(ngModel)]="paymentForm.total_amount" min="1" />
                    </div>
                    <div class="form-group">
                      <label class="form-label">Date</label>
                      <input type="date" class="form-control" [(ngModel)]="paymentForm.payment_date" />
                    </div>
                    <div class="form-group">
                      <label class="form-label">Method</label>
                      <select class="form-control" [(ngModel)]="paymentForm.payment_method">
                        <option value="bank_transfer">Bank Transfer / Auto-Debit</option>
                        <option value="upi">UPI</option>
                        <option value="cash">Cash</option>
                        <option value="cheque">Cheque</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>
                  <div class="pay-form-footer">
                    <input type="text" class="form-control" placeholder="Notes (optional)" [(ngModel)]="paymentForm.notes" />
                    <button class="btn btn-success" (click)="submitPayment()" [disabled]="savingPayment">
                      {{ savingPayment ? 'Recording...' : '✅ Record Payment' }}
                    </button>
                  </div>
                </div>
              }

              <!-- Payment History -->
              <h4 class="sub-heading">📜 Payment History ({{ selectedLoanDetail.payments?.length || 0 }})</h4>
              @if (!selectedLoanDetail.payments || selectedLoanDetail.payments.length === 0) {
                <p class="text-muted">No payments recorded yet for this loan.</p>
              } @else {
                <div class="table-container">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Total Paid</th>
                        <th>Principal Paid</th>
                        <th>Interest Paid</th>
                        <th>Method</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (p of selectedLoanDetail.payments; track p.id) {
                        <tr>
                          <td>{{ p.payment_date | date:'dd MMM yyyy' }}</td>
                          <td><span class="badge badge-info">{{ p.payment_type }}</span></td>
                          <td><strong>{{ p.total_amount | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                          <td class="text-success">{{ p.principal_component | currency:'INR':'symbol':'1.0-0' }}</td>
                          <td class="text-warning">{{ p.interest_component | currency:'INR':'symbol':'1.0-0' }}</td>
                          <td>{{ p.payment_method }}</td>
                          <td>
                            <button class="btn btn-danger btn-sm" (click)="deletePayment(p.id)">🗑️</button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }

              <!-- How Bank Calculates & 3-Frequency Comparison -->
              @if (selectedLoanDetail.calculation) {
                <div class="formula-box mt-1">
                  <h4>📐 Complete Bank Calculation Breakdown</h4>
                  <ul>
                    @for (step of selectedLoanDetail.calculation.formulaSteps; track step) {
                      <li>{{ step }}</li>
                    }
                  </ul>
                </div>

                <h4 class="sub-heading">🔄 Frequency Options (Every Month / 6 Months Once / Yearly)</h4>
                <div class="table-container">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Cycle</th>
                        <th>Installments</th>
                        <th>Payable Per Cycle</th>
                        <th>Total Interest</th>
                        <th>Full Payable w/ Interest</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (freqKey of ['monthly', 'half_yearly', 'yearly']; track freqKey) {
                        @let item = getComparisonItem(selectedLoanDetail.calculation, freqKey);
                        <tr [class.selected-freq-row]="selectedLoanDetail.payment_frequency === freqKey">
                          <td><strong>{{ item.label }}</strong></td>
                          <td>{{ item.installmentsCount }}</td>
                          <td class="text-danger"><strong>{{ item.periodicPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                          <td class="text-warning">{{ item.totalInterestAmount | currency:'INR':'symbol':'1.0-0' }}</td>
                          <td class="text-primary"><strong>{{ item.totalPayableAmount | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <h4 class="sub-heading">📆 Amortization Schedule</h4>
                <div class="table-container schedule-scroll">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Due Date</th>
                        <th>Opening</th>
                        <th>Payable</th>
                        <th>Interest</th>
                        <th>Principal</th>
                        <th>Closing</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of selectedLoanDetail.calculation.schedule; track row.period) {
                        <tr>
                          <td>{{ row.period }}</td>
                          <td>{{ row.dueDate | date:'dd MMM yyyy' }}</td>
                          <td>{{ row.openingBalance | currency:'INR':'symbol':'1.0-0' }}</td>
                          <td><strong>{{ row.payableAmount | currency:'INR':'symbol':'1.0-0' }}</strong></td>
                          <td class="text-warning">{{ row.interestPart | currency:'INR':'symbol':'1.0-0' }}</td>
                          <td class="text-success">{{ row.principalPart | currency:'INR':'symbol':'1.0-0' }}</td>
                          <td>{{ row.closingBalance | currency:'INR':'symbol':'1.0-0' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- ============================================================== -->
      <!-- MODAL 3: ADD / EDIT FAMILY MEMBER & MONTHLY SALARY             -->
      <!-- ============================================================== -->
      @if (showFamilyModal) {
        <div class="modal-overlay" (click)="closeFamilyModal()">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>{{ editingMemberId ? '✏️ Edit Family Member Salary' : '👨‍👩‍👧‍👦 Add Family Member / Salary' }}</h3>
              <button class="btn btn-sm btn-secondary" (click)="closeFamilyModal()">✕</button>
            </div>
            <div class="modal-body">
              @if (familyModalError) {
                <div class="alert alert-danger">{{ familyModalError }}</div>
              }
              <div class="modal-form-grid">
                <div class="form-group">
                  <label class="form-label">Member Name *</label>
                  <input type="text" class="form-control" placeholder="e.g. Veera (Self) / Appa" [(ngModel)]="familyForm.name" />
                </div>
                <div class="form-group">
                  <label class="form-label">Relationship</label>
                  <select class="form-control" [(ngModel)]="familyForm.relationship">
                    <option value="self">Self</option>
                    <option value="spouse">Spouse</option>
                    <option value="father">Father</option>
                    <option value="mother">Mother</option>
                    <option value="brother">Brother</option>
                    <option value="sister">Sister</option>
                    <option value="son">Son</option>
                    <option value="daughter">Daughter</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Monthly Salary / Income (₹) *</label>
                  <input type="number" class="form-control" [(ngModel)]="familyForm.monthly_salary" min="0" />
                </div>
                <div class="form-group">
                  <label class="form-label">Monthly Fixed Expenses (₹)</label>
                  <input type="number" class="form-control" [(ngModel)]="familyForm.monthly_expenses" min="0" />
                </div>
                <div class="form-group">
                  <label class="form-label">Occupation / Income Source</label>
                  <input type="text" class="form-control" placeholder="e.g. Software / Farming / Business" [(ngModel)]="familyForm.occupation" />
                </div>
                <div class="form-group checkbox-group">
                  <label class="form-label">Payoff Contribution</label>
                  <label class="checkbox-inline">
                    <input type="checkbox" [(ngModel)]="familyForm.is_contributing" />
                    <span>Include in Bank Loan Payoff Calculation</span>
                  </label>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Notes</label>
                <input type="text" class="form-control" placeholder="Optional notes" [(ngModel)]="familyForm.notes" />
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeFamilyModal()">Cancel</button>
              <button class="btn btn-primary" (click)="saveFamilyMember()" [disabled]="savingFamily">
                {{ savingFamily ? 'Saving...' : 'Save Member' }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .bank-loans-container { padding-bottom: 3rem; }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
    }
    .page-title { font-size: 1.6rem; margin-bottom: 0.25rem; }
    .page-subtitle { color: var(--text-muted); font-size: 0.9rem; max-width: 720px; }
    .header-actions { display: flex; gap: 0.65rem; flex-wrap: wrap; }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .kpi-card {
      background: #fff;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-lg);
      padding: 1.15rem;
      box-shadow: var(--shadow-sm);
    }
    .kpi-top { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
    .kpi-icon { font-size: 1.25rem; }
    .kpi-label { font-size: 0.8rem; font-weight: 600; color: var(--text-muted); }
    .kpi-value { font-size: 1.45rem; font-weight: 800; line-height: 1.2; margin-bottom: 0.35rem; }
    .kpi-value small { font-size: 0.78rem; font-weight: 600; color: var(--text-muted); }
    .kpi-sub { font-size: 0.78rem; color: var(--text-muted); }

    .tab-bar {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1.25rem;
      overflow-x: auto;
      padding-bottom: 0.25rem;
    }
    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.65rem 1.1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-color);
      background: #fff;
      color: var(--text-muted);
      font-weight: 600;
      font-size: 0.875rem;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .tab-btn.active {
      background: var(--primary);
      color: #fff;
      border-color: var(--primary);
    }
    .tab-btn.active .badge { background: rgba(255,255,255,0.22); color: #fff; }

    .filter-card { margin-bottom: 1.25rem; padding: 1.1rem; }
    .filter-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 0.85rem;
    }

    .loans-cards-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.15rem;
    }
    .loan-item-card { display: flex; flex-direction: column; gap: 0.75rem; }
    .loan-item-card.local-card { border-left: 4px solid var(--warning); }
    .loan-item-card.closed-card { opacity: 0.78; }
    .loan-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .loan-title-wrap { display: flex; gap: 0.4rem; flex-wrap: wrap; align-items: center; }
    .cat-pill {
      font-size: 0.75rem;
      font-weight: 700;
      background: var(--primary-light);
      color: var(--primary);
      padding: 0.2rem 0.6rem;
      border-radius: var(--radius-full);
    }
    .member-chip {
      font-size: 0.75rem;
      font-weight: 600;
      background: var(--bg-card-subtle);
      padding: 0.2rem 0.55rem;
      border-radius: var(--radius-full);
    }
    .loan-title { font-size: 1.1rem; margin: 0; }
    .loan-lender { font-size: 0.85rem; margin-top: -0.4rem; }

    .loan-numbers-grid, .calc-summary-grid, .payoff-results-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.65rem;
    }
    .calc-summary-grid, .payoff-results-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .num-box, .payoff-stat-box {
      background: #f8fafc;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      padding: 0.65rem 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }
    .highlight-box { background: #fff7ed; border-color: #fed7aa; }
    .highlight-green { background: #ecfdf5; border-color: #a7f3d0; }
    .num-lbl { font-size: 0.72rem; color: var(--text-muted); font-weight: 600; }
    .num-val { font-size: 1rem; font-weight: 700; }
    .big-duration { font-size: 1.25rem; }

    .progress-block { display: flex; flex-direction: column; gap: 0.35rem; }
    .progress-labels {
      display: flex;
      justify-content: space-between;
      font-size: 0.78rem;
      color: var(--text-muted);
    }
    .progress-track {
      height: 8px;
      background: #e2e8f0;
      border-radius: var(--radius-full);
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #4f46e5, #10b981);
      border-radius: var(--radius-full);
    }
    .loan-meta-footer {
      display: flex;
      justify-content: space-between;
      font-size: 0.78rem;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .loan-card-actions { display: flex; gap: 0.5rem; margin-top: auto; }
    .flex-1 { flex: 1; }

    .section-card { margin-bottom: 1.25rem; }
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
    }
    .family-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.9rem;
    }
    .family-card {
      border: 1px solid var(--border-color);
      border-radius: var(--radius-md);
      padding: 0.9rem;
      background: #f8fafc;
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }
    .family-card.excluded { opacity: 0.6; }
    .family-card-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
    .toggle-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .family-nums {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.4rem;
      font-size: 0.82rem;
    }
    .family-nums > div { display: flex; flex-direction: column; }
    .family-actions { display: flex; gap: 0.4rem; justify-content: flex-end; }

    .payoff-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      align-items: flex-end;
      background: #f8fafc;
      padding: 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-color);
      margin-bottom: 1rem;
    }
    .scope-toggle { display: flex; gap: 0.4rem; flex-wrap: wrap; }
    .toggle-btn {
      padding: 0.55rem 0.9rem;
      border: 1px solid var(--border-color);
      border-radius: var(--radius-sm);
      background: #fff;
      font-weight: 600;
      font-size: 0.82rem;
      cursor: pointer;
    }
    .toggle-btn.active {
      background: var(--primary);
      color: #fff;
      border-color: var(--primary);
    }
    .single-loan-select { min-width: 260px; flex: 1; }
    .budget-input-group { min-width: 260px; flex: 1; }
    .budget-row { display: flex; gap: 0.4rem; }

    .health-comfortable { color: var(--success); font-weight: 600; }
    .health-moderate { color: var(--info); font-weight: 600; }
    .health-tight { color: var(--warning); font-weight: 600; }
    .health-deficit { color: var(--danger); font-weight: 600; }

    .calc-form-grid, .modal-form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.85rem;
      margin-bottom: 1rem;
    }
    .inline-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
    .split-bar-wrap { margin: 1rem 0; }
    .split-bar {
      display: flex;
      height: 12px;
      border-radius: var(--radius-full);
      overflow: hidden;
      background: #e2e8f0;
    }
    .split-principal { background: #4f46e5; }
    .split-interest { background: #f59e0b; }
    .split-legend {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      margin-top: 0.35rem;
      color: var(--text-muted);
    }
    .formula-box {
      background: #f8fafc;
      border: 1px solid var(--border-color);
      border-left: 4px solid var(--primary);
      border-radius: var(--radius-md);
      padding: 0.9rem 1.1rem;
      margin: 1rem 0;
    }
    .formula-box h4 { margin-bottom: 0.5rem; font-size: 0.95rem; }
    .formula-box ul { padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.85rem; }
    .sub-heading { margin: 1.25rem 0 0.65rem; font-size: 0.98rem; }
    .selected-freq-row td { background: #eef2ff !important; }
    .schedule-scroll { max-height: 340px; overflow-y: auto; }

    .modal-lg { max-width: 760px; }
    .modal-xl { max-width: 920px; }
    .live-preview-box {
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      border-radius: var(--radius-md);
      padding: 0.85rem;
    }
    .preview-title { font-weight: 700; font-size: 0.85rem; margin-bottom: 0.5rem; color: var(--primary); }
    .preview-stats {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.5rem;
    }
    .preview-stats > div { display: flex; flex-direction: column; font-size: 0.82rem; }
    .preview-stats span { color: var(--text-muted); font-size: 0.72rem; }

    .payment-form-card {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: var(--radius-md);
      padding: 1rem;
      margin: 1rem 0;
    }
    .payment-form-card h4 { margin-bottom: 0.65rem; }
    .pay-form-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.65rem;
    }
    .pay-form-footer { display: flex; gap: 0.65rem; align-items: center; }
    .checkbox-inline { display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; margin-top: 0.5rem; }

    .empty-card { text-align: center; padding: 2.5rem 1.5rem; }
    .empty-icon { font-size: 2.5rem; display: block; margin-bottom: 0.5rem; }
    .empty-actions { display: flex; justify-content: center; gap: 0.75rem; margin-top: 1rem; flex-wrap: wrap; }
    .empty-inline { text-align: center; padding: 1.25rem; }
    .mt-1 { margin-top: 0.85rem; }
    .ml-1 { margin-left: 0.35rem; }
    .small-text { font-size: 0.8rem; }

    @media (max-width: 1024px) {
      .kpi-grid, .calc-summary-grid, .payoff-results-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .filter-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .family-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 768px) {
      .loans-cards-grid, .family-grid, .calc-form-grid, .modal-form-grid, .pay-form-grid, .preview-stats {
        grid-template-columns: 1fr;
      }
      .kpi-grid, .filter-grid, .calc-summary-grid, .payoff-results-grid {
        grid-template-columns: 1fr;
      }
      .pay-form-footer { flex-direction: column; align-items: stretch; }
    }
  `]
})
export class BankLoansComponent implements OnInit {
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  activeTab: 'loans' | 'payoff' | 'calculator' = 'loans';
  loading = false;
  errorMessage = '';
  successMessage = '';

  summary: BankLoansOverviewSummary | null = null;
  loans: BankLoan[] = [];
  familyMembers: FamilyMemberIncome[] = [];
  payoffPlan: BankPayoffPlan | null = null;

  filters = {
    search: '',
    loan_source: '',
    loan_category: '',
    payment_frequency: '',
    status: ''
  };

  // Payoff Planner controls (Bank-Side Loans ONLY)
  payoffFilterMode: 'total' | 'single' = 'total';
  selectedSingleBankLoanId: number | null = null;
  customMonthlyBudget: number | null = null;

  // Standalone Calculator state
  calcInput: {
    principalAmount: number;
    interestRate: number;
    rateType: LoanRateType;
    calculationMethod: LoanCalculationMethod;
    paymentFrequency: LoanPaymentFrequency;
    tenureMonths: number;
  } = {
    principalAmount: 200000,
    interestRate: 11.5,
    rateType: 'yearly',
    calculationMethod: 'reducing',
    paymentFrequency: 'monthly',
    tenureMonths: 24
  };
  calcResult: BankLoanCalculation | null = null;

  // Add/Edit Loan Modal
  showLoanModal = false;
  editingLoanId: number | null = null;
  saving = false;
  modalError = '';
  loanForm: {
    loan_source: BankLoanSource;
    loan_category: BankLoanCategory;
    family_member_id: number | null;
    loan_title: string;
    lender_name: string;
    principal_amount: number;
    interest_rate: number;
    rate_type: LoanRateType;
    calculation_method: LoanCalculationMethod;
    payment_frequency: LoanPaymentFrequency;
    tenure_months: number;
    start_date: string;
    notes: string;
  } = this.defaultLoanForm('bank');
  loanModalPreview: BankLoanCalculation | null = null;

  // Loan Detail + Payment Modal
  showDetailModal = false;
  selectedLoanDetail: BankLoan | null = null;
  detailError = '';
  savingPayment = false;
  paymentForm: {
    payment_type: 'emi' | 'interest_only' | 'principal_part' | 'full_settlement';
    total_amount: number;
    payment_date: string;
    payment_method: string;
    notes: string;
  } = {
    payment_type: 'emi',
    total_amount: 0,
    payment_date: new Date().toISOString().slice(0, 10),
    payment_method: 'bank_transfer',
    notes: ''
  };

  // Family Member Modal
  showFamilyModal = false;
  editingMemberId: number | null = null;
  savingFamily = false;
  familyModalError = '';
  familyForm: {
    name: string;
    relationship: FamilyRelationship;
    occupation: string;
    monthly_salary: number;
    monthly_expenses: number;
    is_contributing: boolean;
    notes: string;
  } = this.defaultFamilyForm();

  get activeBankLoansOnly(): BankLoan[] {
    return this.loans.filter(l => l.loan_source === 'bank' && l.status === 'active');
  }

  ngOnInit(): void {
    this.recomputeCalc();
    this.loadAll();
  }

  loadAll(): void {
    this.loading = true;
    this.errorMessage = '';

    this.api.getBankLoansSummary().subscribe({
      next: res => {
        if (res.success) {
          this.summary = res.data;
          if (!this.payoffPlan) {
            this.payoffPlan = res.data.payoffOverview;
          }
        }
        this.cdr.markForCheck();
      },
      error: err => {
        this.errorMessage = err.error?.error || 'Failed to load bank loans summary';
        this.cdr.markForCheck();
      }
    });

    this.loadLoans();
    this.loadFamilyMembers();
  }

  loadLoans(): void {
    this.api.getBankLoans(this.filters).subscribe({
      next: res => {
        this.loading = false;
        if (res.success) {
          this.loans = res.data;
          if (!this.selectedSingleBankLoanId && this.activeBankLoansOnly.length > 0) {
            this.selectedSingleBankLoanId = this.activeBankLoansOnly[0].id;
          }
        }
        this.cdr.markForCheck();
      },
      error: err => {
        this.loading = false;
        this.errorMessage = err.error?.error || 'Failed to load loans';
        this.cdr.markForCheck();
      }
    });
  }

  loadFamilyMembers(): void {
    this.api.getFamilyMembers().subscribe({
      next: res => {
        if (res.success) {
          this.familyMembers = res.data;
        }
        this.cdr.markForCheck();
      }
    });
  }

  switchToPayoffTab(): void {
    this.activeTab = 'payoff';
    this.loadPayoffPlan();
  }

  setPayoffScope(mode: 'total' | 'single'): void {
    this.payoffFilterMode = mode;
    if (mode === 'single' && !this.selectedSingleBankLoanId && this.activeBankLoansOnly.length > 0) {
      this.selectedSingleBankLoanId = this.activeBankLoansOnly[0].id;
    }
    this.loadPayoffPlan();
  }

  loadPayoffPlan(): void {
    const loanId = this.payoffFilterMode === 'single' ? this.selectedSingleBankLoanId : null;
    this.api.getBankPayoffPlan({
      loan_id: loanId,
      monthly_budget: this.customMonthlyBudget
    }).subscribe({
      next: res => {
        if (res.success) {
          this.payoffPlan = res.data;
        }
        this.cdr.markForCheck();
      }
    });
  }

  // ---------- Calculator ----------
  recomputeCalc(): void {
    this.calcResult = previewBankLoanCalculation(this.calcInput);
  }

  getComparisonItem(calc: BankLoanCalculation, key: string) {
    return calc.frequencyComparison[key as LoanPaymentFrequency];
  }

  saveFromCalculator(): void {
    this.openAddLoanModal(this.calcInput.calculationMethod === 'interest_only' ? 'local' : 'bank');
    this.loanForm.principal_amount = this.calcInput.principalAmount;
    this.loanForm.interest_rate = this.calcInput.interestRate;
    this.loanForm.rate_type = this.calcInput.rateType;
    this.loanForm.calculation_method = this.calcInput.calculationMethod;
    this.loanForm.payment_frequency = this.calcInput.paymentFrequency;
    this.loanForm.tenure_months = this.calcInput.tenureMonths;
    this.updateLoanModalPreview();
  }

  // ---------- Add / Edit Loan Modal ----------
  defaultLoanForm(source: BankLoanSource) {
    return {
      loan_source: source,
      loan_category: (source === 'local' ? 'local_interest' : 'personal') as BankLoanCategory,
      family_member_id: null as number | null,
      loan_title: '',
      lender_name: '',
      principal_amount: 100000,
      interest_rate: source === 'local' ? 2 : 11.5,
      rate_type: (source === 'local' ? 'monthly' : 'yearly') as LoanRateType,
      calculation_method: (source === 'local' ? 'interest_only' : 'reducing') as LoanCalculationMethod,
      payment_frequency: 'monthly' as LoanPaymentFrequency,
      tenure_months: 12,
      start_date: new Date().toISOString().slice(0, 10),
      notes: ''
    };
  }

  openAddLoanModal(source: BankLoanSource = 'bank'): void {
    this.editingLoanId = null;
    this.modalError = '';
    this.loanForm = this.defaultLoanForm(source);
    this.updateLoanModalPreview();
    this.showLoanModal = true;
  }

  openEditLoanModal(loan: BankLoan): void {
    this.editingLoanId = loan.id;
    this.modalError = '';
    this.loanForm = {
      loan_source: loan.loan_source,
      loan_category: loan.loan_category,
      family_member_id: loan.family_member_id ?? null,
      loan_title: loan.loan_title,
      lender_name: loan.lender_name,
      principal_amount: loan.principal_amount,
      interest_rate: loan.interest_rate,
      rate_type: loan.rate_type,
      calculation_method: loan.calculation_method,
      payment_frequency: loan.payment_frequency,
      tenure_months: loan.tenure_months,
      start_date: loan.start_date ? String(loan.start_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
      notes: loan.notes || ''
    };
    this.updateLoanModalPreview();
    this.showLoanModal = true;
  }

  onLoanSourceChange(source: BankLoanSource): void {
    this.loanForm.loan_source = source;
    if (source === 'local') {
      this.loanForm.loan_category = 'local_interest';
      this.loanForm.calculation_method = 'interest_only';
      this.loanForm.rate_type = 'monthly';
      if (this.loanForm.interest_rate === 11.5) this.loanForm.interest_rate = 2;
    } else {
      if (this.loanForm.loan_category === 'local_interest') this.loanForm.loan_category = 'personal';
      if (this.loanForm.calculation_method === 'interest_only') this.loanForm.calculation_method = 'reducing';
      this.loanForm.rate_type = 'yearly';
      if (this.loanForm.interest_rate === 2) this.loanForm.interest_rate = 11.5;
    }
    this.updateLoanModalPreview();
  }

  updateLoanModalPreview(): void {
    this.loanModalPreview = previewBankLoanCalculation({
      principalAmount: this.loanForm.principal_amount,
      interestRate: this.loanForm.interest_rate,
      rateType: this.loanForm.rate_type,
      calculationMethod: this.loanForm.calculation_method,
      paymentFrequency: this.loanForm.payment_frequency,
      tenureMonths: this.loanForm.tenure_months,
      startDate: this.loanForm.start_date
    });
  }

  closeLoanModal(): void {
    this.showLoanModal = false;
  }

  saveLoan(): void {
    if (!this.loanForm.loan_title.trim() || !this.loanForm.lender_name.trim()) {
      this.modalError = 'Please enter loan title and bank/lender name.';
      return;
    }
    if (!this.loanForm.principal_amount || this.loanForm.principal_amount <= 0) {
      this.modalError = 'Please enter a valid principal amount.';
      return;
    }
    this.saving = true;
    this.modalError = '';

    const obs = this.editingLoanId
      ? this.api.updateBankLoan(this.editingLoanId, this.loanForm)
      : this.api.createBankLoan(this.loanForm);

    obs.subscribe({
      next: res => {
        this.saving = false;
        if (res.success) {
          this.showLoanModal = false;
          this.flashSuccess(res.message || 'Loan saved');
          this.loadAll();
          if (this.activeTab === 'payoff') this.loadPayoffPlan();
        }
        this.cdr.markForCheck();
      },
      error: err => {
        this.saving = false;
        this.modalError = err.error?.error || 'Failed to save loan';
        this.cdr.markForCheck();
      }
    });
  }

  deleteLoan(loan: BankLoan): void {
    if (!confirm(`Delete "${loan.loan_title}"? This will also remove its payment history.`)) return;
    this.api.deleteBankLoan(loan.id).subscribe({
      next: () => {
        this.flashSuccess('Loan deleted');
        this.loadAll();
      },
      error: err => {
        this.errorMessage = err.error?.error || 'Failed to delete loan';
        this.cdr.markForCheck();
      }
    });
  }

  // ---------- Loan Detail & Payment Modal ----------
  openDetailModal(loanId: number): void {
    this.detailError = '';
    this.api.getBankLoanById(loanId).subscribe({
      next: res => {
        if (res.success) {
          this.selectedLoanDetail = res.data;
          const isInterestOnly = res.data.calculation_method === 'interest_only';
          this.paymentForm = {
            payment_type: isInterestOnly ? 'interest_only' : 'emi',
            total_amount: isInterestOnly
              ? (res.data.current_periodic_interest || res.data.periodic_payable_amount)
              : res.data.periodic_payable_amount,
            payment_date: new Date().toISOString().slice(0, 10),
            payment_method: res.data.loan_source === 'bank' ? 'bank_transfer' : 'cash',
            notes: ''
          };
          this.showDetailModal = true;
        }
        this.cdr.markForCheck();
      },
      error: err => {
        this.errorMessage = err.error?.error || 'Failed to load loan calculation details';
        this.cdr.markForCheck();
      }
    });
  }

  closeDetailModal(): void {
    this.showDetailModal = false;
    this.selectedLoanDetail = null;
  }

  onPaymentTypeChange(): void {
    if (!this.selectedLoanDetail) return;
    const d = this.selectedLoanDetail;
    if (this.paymentForm.payment_type === 'interest_only') {
      this.paymentForm.total_amount = d.current_periodic_interest || d.periodic_payable_amount;
    } else if (this.paymentForm.payment_type === 'full_settlement') {
      this.paymentForm.total_amount = Math.round(d.remaining_principal + (d.current_periodic_interest || 0));
    } else if (this.paymentForm.payment_type === 'emi') {
      this.paymentForm.total_amount = d.periodic_payable_amount;
    }
  }

  submitPayment(): void {
    if (!this.selectedLoanDetail) return;
    if (!this.paymentForm.total_amount || this.paymentForm.total_amount <= 0) {
      this.detailError = 'Enter a valid payment amount';
      return;
    }
    this.savingPayment = true;
    this.detailError = '';

    this.api.addBankLoanPayment(this.selectedLoanDetail.id, {
      total_amount: this.paymentForm.total_amount,
      payment_type: this.paymentForm.payment_type,
      payment_date: this.paymentForm.payment_date,
      payment_method: this.paymentForm.payment_method,
      notes: this.paymentForm.notes
    }).subscribe({
      next: () => {
        this.savingPayment = false;
        this.flashSuccess('Payment recorded successfully');
        this.openDetailModal(this.selectedLoanDetail!.id);
        this.loadAll();
      },
      error: err => {
        this.savingPayment = false;
        this.detailError = err.error?.error || 'Failed to record payment';
        this.cdr.markForCheck();
      }
    });
  }

  deletePayment(paymentId: number): void {
    if (!this.selectedLoanDetail || !confirm('Remove this payment record?')) return;
    this.api.deleteBankLoanPayment(this.selectedLoanDetail.id, paymentId).subscribe({
      next: () => {
        this.openDetailModal(this.selectedLoanDetail!.id);
        this.loadAll();
      }
    });
  }

  // ---------- Family Member Salary Modal ----------
  defaultFamilyForm() {
    return {
      name: '',
      relationship: 'self' as FamilyRelationship,
      occupation: '',
      monthly_salary: 35000,
      monthly_expenses: 10000,
      is_contributing: true,
      notes: ''
    };
  }

  openFamilyModal(member?: FamilyMemberIncome): void {
    this.familyModalError = '';
    if (member) {
      this.editingMemberId = member.id;
      this.familyForm = {
        name: member.name,
        relationship: member.relationship,
        occupation: member.occupation || '',
        monthly_salary: Number(member.monthly_salary || 0),
        monthly_expenses: Number(member.monthly_expenses || 0),
        is_contributing: Boolean(member.is_contributing),
        notes: member.notes || ''
      };
    } else {
      this.editingMemberId = null;
      this.familyForm = this.defaultFamilyForm();
    }
    this.showFamilyModal = true;
  }

  closeFamilyModal(): void {
    this.showFamilyModal = false;
  }

  saveFamilyMember(): void {
    if (!this.familyForm.name.trim()) {
      this.familyModalError = 'Member name is required.';
      return;
    }
    this.savingFamily = true;
    this.familyModalError = '';

    const obs = this.editingMemberId
      ? this.api.updateFamilyMember(this.editingMemberId, this.familyForm)
      : this.api.createFamilyMember(this.familyForm);

    obs.subscribe({
      next: () => {
        this.savingFamily = false;
        this.showFamilyModal = false;
        this.flashSuccess('Family salary details saved');
        this.loadAll();
        this.loadPayoffPlan();
      },
      error: err => {
        this.savingFamily = false;
        this.familyModalError = err.error?.error || 'Failed to save family member';
        this.cdr.markForCheck();
      }
    });
  }

  toggleMemberContribution(member: FamilyMemberIncome): void {
    this.api.updateFamilyMember(member.id, { is_contributing: !member.is_contributing }).subscribe({
      next: () => {
        this.loadAll();
        this.loadPayoffPlan();
      }
    });
  }

  deleteFamilyMember(member: FamilyMemberIncome): void {
    if (!confirm(`Remove "${member.name}" from family salary list?`)) return;
    this.api.deleteFamilyMember(member.id).subscribe({
      next: () => {
        this.flashSuccess('Family member removed');
        this.loadAll();
        this.loadPayoffPlan();
      }
    });
  }

  // ---------- Helpers ----------
  getFreqLabel(freq: LoanPaymentFrequency): string {
    return getFrequencyLabel(freq);
  }

  getCategoryIcon(cat: BankLoanCategory): string {
    const map: Record<BankLoanCategory, string> = {
      gold: '🥇',
      personal: '👤',
      home: '🏠',
      farming: '🌾',
      vehicle: '🚗',
      education: '🎓',
      business: '💼',
      local_interest: '💸',
      other: '📌'
    };
    return map[cat] || '🏦';
  }

  getCategoryLabel(cat: BankLoanCategory): string {
    const map: Record<BankLoanCategory, string> = {
      gold: 'Gold Loan',
      personal: 'Personal Loan',
      home: 'Home Loan',
      farming: 'Farming Loan',
      vehicle: 'Vehicle Loan',
      education: 'Education Loan',
      business: 'Business Loan',
      local_interest: 'Local Interest',
      other: 'Other Loan'
    };
    return map[cat] || cat;
  }

  getProgressPct(loan: BankLoan): number {
    if (!loan.principal_amount || loan.principal_amount <= 0) return 0;
    const paid = Math.max(0, loan.principal_amount - loan.remaining_principal);
    return Math.min(100, Math.round((paid / loan.principal_amount) * 100));
  }

  private flashSuccess(msg: string): void {
    this.successMessage = msg;
    setTimeout(() => {
      this.successMessage = '';
      this.cdr.markForCheck();
    }, 3500);
  }
}
