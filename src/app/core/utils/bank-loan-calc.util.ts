import {
  AmortizationRow,
  BankLoanCalculation,
  BankLoanRemainingBreakdown,
  FrequencyComparisonItem,
  LoanCalculationMethod,
  LoanPaymentFrequency,
  LoanRateType
} from '../models/loan.model';

const FREQUENCY_MONTHS: Record<LoanPaymentFrequency, number> = {
  monthly: 1,
  half_yearly: 6,
  yearly: 12
};

const FREQUENCY_LABELS: Record<LoanPaymentFrequency, string> = {
  monthly: 'Every Month',
  half_yearly: '6 Months Once',
  yearly: 'Yearly'
};

function round2(val: number): number {
  return Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
}

export function getFrequencyMonths(freq: LoanPaymentFrequency): number {
  return FREQUENCY_MONTHS[freq] || 1;
}

export function getFrequencyLabel(freq: LoanPaymentFrequency): string {
  return FREQUENCY_LABELS[freq] || 'Every Month';
}

function addMonths(dateStr: string | undefined, monthsToAdd: number): string {
  const base = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(base.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + monthsToAdd, base.getUTCDate()));
  return d.toISOString().slice(0, 10);
}

function calculateSingle(params: {
  principalAmount: number;
  interestRate: number;
  rateType: LoanRateType;
  calculationMethod: LoanCalculationMethod;
  paymentFrequency: LoanPaymentFrequency;
  tenureMonths: number;
  startDate?: string;
  customPeriodicPayable?: number | null;
}): Omit<BankLoanCalculation, 'frequencyComparison'> {
  const P = Math.max(0, Number(params.principalAmount || 0));
  const rawRate = Math.max(0, Number(params.interestRate || 0));
  const annualRate = params.rateType === 'monthly' ? rawRate * 12 : rawRate;
  const monthlyRate = annualRate / 12;
  const periodMonths = getFrequencyMonths(params.paymentFrequency);
  const tenure = Math.max(1, Math.round(Number(params.tenureMonths || 12)));
  const N = Math.max(1, Math.ceil(tenure / periodMonths));
  const r = (annualRate / 100) * (periodMonths / 12);
  const effectiveStart = params.startDate || new Date().toISOString().slice(0, 10);

  let periodicPayableAmount = 0;
  let totalInterestAmount = 0;
  let totalPayableAmount = 0;
  const schedule: AmortizationRow[] = [];

  if (P > 0) {
    if (params.calculationMethod === 'interest_only') {
      const interestPerPeriod = round2(P * r);
      periodicPayableAmount = interestPerPeriod;
      totalInterestAmount = round2(interestPerPeriod * N);
      totalPayableAmount = round2(P + totalInterestAmount);

      for (let i = 1; i <= N; i++) {
        const isLast = i === N;
        schedule.push({
          period: i,
          dueDate: addMonths(effectiveStart, i * periodMonths),
          openingBalance: round2(P),
          payableAmount: isLast ? round2(interestPerPeriod + P) : interestPerPeriod,
          interestPart: interestPerPeriod,
          principalPart: isLast ? round2(P) : 0,
          closingBalance: isLast ? 0 : round2(P),
          note: isLast ? 'Interest + Principal settlement' : 'Interest-only payment'
        });
      }
    } else if (params.calculationMethod === 'flat') {
      totalInterestAmount = round2(P * (annualRate / 100) * (tenure / 12));
      totalPayableAmount = round2(P + totalInterestAmount);
      periodicPayableAmount = params.customPeriodicPayable && Number(params.customPeriodicPayable) > 0
        ? round2(params.customPeriodicPayable)
        : round2(totalPayableAmount / N);

      const interestPerPeriod = round2(totalInterestAmount / N);
      const principalPerPeriod = round2(P / N);
      let balance = P;

      for (let i = 1; i <= N; i++) {
        const isLast = i === N;
        const principalPart = isLast ? round2(balance) : principalPerPeriod;
        const interestPart = isLast
          ? round2(totalInterestAmount - interestPerPeriod * (N - 1))
          : interestPerPeriod;
        const closingBalance = Math.max(0, round2(balance - principalPart));

        schedule.push({
          period: i,
          dueDate: addMonths(effectiveStart, i * periodMonths),
          openingBalance: round2(balance),
          payableAmount: round2(principalPart + interestPart),
          interestPart,
          principalPart,
          closingBalance
        });
        balance = closingBalance;
      }
    } else {
      if (params.customPeriodicPayable && Number(params.customPeriodicPayable) > 0) {
        periodicPayableAmount = round2(params.customPeriodicPayable);
      } else if (r === 0) {
        periodicPayableAmount = round2(P / N);
      } else {
        const factor = Math.pow(1 + r, N);
        periodicPayableAmount = round2((P * r * factor) / (factor - 1));
      }

      let balance = P;
      let accumInterest = 0;

      for (let i = 1; i <= N; i++) {
        const isLast = i === N;
        const interestPart = round2(balance * r);
        let principalPart = isLast ? round2(balance) : round2(periodicPayableAmount - interestPart);
        if (principalPart < 0) principalPart = 0;
        if (principalPart > balance) principalPart = round2(balance);
        const payableAmount = isLast ? round2(principalPart + interestPart) : periodicPayableAmount;
        const closingBalance = Math.max(0, round2(balance - principalPart));

        accumInterest = round2(accumInterest + interestPart);
        schedule.push({
          period: i,
          dueDate: addMonths(effectiveStart, i * periodMonths),
          openingBalance: round2(balance),
          payableAmount,
          interestPart,
          principalPart,
          closingBalance
        });
        balance = closingBalance;
      }

      totalInterestAmount = round2(accumInterest);
      totalPayableAmount = round2(P + totalInterestAmount);
    }
  }

  const monthlyEquivalentPayable = round2(periodicPayableAmount / periodMonths);
  const interestPercentageOfTotal = totalPayableAmount > 0
    ? round2((totalInterestAmount / totalPayableAmount) * 100)
    : 0;
  const ratePct = round2(r * 100);
  const freqLabel = getFrequencyLabel(params.paymentFrequency);

  const formulaSteps = [
    `Actual Principal Amount (P) = ₹${P.toLocaleString('en-IN')}`,
    `Annual Interest Rate (R) = ${round2(annualRate)}% p.a. (${round2(monthlyRate)}% per month)`,
    `Payment Cycle = ${freqLabel} (${periodMonths} mo${periodMonths > 1 ? 's' : ''}/cycle) → Cycle Rate (r) = ${ratePct}%`,
    `Tenure = ${tenure} months → Total Installments (N) = ${N}`
  ];

  if (params.calculationMethod === 'interest_only') {
    formulaSteps.push(`Periodic Interest Only = P × r = ₹${periodicPayableAmount.toLocaleString('en-IN')} (${freqLabel})`);
    formulaSteps.push(`Total Interest for ${N} cycles = ₹${totalInterestAmount.toLocaleString('en-IN')}`);
  } else if (params.calculationMethod === 'flat') {
    formulaSteps.push(`Flat Total Interest = P × (R/100) × (Tenure/12) = ₹${totalInterestAmount.toLocaleString('en-IN')}`);
    formulaSteps.push(`Payable (${freqLabel}) = (Principal + Interest) / ${N} = ₹${periodicPayableAmount.toLocaleString('en-IN')}`);
  } else {
    formulaSteps.push(`Bank Reducing EMI = [P × r × (1+r)^N] / [(1+r)^N - 1] = ₹${periodicPayableAmount.toLocaleString('en-IN')} (${freqLabel})`);
    formulaSteps.push(`Total Interest Across ${N} Installments = ₹${totalInterestAmount.toLocaleString('en-IN')}`);
  }
  formulaSteps.push(`Full Payable Amount (Actual + Interest) = ₹${totalPayableAmount.toLocaleString('en-IN')}`);

  return {
    principalAmount: round2(P),
    annualRate: round2(annualRate),
    monthlyRate: round2(monthlyRate),
    periodMonths,
    periodicRatePct: ratePct,
    installmentsCount: N,
    periodicPayableAmount,
    monthlyEquivalentPayable,
    totalInterestAmount,
    totalPayableAmount,
    interestPercentageOfTotal,
    schedule,
    formulaSteps
  };
}

export function previewBankLoanCalculation(params: {
  principalAmount: number;
  interestRate: number;
  rateType: LoanRateType;
  calculationMethod: LoanCalculationMethod;
  paymentFrequency: LoanPaymentFrequency;
  tenureMonths: number;
  startDate?: string;
  customPeriodicPayable?: number | null;
  installmentsPaidAlready?: number;
  currentFuturePrincipal?: number | null;
}): BankLoanCalculation {
  const primary = calculateSingle(params);
  const frequencies: LoanPaymentFrequency[] = ['monthly', 'half_yearly', 'yearly'];
  const frequencyComparison = {} as Record<LoanPaymentFrequency, FrequencyComparisonItem>;

  for (const freq of frequencies) {
    const useCustom = freq === params.paymentFrequency ? params.customPeriodicPayable : null;
    const res = calculateSingle({ ...params, paymentFrequency: freq, customPeriodicPayable: useCustom });
    frequencyComparison[freq] = {
      frequency: freq,
      label: getFrequencyLabel(freq),
      periodMonths: res.periodMonths,
      installmentsCount: res.installmentsCount,
      periodicPayableAmount: res.periodicPayableAmount,
      monthlyEquivalentPayable: res.monthlyEquivalentPayable,
      totalInterestAmount: res.totalInterestAmount,
      totalPayableAmount: res.totalPayableAmount
    };
  }

  const paidAlready = Math.max(0, Math.round(Number(params.installmentsPaidAlready || 0)));
  const periodMonths = getFrequencyMonths(params.paymentFrequency);
  const tenureMonths = Math.max(1, Math.round(Number(params.tenureMonths || 12)));
  const futureInput = params.currentFuturePrincipal !== undefined && params.currentFuturePrincipal !== null
    ? Math.max(0, Number(params.currentFuturePrincipal))
    : null;

  let remainingBreakdown: BankLoanRemainingBreakdown | null = null;
  if (paidAlready > 0 || (futureInput !== null && futureInput > 0)) {
    const remainingMonths = Math.max(1, tenureMonths - paidAlready * periodMonths);
    const estBalAfterPaid = paidAlready > 0 && primary.schedule[paidAlready - 1]
      ? primary.schedule[paidAlready - 1].closingBalance
      : primary.principalAmount;
    const remPrincipal = futureInput !== null && futureInput > 0 ? futureInput : estBalAfterPaid;

    const remCalc = calculateSingle({
      principalAmount: remPrincipal,
      interestRate: params.interestRate,
      rateType: params.rateType,
      calculationMethod: params.calculationMethod,
      paymentFrequency: params.paymentFrequency,
      tenureMonths: remainingMonths,
      startDate: params.startDate,
      customPeriodicPayable: params.customPeriodicPayable
    });

    remainingBreakdown = {
      installmentsPaidAlready: paidAlready,
      remainingMonths,
      remainingInstallments: remCalc.installmentsCount,
      remainingPrincipal: round2(remPrincipal),
      remainingPeriodicPayable: remCalc.periodicPayableAmount,
      remainingInterest: remCalc.totalInterestAmount,
      remainingTotalPayable: remCalc.totalPayableAmount,
      remainingSchedule: remCalc.schedule
    };
  }

  return {
    ...primary,
    frequencyComparison,
    remainingBreakdown
  };
}
