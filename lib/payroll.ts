// SOCSO contribution table (employee + employer) keyed by wage bracket ceiling
const SOCSO_TABLE: { ceiling: number; employee: number; employer: number }[] = [
  { ceiling: 30, employee: 0.10, employer: 0.40 },
  { ceiling: 50, employee: 0.20, employer: 0.65 },
  { ceiling: 70, employee: 0.30, employer: 0.85 },
  { ceiling: 100, employee: 0.40, employer: 1.25 },
  { ceiling: 140, employee: 0.60, employer: 1.75 },
  { ceiling: 200, employee: 0.85, employer: 2.50 },
  { ceiling: 300, employee: 1.25, employer: 3.75 },
  { ceiling: 400, employee: 1.65, employer: 5.00 },
  { ceiling: 500, employee: 2.10, employer: 6.25 },
  { ceiling: 600, employee: 2.50, employer: 7.50 },
  { ceiling: 700, employee: 2.95, employer: 8.75 },
  { ceiling: 800, employee: 3.35, employer: 10.00 },
  { ceiling: 900, employee: 3.80, employer: 11.25 },
  { ceiling: 1000, employee: 4.20, employer: 12.50 },
  { ceiling: 1100, employee: 4.65, employer: 13.75 },
  { ceiling: 1200, employee: 5.05, employer: 15.00 },
  { ceiling: 1300, employee: 5.50, employer: 16.25 },
  { ceiling: 1400, employee: 5.90, employer: 17.50 },
  { ceiling: 1500, employee: 6.35, employer: 18.75 },
  { ceiling: 1600, employee: 6.75, employer: 20.00 },
  { ceiling: 1700, employee: 7.20, employer: 21.25 },
  { ceiling: 1800, employee: 7.60, employer: 22.50 },
  { ceiling: 1900, employee: 8.05, employer: 23.75 },
  { ceiling: 2000, employee: 8.45, employer: 25.00 },
  { ceiling: 2100, employee: 8.90, employer: 26.25 },
  { ceiling: 2200, employee: 9.30, employer: 27.50 },
  { ceiling: 2300, employee: 9.75, employer: 28.75 },
  { ceiling: 2400, employee: 10.15, employer: 30.00 },
  { ceiling: 2500, employee: 10.60, employer: 31.25 },
  { ceiling: 2600, employee: 11.00, employer: 32.50 },
  { ceiling: 2700, employee: 11.45, employer: 33.75 },
  { ceiling: 2800, employee: 11.85, employer: 35.00 },
  { ceiling: 2900, employee: 12.30, employer: 36.25 },
  { ceiling: 3000, employee: 12.70, employer: 37.50 },
  { ceiling: 3100, employee: 13.15, employer: 38.75 },
  { ceiling: 3200, employee: 13.55, employer: 40.00 },
  { ceiling: 3300, employee: 14.00, employer: 41.25 },
  { ceiling: 3400, employee: 14.40, employer: 42.50 },
  { ceiling: 3500, employee: 14.85, employer: 43.75 },
  { ceiling: 3600, employee: 15.25, employer: 45.00 },
  { ceiling: 3700, employee: 15.70, employer: 46.25 },
  { ceiling: 3800, employee: 16.10, employer: 47.50 },
  { ceiling: 3900, employee: 16.55, employer: 48.75 },
  { ceiling: 4000, employee: 16.95, employer: 50.00 },
]

export interface PayrollInput {
  baseSalary: number
  otHours: number
  approvedAllowances: number
  otMultiplier?: number
  workingDays?: number
  hoursPerDay?: number
}

export interface PayrollResult {
  baseSalary: number
  otPay: number
  totalAllowances: number
  grossPay: number
  epfEmployee: number
  epfEmployer: number
  socsoEmployee: number
  socsoEmployer: number
  netPay: number
}

export function hourlyRate(
  baseSalary: number,
  workingDays = 26,
  hoursPerDay = 8
): number {
  return baseSalary / workingDays / hoursPerDay
}

export function calculateOTPay(
  otHours: number,
  baseSalary: number,
  multiplier = 1.5,
  workingDays = 26,
  hoursPerDay = 8
): number {
  return round2(otHours * hourlyRate(baseSalary, workingDays, hoursPerDay) * multiplier)
}

export function calculateEPF(baseSalary: number): { employee: number; employer: number } {
  return {
    employee: round2(baseSalary * 0.11),
    employer: round2(baseSalary * (baseSalary <= 5000 ? 0.13 : 0.12)),
  }
}

export function calculateSOCSO(baseSalary: number): { employee: number; employer: number } {
  const bracket = SOCSO_TABLE.find((b) => baseSalary <= b.ceiling)
  if (!bracket) {
    // Capped at RM4,000 bracket
    const last = SOCSO_TABLE[SOCSO_TABLE.length - 1]
    return { employee: last.employee, employer: last.employer }
  }
  return { employee: bracket.employee, employer: bracket.employer }
}

export function calculatePayroll(input: PayrollInput): PayrollResult {
  const {
    baseSalary,
    otHours,
    approvedAllowances,
    otMultiplier = 1.5,
    workingDays = 26,
    hoursPerDay = 8,
  } = input

  const otPay = calculateOTPay(otHours, baseSalary, otMultiplier, workingDays, hoursPerDay)
  const grossPay = round2(baseSalary + otPay + approvedAllowances)
  const epf = calculateEPF(baseSalary)
  const socso = calculateSOCSO(baseSalary)
  const netPay = round2(grossPay - epf.employee - socso.employee)

  return {
    baseSalary,
    otPay,
    totalAllowances: approvedAllowances,
    grossPay,
    epfEmployee: epf.employee,
    epfEmployer: epf.employer,
    socsoEmployee: socso.employee,
    socsoEmployer: socso.employer,
    netPay,
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function formatRM(amount: number): string {
  return `RM ${amount.toFixed(2)}`
}
