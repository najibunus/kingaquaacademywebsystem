export interface PayrollClassRow {
  id: string;
  label: string;
  basePay: number;
  quantity: number;
  scheduleCount?: number;
  isDefault?: boolean;
}

export interface PayrollOtherRow {
  id: string;
  label: string;
  description: string;
  basePay: number;
  quantity: number;
}

export interface PayrollDeductionRow {
  label: string;
  description: string;
  basePay: number; // stored as positive magnitude (e.g. 260.70), subtracted in totals
  quantity: number;
}

export interface PayrollSheetData {
  coachId: string;
  trainerName: string;
  nric: string;
  bankName: string;
  accountNo: string;
  month: number; // 1 - 12
  year: number;
  classRows: PayrollClassRow[];
  adminRow: {
    basePay: number;
    quantity: number;
  };
  extraRow: {
    basePay: number;
    quantity: number;
  };
  otherRows: [PayrollOtherRow, PayrollOtherRow, PayrollOtherRow];
  deductionRow: PayrollDeductionRow;
  remarks: string;
}

export interface SavedTrainerPayrollProfile {
  nric?: string;
  bankName?: string;
  accountNo?: string;
  adminBasePay?: number;
  adminQuantity?: number;
  defaultDeductionLabel?: string;
  defaultDeductionAmount?: number;
  classRates?: Record<string, number>;
  sheets?: Record<string, Partial<PayrollSheetData>>;
}

export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const DEFAULT_PAYROLL_CLASS_CATEGORIES = [
  "Advance",
  "Beginner",
  "Kiddies",
  "Private",
] as const;

export const COMPANY_PAYSLIP_INFO = {
  name: "KENCANA AQUA ACADEMY",
  ssm: "SSM Reg. No. : NS0250087-D",
  addressLines: [
    "No.72A, Jalan Kencana 1/2,",
    "Taman Pura Kencana,",
    "83300 Seri Gading, Johor Darul Takzim",
  ],
  tel: "Tel : +6011-1949 5057 / +6017-227 1341",
} as const;

/**
 * Normalizes a database class name / type into a clean payslip program category
 * matching KingAqua Academy's payroll template (Advance, Beginner, Kiddies, Private, etc.).
 */
export function classifyScheduleProgram(
  className?: string | null,
  classType?: string | null
): string {
  const raw = `${className || ""} ${classType || ""}`.trim();
  const lower = raw.toLowerCase();

  if (lower.includes("advance") || lower.includes("adv01") || /\badv\b/.test(lower)) {
    return "Advance";
  }
  if (lower.includes("novice plus") || lower.includes("novice+")) {
    return "Novice Plus";
  }
  if (lower.includes("novice")) {
    return "Novice";
  }
  if (lower.includes("beginner") || /\bbeg\b/.test(lower)) {
    return "Beginner";
  }
  if (lower.includes("kiddies") || lower.includes("kiddie") || lower.includes("kids")) {
    return "Kiddies";
  }
  if (lower.includes("private") || lower.includes("1-on-1") || lower.includes("1 on 1")) {
    return "Private";
  }
  if (lower.includes("ladies") || lower.includes("lady")) {
    return "Ladies";
  }
  if (lower.includes("mens") || lower.includes("men's") || /\bmen\b/.test(lower)) {
    return "Mens";
  }
  if (lower.includes("aquaplay") || lower.includes("aqua play")) {
    return "AquaPlay";
  }

  return (className || classType || "General Class").trim();
}

export function safeNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

export function calcLineTotal(basePay: number, quantity: number): number {
  const raw = safeNumber(basePay) * safeNumber(quantity);
  return Math.round(raw * 100) / 100;
}

export interface PayrollTotals {
  classTotal: number;
  totalClassQuantity: number;
  adminTotal: number;
  extraTotal: number;
  othersTotal: number;
  grossTotal: number;
  deductionTotal: number;
  grandTotal: number;
}

export function calculatePayrollTotals(sheet: PayrollSheetData): PayrollTotals {
  let classTotal = 0;
  let totalClassQuantity = 0;
  for (const row of sheet.classRows) {
    classTotal += calcLineTotal(row.basePay, row.quantity);
    totalClassQuantity += safeNumber(row.quantity);
  }

  const adminTotal = calcLineTotal(sheet.adminRow.basePay, sheet.adminRow.quantity);
  const extraTotal = calcLineTotal(sheet.extraRow.basePay, sheet.extraRow.quantity);

  let othersTotal = 0;
  for (const row of sheet.otherRows) {
    othersTotal += calcLineTotal(row.basePay, row.quantity);
  }

  const grossTotal = Math.round((classTotal + adminTotal + extraTotal + othersTotal) * 100) / 100;
  const deductionTotal = Math.abs(
    calcLineTotal(sheet.deductionRow.basePay, sheet.deductionRow.quantity)
  );
  const grandTotal = Math.round((grossTotal - deductionTotal) * 100) / 100;

  return {
    classTotal: Math.round(classTotal * 100) / 100,
    totalClassQuantity,
    adminTotal,
    extraTotal,
    othersTotal: Math.round(othersTotal * 100) / 100,
    grossTotal,
    deductionTotal,
    grandTotal,
  };
}

/**
 * Formats an accounting number like 2,549.30 or "-" when zero.
 */
export function formatAccountingAmount(amount: number, showDashIfZero = true): string {
  const n = safeNumber(amount);
  if (showDashIfZero && Math.abs(n) < 0.005) {
    return "-";
  }
  return Math.abs(n).toLocaleString("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatMonthYearShort(month1To12: number, year: number): string {
  const label = MONTHS_SHORT[month1To12 - 1] || "Jan";
  return `${label} ${year}`;
}

export function makeMonthKey(year: number, month1To12: number): string {
  return `${year}-${String(month1To12).padStart(2, "0")}`;
}
