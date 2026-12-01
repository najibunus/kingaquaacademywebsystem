"use client";

import React, { useState, useMemo, useTransition } from "react";
import { expandScheduleRecords, parseScheduleNotes, formatTimeRange } from "@/app/coach/portal/CoachScheduleTableClient";
import {
  COMPANY_PAYSLIP_INFO,
  DEFAULT_PAYROLL_CLASS_CATEGORIES,
  MONTHS_FULL,
  calcLineTotal,
  calculatePayrollTotals,
  classifyScheduleProgram,
  formatAccountingAmount,
  formatMonthYearShort,
  makeMonthKey,
  type PayrollClassRow,
  type PayrollOtherRow,
  type PayrollSheetData,
  type SavedTrainerPayrollProfile,
} from "@/lib/payroll/types";
import { saveTrainerPayrollAction } from "@/lib/actions/payroll";
import styles from "./payroll.module.css";

export interface PayrollTrainerOption {
  id: string;
  display_name: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  rate_per_class: number;
  payroll_profile: SavedTrainerPayrollProfile | null;
}

export interface PayrollScheduleRecord {
  id: string;
  coach_id: string;
  class_id: string;
  date: string;
  status: string;
  notes: string | null;
  created_at: string;
  classes?: {
    id: string;
    name: string;
    type: string;
    locations?: { name: string } | null;
  } | null;
}

interface Props {
  trainers: PayrollTrainerOption[];
  scheduleRecords: PayrollScheduleRecord[];
}

function getScheduleCountsForTrainerMonth(
  expandedRecords: PayrollScheduleRecord[],
  coachId: string,
  year: number,
  month1To12: number,
  attendanceMode: "present" | "all"
): {
  countsByCategory: Map<string, number>;
  matchedRecords: PayrollScheduleRecord[];
} {
  const prefix = makeMonthKey(year, month1To12);
  const matchedRecords = expandedRecords.filter((rec) => {
    if (rec.coach_id !== coachId) return false;
    if (!rec.date || !rec.date.startsWith(prefix)) return false;
    if (attendanceMode === "present" && rec.status !== "present") return false;
    return true;
  });

  const countsByCategory = new Map<string, number>();
  for (const rec of matchedRecords) {
    const category = classifyScheduleProgram(rec.classes?.name, rec.classes?.type);
    countsByCategory.set(category, (countsByCategory.get(category) || 0) + 1);
  }

  return { countsByCategory, matchedRecords };
}

function buildInitialSheetForTrainer(
  trainer: PayrollTrainerOption | undefined,
  year: number,
  month1To12: number,
  countsByCategory: Map<string, number>,
  preferSavedMonthSheet = true
): PayrollSheetData {
  const defaultRate =
    trainer && trainer.rate_per_class > 0 ? trainer.rate_per_class : 10;
  const profile = trainer?.payroll_profile;
  const monthKey = makeMonthKey(year, month1To12);
  const savedSheet = preferSavedMonthSheet ? profile?.sheets?.[monthKey] : undefined;

  const savedClassRates = profile?.classRates || {};

  // Build default class rows (Advance, Beginner, Kiddies, Private + any extra scheduled categories)
  const orderedCategories: string[] = [...DEFAULT_PAYROLL_CLASS_CATEGORIES];
  for (const cat of countsByCategory.keys()) {
    if (!orderedCategories.includes(cat)) {
      orderedCategories.push(cat);
    }
  }

  let classRows: PayrollClassRow[];
  if (savedSheet && Array.isArray(savedSheet.classRows) && savedSheet.classRows.length > 0) {
    classRows = savedSheet.classRows.map((r, idx) => ({
      id: r.id || `cls_${idx}`,
      label: r.label,
      basePay: Number(r.basePay) || 0,
      quantity: Number(r.quantity) || 0,
      scheduleCount: countsByCategory.get(r.label) || 0,
      isDefault: DEFAULT_PAYROLL_CLASS_CATEGORIES.includes(r.label as any),
    }));
  } else {
    classRows = orderedCategories.map((cat) => {
      const qty = countsByCategory.get(cat) || 0;
      const savedRate = savedClassRates[cat];
      return {
        id: `cls_${cat.toLowerCase().replace(/\s+/g, "_")}`,
        label: cat,
        basePay: savedRate !== undefined ? Number(savedRate) : defaultRate,
        quantity: qty,
        scheduleCount: qty,
        isDefault: DEFAULT_PAYROLL_CLASS_CATEGORIES.includes(cat as any),
      };
    });
  }

  const defaultOtherRows: [PayrollOtherRow, PayrollOtherRow, PayrollOtherRow] = [
    { id: "other_1", label: "Other:", description: "", basePay: 0, quantity: 0 },
    { id: "other_2", label: "Other:", description: "", basePay: 0, quantity: 0 },
    { id: "other_3", label: "Other:", description: "", basePay: 0, quantity: 0 },
  ];

  const savedOthers = savedSheet?.otherRows;
  const otherRows: [PayrollOtherRow, PayrollOtherRow, PayrollOtherRow] = [
    savedOthers?.[0]
      ? { ...defaultOtherRows[0], ...savedOthers[0] }
      : defaultOtherRows[0],
    savedOthers?.[1]
      ? { ...defaultOtherRows[1], ...savedOthers[1] }
      : defaultOtherRows[1],
    savedOthers?.[2]
      ? { ...defaultOtherRows[2], ...savedOthers[2] }
      : defaultOtherRows[2],
  ];

  const defaultDedAmount = profile?.defaultDeductionAmount ?? 0;

  return {
    coachId: trainer?.id || "",
    trainerName: trainer?.display_name || "",
    nric: savedSheet?.nric ?? profile?.nric ?? "",
    bankName: savedSheet?.bankName ?? profile?.bankName ?? "",
    accountNo: savedSheet?.accountNo ?? profile?.accountNo ?? "",
    month: month1To12,
    year,
    classRows,
    adminRow: savedSheet?.adminRow
      ? {
          basePay: Number(savedSheet.adminRow.basePay) || 0,
          quantity: Number(savedSheet.adminRow.quantity) || 0,
        }
      : {
          basePay: profile?.adminBasePay ?? 0,
          quantity:
            profile?.adminQuantity !== undefined
              ? profile.adminQuantity
              : profile?.adminBasePay && profile.adminBasePay > 0
              ? 1
              : 0,
        },
    extraRow: savedSheet?.extraRow
      ? {
          basePay: Number(savedSheet.extraRow.basePay) || 0,
          quantity: Number(savedSheet.extraRow.quantity) || 0,
        }
      : { basePay: 0, quantity: 0 },
    otherRows,
    deductionRow: savedSheet?.deductionRow
      ? {
          label: "Other:",
          description:
            savedSheet.deductionRow.description || "KWSP, EIS, SOCSO",
          basePay: Math.abs(Number(savedSheet.deductionRow.basePay) || 0),
          quantity: Number(savedSheet.deductionRow.quantity) || 0,
        }
      : {
          label: "Other:",
          description: profile?.defaultDeductionLabel || "KWSP, EIS, SOCSO",
          basePay: defaultDedAmount,
          quantity: defaultDedAmount > 0 ? 1 : 0,
        },
    remarks: savedSheet?.remarks ?? "",
  };
}

function parseNumericInput(val: string): number {
  const cleaned = val.replace(/,/g, "").trim();
  if (cleaned === "" || cleaned === "-") return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export default function AdminPayrollClient({ trainers, scheduleRecords }: Props) {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1); // 1 - 12
  const [selectedTrainerId, setSelectedTrainerId] = useState<string>(
    trainers[0]?.id || ""
  );
  const [attendanceMode, setAttendanceMode] = useState<"present" | "all">("present");
  const [activeTab, setActiveTab] = useState<"template" | "list">("template");
  const [showScheduleBreakdown, setShowScheduleBreakdown] = useState<boolean>(false);

  const [isSaving, startSaveTransition] = useTransition();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Local cache of saved profiles so switching back and forth keeps edits in session
  const [localProfiles, setLocalProfiles] = useState<
    Record<string, SavedTrainerPayrollProfile | null>
  >(() => {
    const map: Record<string, SavedTrainerPayrollProfile | null> = {};
    for (const t of trainers) {
      map[t.id] = t.payroll_profile;
    }
    return map;
  });

  // Expand multi-session coach_attendance JSON records once
  const expandedRecords = useMemo(
    () => expandScheduleRecords(scheduleRecords as any) as PayrollScheduleRecord[],
    [scheduleRecords]
  );

  const trainersWithLocalProfile = useMemo(
    () =>
      trainers.map((t) => ({
        ...t,
        payroll_profile: localProfiles[t.id] ?? t.payroll_profile,
      })),
    [trainers, localProfiles]
  );

  const selectedTrainer = useMemo(
    () => trainersWithLocalProfile.find((t) => t.id === selectedTrainerId),
    [trainersWithLocalProfile, selectedTrainerId]
  );

  const { countsByCategory, matchedRecords } = useMemo(
    () =>
      getScheduleCountsForTrainerMonth(
        expandedRecords,
        selectedTrainerId,
        selectedYear,
        selectedMonth,
        attendanceMode
      ),
    [expandedRecords, selectedTrainerId, selectedYear, selectedMonth, attendanceMode]
  );

  const [sheet, setSheet] = useState<PayrollSheetData>(() =>
    buildInitialSheetForTrainer(
      trainersWithLocalProfile[0],
      now.getFullYear(),
      now.getMonth() + 1,
      getScheduleCountsForTrainerMonth(
        expandedRecords,
        trainersWithLocalProfile[0]?.id || "",
        now.getFullYear(),
        now.getMonth() + 1,
        "present"
      ).countsByCategory,
      true
    )
  );

  function loadTrainerMonth(
    trainerId: string,
    year: number,
    month: number,
    mode: "present" | "all" = attendanceMode,
    preferSaved = true
  ) {
    const t = trainersWithLocalProfile.find((item) => item.id === trainerId);
    const { countsByCategory: counts } = getScheduleCountsForTrainerMonth(
      expandedRecords,
      trainerId,
      year,
      month,
      mode
    );
    setSheet(buildInitialSheetForTrainer(t, year, month, counts, preferSaved));
    setFeedback(null);
  }

  function handleSelectTrainer(nextId: string) {
    setSelectedTrainerId(nextId);
    loadTrainerMonth(nextId, selectedYear, selectedMonth, attendanceMode, true);
  }

  function handleStepMonth(delta: number) {
    let nextMonth = selectedMonth + delta;
    let nextYear = selectedYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setSelectedMonth(nextMonth);
    setSelectedYear(nextYear);
    loadTrainerMonth(selectedTrainerId, nextYear, nextMonth, attendanceMode, true);
  }

  function handleAttendanceModeChange(mode: "present" | "all") {
    setAttendanceMode(mode);
    const { countsByCategory: counts } = getScheduleCountsForTrainerMonth(
      expandedRecords,
      selectedTrainerId,
      selectedYear,
      selectedMonth,
      mode
    );
    // Sync schedule quantities into current class rows immediately
    syncCountsIntoSheet(counts);
  }

  function syncCountsIntoSheet(counts: Map<string, number>) {
    setSheet((prev) => {
      const existingLabels = new Set(prev.classRows.map((r) => r.label));
      const defaultRate =
        selectedTrainer && selectedTrainer.rate_per_class > 0
          ? selectedTrainer.rate_per_class
          : 10;

      const updatedRows = prev.classRows.map((row) => {
        const scheduledQty = counts.get(row.label) || 0;
        return {
          ...row,
          quantity: scheduledQty,
          scheduleCount: scheduledQty,
        };
      });

      // Append any newly scheduled class categories not yet in classRows
      for (const [cat, qty] of counts.entries()) {
        if (!existingLabels.has(cat)) {
          updatedRows.push({
            id: `cls_${cat.toLowerCase().replace(/\s+/g, "_")}_${Date.now()}`,
            label: cat,
            basePay: defaultRate,
            quantity: qty,
            scheduleCount: qty,
            isDefault: false,
          });
        }
      }

      return { ...prev, classRows: updatedRows };
    });
  }

  function handleSyncFromSchedule() {
    syncCountsIntoSheet(countsByCategory);
    setFeedback({
      type: "success",
      text: `Synced ${matchedRecords.length} scheduled class session(s) for ${formatMonthYearShort(
        selectedMonth,
        selectedYear
      )} from Coach Schedule.`,
    });
  }

  function handleClassRowChange(
    rowId: string,
    field: "label" | "basePay" | "quantity",
    rawValue: string
  ) {
    setSheet((prev) => ({
      ...prev,
      classRows: prev.classRows.map((r) => {
        if (r.id !== rowId) return r;
        if (field === "label") return { ...r, label: rawValue };
        return { ...r, [field]: parseNumericInput(rawValue) };
      }),
    }));
  }

  function handleAddClassRow() {
    const defaultRate =
      selectedTrainer && selectedTrainer.rate_per_class > 0
        ? selectedTrainer.rate_per_class
        : 10;
    setSheet((prev) => ({
      ...prev,
      classRows: [
        ...prev.classRows,
        {
          id: `cls_custom_${Date.now()}`,
          label: "Custom Class",
          basePay: defaultRate,
          quantity: 0,
          scheduleCount: 0,
          isDefault: false,
        },
      ],
    }));
  }

  function handleRemoveClassRow(rowId: string) {
    setSheet((prev) => ({
      ...prev,
      classRows: prev.classRows.filter((r) => r.id !== rowId),
    }));
  }

  function handleOtherRowChange(
    index: 0 | 1 | 2,
    field: "description" | "basePay" | "quantity",
    rawValue: string
  ) {
    setSheet((prev) => {
      const nextOthers = [...prev.otherRows] as [
        PayrollOtherRow,
        PayrollOtherRow,
        PayrollOtherRow
      ];
      const current = { ...nextOthers[index] };
      if (field === "description") {
        current.description = rawValue;
      } else {
        const val = parseNumericInput(rawValue);
        current[field] = val;
        // Auto-set qty to 1 when entering a Base Pay on an empty row for convenience
        if (field === "basePay" && val > 0 && current.quantity === 0) {
          current.quantity = 1;
        }
      }
      nextOthers[index] = current;
      return { ...prev, otherRows: nextOthers };
    });
  }

  function handleSaveSheet() {
    if (!sheet.coachId) return;
    setFeedback(null);
    startSaveTransition(async () => {
      const res = await saveTrainerPayrollAction(sheet);
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
      } else {
        // Update local cached profile immediately
        const monthKey = makeMonthKey(sheet.year, sheet.month);
        setLocalProfiles((prev) => {
          const cur = prev[sheet.coachId] || {};
          const classRates: Record<string, number> = { ...(cur.classRates || {}) };
          for (const r of sheet.classRows) {
            if (r.label.trim()) classRates[r.label.trim()] = r.basePay;
          }
          return {
            ...prev,
            [sheet.coachId]: {
              ...cur,
              nric: sheet.nric,
              bankName: sheet.bankName,
              accountNo: sheet.accountNo,
              adminBasePay: sheet.adminRow.basePay,
              adminQuantity: sheet.adminRow.quantity,
              defaultDeductionLabel: sheet.deductionRow.description,
              defaultDeductionAmount: Math.abs(sheet.deductionRow.basePay),
              classRates,
              sheets: {
                ...(cur.sheets || {}),
                [monthKey]: {
                  classRows: sheet.classRows,
                  adminRow: sheet.adminRow,
                  extraRow: sheet.extraRow,
                  otherRows: sheet.otherRows,
                  deductionRow: sheet.deductionRow,
                  remarks: sheet.remarks,
                  nric: sheet.nric,
                  bankName: sheet.bankName,
                  accountNo: sheet.accountNo,
                },
              },
            },
          };
        });
        setFeedback({
          type: "success",
          text: `Saved payslip & trainer bank details for ${sheet.trainerName} (${formatMonthYearShort(
            sheet.month,
            sheet.year
          )}).`,
        });
      }
    });
  }

  async function handleGeneratePdf(
    download: boolean,
    targetSheet: PayrollSheetData = sheet
  ) {
    setIsGeneratingPdf(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/payroll-pdf?download=${download ? "1" : "0"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(targetSheet),
      });

      if (!res.ok) {
        let msg = "Failed to generate PDF.";
        try {
          const errData = await res.json();
          if (errData?.error) msg = errData.error;
        } catch {}
        throw new Error(msg);
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);

      if (download) {
        const safeTrainer = (targetSheet.trainerName || "Trainer")
          .replace(/[^A-Za-z0-9_-]/g, "_")
          .replace(/_+/g, "_");
        const monthShort = formatMonthYearShort(
          targetSheet.month,
          targetSheet.year
        ).replace(/\s+/g, "_");
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `Payslip-${safeTrainer}-${monthShort}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      } else {
        window.open(blobUrl, "_blank", "noopener,noreferrer");
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "Failed to generate payroll PDF.",
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  }

  const totals = useMemo(() => calculatePayrollTotals(sheet), [sheet]);
  const monthShortLabel = formatMonthYearShort(selectedMonth, selectedYear);
  const monthFullLabel = `${MONTHS_FULL[selectedMonth - 1]} ${selectedYear}`;

  // Build All-Trainers Summary List for the "List" spreadsheet tab
  const monthlySummaryList = useMemo(() => {
    return trainersWithLocalProfile.map((t) => {
      const { countsByCategory: counts } = getScheduleCountsForTrainerMonth(
        expandedRecords,
        t.id,
        selectedYear,
        selectedMonth,
        attendanceMode
      );
      const tSheet =
        t.id === sheet.coachId &&
        sheet.year === selectedYear &&
        sheet.month === selectedMonth
          ? sheet
          : buildInitialSheetForTrainer(
              t,
              selectedYear,
              selectedMonth,
              counts,
              true
            );
      const tTotals = calculatePayrollTotals(tSheet);
      const hasSaved = Boolean(
        t.payroll_profile?.sheets?.[makeMonthKey(selectedYear, selectedMonth)]
      );
      return {
        trainer: t,
        sheet: tSheet,
        totals: tTotals,
        hasSaved,
      };
    });
  }, [
    trainersWithLocalProfile,
    expandedRecords,
    selectedYear,
    selectedMonth,
    attendanceMode,
    sheet,
  ]);

  const listGrandTotals = useMemo(() => {
    return monthlySummaryList.reduce(
      (acc, item) => ({
        classes: acc.classes + item.totals.totalClassQuantity,
        classPay: acc.classPay + item.totals.classTotal,
        adminPay: acc.adminPay + item.totals.adminTotal,
        extraOthers:
          acc.extraOthers + item.totals.extraTotal + item.totals.othersTotal,
        deductions: acc.deductions + item.totals.deductionTotal,
        grandTotal: acc.grandTotal + item.totals.grandTotal,
      }),
      {
        classes: 0,
        classPay: 0,
        adminPay: 0,
        extraOthers: 0,
        deductions: 0,
        grandTotal: 0,
      }
    );
  }, [monthlySummaryList]);

  const adminLineTotal = calcLineTotal(sheet.adminRow.basePay, sheet.adminRow.quantity);
  const extraLineTotal = calcLineTotal(sheet.extraRow.basePay, sheet.extraRow.quantity);
  const dedBase = Math.abs(sheet.deductionRow.basePay);
  const dedLineTotal = Math.abs(calcLineTotal(dedBase, sheet.deductionRow.quantity));

  const rowNumbers = Array.from(
    { length: 34 + Math.max(0, sheet.classRows.length - 4) },
    (_, i) => i + 1
  );

  return (
    <div>
      {/* ── Page Header ── */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Trainer Payroll Generator</h1>
          <p className={styles.pageSubtitle}>
            Spreadsheet-style monthly payslip synced automatically with Coach Schedule. Edit any cell and export as PDF.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.saveBtn}
            onClick={handleSaveSheet}
            disabled={isSaving || !selectedTrainerId}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
            {isSaving ? "Saving..." : "Save Sheet"}
          </button>

          <button
            type="button"
            className={styles.previewPdfBtn}
            onClick={() => handleGeneratePdf(false)}
            disabled={isGeneratingPdf || !selectedTrainerId}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Preview PDF
          </button>

          <button
            type="button"
            className={styles.downloadPdfBtn}
            onClick={() => handleGeneratePdf(true)}
            disabled={isGeneratingPdf || !selectedTrainerId}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {isGeneratingPdf ? "Generating PDF..." : "Download PDF"}
          </button>
        </div>
      </div>

      {/* ── Control Toolbar ── */}
      <div className={styles.toolbarCard}>
        <div className={styles.toolbarGroup}>
          <div className={styles.controlField}>
            <span className={styles.controlLabel}>Trainer / Coach</span>
            <select
              className={styles.selectInput}
              value={selectedTrainerId}
              onChange={(e) => handleSelectTrainer(e.target.value)}
            >
              {trainersWithLocalProfile.length === 0 && (
                <option value="">No coaches/staff found</option>
              )}
              {trainersWithLocalProfile.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.display_name} ({t.role === "coach" ? "Coach" : "Staff"})
                </option>
              ))}
            </select>
          </div>

          <div className={styles.controlField}>
            <span className={styles.controlLabel}>Payroll Month</span>
            <div className={styles.monthStepper}>
              <button
                type="button"
                className={styles.monthStepBtn}
                onClick={() => handleStepMonth(-1)}
                title="Previous Month"
              >
                ‹
              </button>
              <span className={styles.monthStepLabel}>{monthShortLabel}</span>
              <button
                type="button"
                className={styles.monthStepBtn}
                onClick={() => handleStepMonth(1)}
                title="Next Month"
              >
                ›
              </button>
            </div>
          </div>

          <div className={styles.controlField}>
            <span className={styles.controlLabel}>Coach Schedule Filter</span>
            <div className={styles.modeToggle}>
              <button
                type="button"
                className={`${styles.modeBtn} ${
                  attendanceMode === "present" ? styles.modeBtnActive : ""
                }`}
                onClick={() => handleAttendanceModeChange("present")}
              >
                Present Only
              </button>
              <button
                type="button"
                className={`${styles.modeBtn} ${
                  attendanceMode === "all" ? styles.modeBtnActive : ""
                }`}
                onClick={() => handleAttendanceModeChange("all")}
              >
                All Scheduled
              </button>
            </div>
          </div>
        </div>

        <div className={styles.toolbarGroup}>
          <button
            type="button"
            className={styles.syncBtn}
            onClick={handleSyncFromSchedule}
            title="Refresh class quantities from Coach Schedule for this month"
          >
            ↺ Sync Schedule ({matchedRecords.length} classes)
          </button>
        </div>
      </div>

      {/* ── Feedback Banner ── */}
      {feedback && (
        <div
          className={
            feedback.type === "success"
              ? styles.feedbackSuccess
              : styles.feedbackError
          }
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{
              border: "none",
              background: "transparent",
              color: "inherit",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
      )}

      {/* ── Spreadsheet Container ── */}
      <div className={styles.spreadsheetShell}>
        {/* Spreadsheet Top Bar */}
        <div className={styles.spreadsheetTopBar}>
          <div className={styles.sheetFileName}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="3" y1="9" x2="21" y2="9" />
              <line x1="3" y1="15" x2="21" y2="15" />
              <line x1="9" y1="3" x2="9" y2="21" />
              <line x1="15" y1="3" x2="15" y2="21" />
            </svg>
            <span>
              {selectedYear}-{String(selectedMonth).padStart(2, "0")}_KAA Payroll.xlsx
            </span>
            <span className={styles.sheetBadge}>
              {activeTab === "template" ? "PAYROLL Template" : `All Trainers (${monthlySummaryList.length})`}
            </span>
          </div>

          <div style={{ fontSize: "0.78rem", color: "#64748b", fontWeight: 600 }}>
            Click any cell to edit • Live Grand Total:{" "}
            <strong style={{ color: "#0f172a" }}>
              {totals.grandTotal < 0 ? "-RM " : "RM "}
              {formatAccountingAmount(totals.grandTotal, false)}
            </strong>
          </div>
        </div>

        {/* ── TAB 1: PAYROLL TEMPLATE SHEET ── */}
        {activeTab === "template" ? (
          <div className={styles.sheetScrollArea}>
            {/* Spreadsheet Column Headers A–F */}
            <div className={styles.colHeadersRow}>
              <div className={styles.cornerCell} />
              <div className={styles.colLettersGrid}>
                {["A", "B", "C", "D", "E", "F"].map((col) => (
                  <div key={col} className={styles.colLetterCell}>
                    {col}
                  </div>
                ))}
              </div>
            </div>

            {/* Spreadsheet Body: Row Numbers + Payslip Document */}
            <div className={styles.sheetGridBody}>
              <div className={styles.rowGutter}>
                {rowNumbers.map((num) => (
                  <div key={num} className={styles.rowNumCell}>
                    {num}
                  </div>
                ))}
              </div>

              <div className={styles.sheetPaper}>
                {/* Header: Logo + Company Legal Details */}
                <div className={styles.payslipHeader}>
                  <div className={styles.logoBox}>
                    <img
                      src="/logo.png"
                      alt="KingAqua Academy Logo"
                      className={styles.logoImg}
                    />
                  </div>
                  <div className={styles.companyBlock}>
                    <h2 className={styles.companyName}>
                      {COMPANY_PAYSLIP_INFO.name}
                    </h2>
                    <p className={styles.companySsm}>
                      {COMPANY_PAYSLIP_INFO.ssm}
                    </p>
                    {COMPANY_PAYSLIP_INFO.addressLines.map((line, i) => (
                      <p key={i} className={styles.companyAddress}>
                        {line}
                      </p>
                    ))}
                    <p className={styles.companyAddress}>
                      {COMPANY_PAYSLIP_INFO.tel}
                    </p>
                  </div>
                </div>

                {/* Month & Year (e.g. Sep 2026) */}
                <div className={styles.periodRow}>
                  <span className={styles.periodText}>{monthShortLabel}</span>
                </div>

                {/* Steel-Blue Banner */}
                <div className={styles.payslipBanner}>TRAINER&apos;S PAYSLIP</div>

                {/* Trainer Information Grid */}
                <div className={styles.trainerMetaGrid}>
                  <span className={styles.trainerMetaLabel}>TRAINER</span>
                  <select
                    className={styles.metaInput}
                    value={selectedTrainerId}
                    onChange={(e) => handleSelectTrainer(e.target.value)}
                    aria-label="Trainer Name"
                  >
                    {trainersWithLocalProfile.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.display_name}
                      </option>
                    ))}
                  </select>

                  <span className={styles.trainerMetaLabel}>NRIC</span>
                  <input
                    type="text"
                    className={styles.metaInput}
                    value={sheet.nric}
                    placeholder="e.g. 960423-01-6679"
                    onChange={(e) =>
                      setSheet((prev) => ({ ...prev, nric: e.target.value }))
                    }
                  />

                  <span className={styles.trainerMetaLabel}>BANK NAME</span>
                  <input
                    type="text"
                    className={styles.metaInput}
                    value={sheet.bankName}
                    placeholder="e.g. CIMB / Maybank"
                    onChange={(e) =>
                      setSheet((prev) => ({ ...prev, bankName: e.target.value }))
                    }
                  />

                  <span className={styles.trainerMetaLabel}>ACCOUNT NO</span>
                  <input
                    type="text"
                    className={styles.metaInput}
                    value={sheet.accountNo}
                    placeholder="e.g. 7640536028"
                    onChange={(e) =>
                      setSheet((prev) => ({ ...prev, accountNo: e.target.value }))
                    }
                  />
                </div>

                {/* Main Payslip Table */}
                <table className={styles.payslipTable}>
                  <thead>
                    <tr>
                      <th style={{ width: "42%" }}>Class</th>
                      <th style={{ width: "22%" }}>Base Pay</th>
                      <th style={{ width: "14%" }}>Quantity</th>
                      <th style={{ width: "22%" }}>Total Pay</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Class Rows (Synced from Coach Schedule) */}
                    {sheet.classRows.map((row) => {
                      const rowTotal = calcLineTotal(row.basePay, row.quantity);
                      return (
                        <tr key={row.id}>
                          <td className={styles.classNameCell}>
                            <div className={styles.classNameInner}>
                              {row.isDefault ? (
                                <span>{row.label}</span>
                              ) : (
                                <input
                                  type="text"
                                  className={styles.cellInputText}
                                  value={row.label}
                                  onChange={(e) =>
                                    handleClassRowChange(row.id, "label", e.target.value)
                                  }
                                  style={{ maxWidth: "170px" }}
                                />
                              )}
                              {typeof row.scheduleCount === "number" &&
                                row.scheduleCount > 0 && (
                                  <span
                                    className={styles.schedulePill}
                                    title={`Pulled from Coach Schedule (${monthFullLabel})`}
                                  >
                                    Sched: {row.scheduleCount}
                                  </span>
                                )}
                              {!row.isDefault && (
                                <button
                                  type="button"
                                  className={styles.removeRowBtn}
                                  onClick={() => handleRemoveClassRow(row.id)}
                                  title="Remove row"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className={styles.moneyCellWrap}>
                              <span className={styles.rmPrefix}>RM</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                className={styles.cellInputNum}
                                value={row.basePay === 0 ? "" : row.basePay}
                                placeholder="0.00"
                                onChange={(e) =>
                                  handleClassRowChange(row.id, "basePay", e.target.value)
                                }
                              />
                            </div>
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              className={styles.cellInputQty}
                              value={row.quantity === 0 ? "" : row.quantity}
                              placeholder=""
                              onChange={(e) =>
                                handleClassRowChange(row.id, "quantity", e.target.value)
                              }
                            />
                          </td>
                          <td>
                            <div className={styles.totalDisplayWrap}>
                              <span className={styles.rmPrefix}>RM</span>
                              <span>{formatAccountingAmount(rowTotal, true)}</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {/* Admin Row */}
                    <tr>
                      <td className={styles.classNameCell}>Admin</td>
                      <td>
                        <div className={styles.moneyCellWrap}>
                          <span className={styles.rmPrefix}>RM</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className={styles.cellInputNum}
                            value={sheet.adminRow.basePay === 0 ? "" : sheet.adminRow.basePay}
                            placeholder="0.00"
                            onChange={(e) => {
                              const val = parseNumericInput(e.target.value);
                              setSheet((prev) => ({
                                ...prev,
                                adminRow: {
                                  basePay: val,
                                  quantity:
                                    val > 0 && prev.adminRow.quantity === 0
                                      ? 1
                                      : prev.adminRow.quantity,
                                },
                              }));
                            }}
                          />
                        </div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          className={styles.cellInputQty}
                          value={sheet.adminRow.quantity === 0 ? "" : sheet.adminRow.quantity}
                          placeholder=""
                          onChange={(e) =>
                            setSheet((prev) => ({
                              ...prev,
                              adminRow: {
                                ...prev.adminRow,
                                quantity: parseNumericInput(e.target.value),
                              },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <div className={styles.totalDisplayWrap}>
                          <span className={styles.rmPrefix}>RM</span>
                          <span>{formatAccountingAmount(adminLineTotal, true)}</span>
                        </div>
                      </td>
                    </tr>

                    {/* Extra Row */}
                    <tr>
                      <td className={styles.classNameCell}>Extra</td>
                      <td>
                        <div className={styles.moneyCellWrap}>
                          <span className={styles.rmPrefix}>RM</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className={styles.cellInputNum}
                            value={sheet.extraRow.basePay === 0 ? "" : sheet.extraRow.basePay}
                            placeholder="0.00"
                            onChange={(e) => {
                              const val = parseNumericInput(e.target.value);
                              setSheet((prev) => ({
                                ...prev,
                                extraRow: {
                                  basePay: val,
                                  quantity:
                                    val > 0 && prev.extraRow.quantity === 0
                                      ? 1
                                      : prev.extraRow.quantity,
                                },
                              }));
                            }}
                          />
                        </div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          className={styles.cellInputQty}
                          value={sheet.extraRow.quantity === 0 ? "" : sheet.extraRow.quantity}
                          placeholder=""
                          onChange={(e) =>
                            setSheet((prev) => ({
                              ...prev,
                              extraRow: {
                                ...prev.extraRow,
                                quantity: parseNumericInput(e.target.value),
                              },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <div className={styles.totalDisplayWrap}>
                          <span className={styles.rmPrefix}>RM</span>
                          <span>{formatAccountingAmount(extraLineTotal, true)}</span>
                        </div>
                      </td>
                    </tr>

                    {/* Others 1, Others 2, Others 3 Rows */}
                    {sheet.otherRows.map((row, idx) => {
                      const rowTotal = calcLineTotal(row.basePay, row.quantity);
                      const typedIdx = idx as 0 | 1 | 2;
                      return (
                        <tr key={row.id} className={styles.otherRow}>
                          <td>
                            <div className={styles.otherLabelWrap}>
                              <span className={styles.otherPrefix}>Other:</span>
                              <input
                                type="text"
                                className={styles.cellInputText}
                                value={row.description}
                                placeholder={`Others ${idx + 1} description (optional)`}
                                onChange={(e) =>
                                  handleOtherRowChange(
                                    typedIdx,
                                    "description",
                                    e.target.value
                                  )
                                }
                              />
                            </div>
                          </td>
                          <td>
                            <div className={styles.moneyCellWrap}>
                              <span className={styles.rmPrefix}>RM</span>
                              <input
                                type="number"
                                step="0.01"
                                className={styles.cellInputNum}
                                value={row.basePay === 0 ? "" : row.basePay}
                                placeholder="0.00"
                                onChange={(e) =>
                                  handleOtherRowChange(
                                    typedIdx,
                                    "basePay",
                                    e.target.value
                                  )
                                }
                              />
                            </div>
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              className={styles.cellInputQty}
                              value={row.quantity === 0 ? "" : row.quantity}
                              placeholder=""
                              onChange={(e) =>
                                handleOtherRowChange(
                                  typedIdx,
                                  "quantity",
                                  e.target.value
                                )
                              }
                            />
                          </td>
                          <td>
                            <div className={styles.totalDisplayWrap}>
                              <span className={styles.rmPrefix}>RM</span>
                              <span>{formatAccountingAmount(rowTotal, true)}</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {/* Deduction Row (EPF/KWSP, EIS, SOCSO) */}
                    <tr className={styles.deductionRow}>
                      <td>
                        <div className={styles.otherLabelWrap}>
                          <span className={styles.otherPrefix}>Other:</span>
                          <input
                            type="text"
                            className={styles.cellInputText}
                            value={sheet.deductionRow.description}
                            placeholder="KWSP, EIS, SOCSO"
                            onChange={(e) =>
                              setSheet((prev) => ({
                                ...prev,
                                deductionRow: {
                                  ...prev.deductionRow,
                                  description: e.target.value,
                                },
                              }))
                            }
                            style={{ fontWeight: 600 }}
                          />
                        </div>
                      </td>
                      <td>
                        <div className={styles.moneyCellWrap}>
                          <span className={styles.rmPrefixNeg}>-RM</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className={styles.cellInputNum}
                            value={dedBase === 0 ? "" : dedBase}
                            placeholder="0.00"
                            style={{ color: "#b91c1c", fontWeight: 600 }}
                            onChange={(e) => {
                              const val = Math.abs(parseNumericInput(e.target.value));
                              setSheet((prev) => ({
                                ...prev,
                                deductionRow: {
                                  ...prev.deductionRow,
                                  basePay: val,
                                  quantity:
                                    val > 0 && prev.deductionRow.quantity === 0
                                      ? 1
                                      : prev.deductionRow.quantity,
                                },
                              }));
                            }}
                          />
                        </div>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <input
                          type="number"
                          step="1"
                          min="0"
                          className={styles.cellInputQty}
                          value={
                            sheet.deductionRow.quantity === 0
                              ? ""
                              : sheet.deductionRow.quantity
                          }
                          placeholder=""
                          onChange={(e) =>
                            setSheet((prev) => ({
                              ...prev,
                              deductionRow: {
                                ...prev.deductionRow,
                                quantity: parseNumericInput(e.target.value),
                              },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <div
                          className={`${styles.totalDisplayWrap} ${
                            dedLineTotal > 0 ? styles.totalDisplayNeg : ""
                          }`}
                        >
                          <span
                            className={
                              dedLineTotal > 0 ? styles.rmPrefixNeg : styles.rmPrefix
                            }
                          >
                            {dedLineTotal > 0 ? "-RM" : "RM"}
                          </span>
                          <span>{formatAccountingAmount(dedLineTotal, true)}</span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Add Extra Custom Class Row Button */}
                <div className={styles.addClassRowBar}>
                  <button
                    type="button"
                    className={styles.addClassRowBtn}
                    onClick={handleAddClassRow}
                  >
                    + Add Class Row
                  </button>
                </div>

                {/* GRAND TOTAL Row */}
                <div className={styles.grandTotalWrap}>
                  <div className={styles.grandTotalTable}>
                    <div className={styles.grandTotalLabelCell}>GRAND TOTAL</div>
                    <div className={styles.grandTotalValueCell}>
                      <span>{totals.grandTotal < 0 ? "-RM" : "RM"}</span>
                      <span>{formatAccountingAmount(totals.grandTotal, false)}</span>
                    </div>
                  </div>
                </div>

                {/* Remarks */}
                <div className={styles.remarksSection}>
                  <div className={styles.remarksLabel}>Remarks:</div>
                  <textarea
                    className={styles.remarksTextarea}
                    value={sheet.remarks}
                    placeholder="Add any payroll remarks or notes here..."
                    onChange={(e) =>
                      setSheet((prev) => ({ ...prev, remarks: e.target.value }))
                    }
                  />
                </div>

                {/* Footer */}
                <div className={styles.footerNote}>
                  This is computer generated, no signature is required.
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ── TAB 2: ALL TRAINERS MONTHLY LIST SHEET ── */
          <div className={styles.listSheetWrap}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
                flexWrap: "wrap",
                gap: "8px",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "#0f172a" }}>
                Monthly Payroll Summary — {monthFullLabel}
              </h3>
              <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
                Click &ldquo;Open Payslip&rdquo; to edit any trainer&apos;s sheet or export their PDF directly.
              </span>
            </div>

            <table className={styles.listTable}>
              <thead>
                <tr>
                  <th>Trainer</th>
                  <th>Bank / Account</th>
                  <th style={{ textAlign: "center" }}>Classes</th>
                  <th style={{ textAlign: "right" }}>Class Pay (RM)</th>
                  <th style={{ textAlign: "right" }}>Admin (RM)</th>
                  <th style={{ textAlign: "right" }}>Extra / Others (RM)</th>
                  <th style={{ textAlign: "right" }}>Deduction (RM)</th>
                  <th style={{ textAlign: "right" }}>Grand Total (RM)</th>
                  <th style={{ textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {monthlySummaryList.map((item) => (
                  <tr key={item.trainer.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: "#0f172a" }}>
                        {item.trainer.display_name}
                      </div>
                      <div style={{ fontSize: "0.72rem", color: "#64748b" }}>
                        {item.trainer.role === "coach" ? "Coach" : "Staff"}
                        {item.hasSaved ? " • Saved" : " • Auto from Schedule"}
                      </div>
                    </td>
                    <td style={{ fontSize: "0.78rem", color: "#475569" }}>
                      {item.sheet.bankName || item.sheet.accountNo ? (
                        <>
                          <div>{item.sheet.bankName || "-"}</div>
                          <div style={{ fontFamily: "monospace" }}>
                            {item.sheet.accountNo || "-"}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: "#94a3b8" }}>Not set</span>
                      )}
                    </td>
                    <td style={{ textAlign: "center", fontWeight: 700 }}>
                      {item.totals.totalClassQuantity}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {formatAccountingAmount(item.totals.classTotal, false)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {formatAccountingAmount(item.totals.adminTotal, false)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {formatAccountingAmount(
                        item.totals.extraTotal + item.totals.othersTotal,
                        false
                      )}
                    </td>
                    <td style={{ textAlign: "right", color: "#b91c1c" }}>
                      {item.totals.deductionTotal > 0
                        ? `-${formatAccountingAmount(item.totals.deductionTotal, false)}`
                        : "0.00"}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 800, color: "#0f172a" }}>
                      {item.totals.grandTotal < 0 ? "-" : ""}
                      {formatAccountingAmount(item.totals.grandTotal, false)}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div style={{ display: "inline-flex", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectTrainer(item.trainer.id);
                            setActiveTab("template");
                          }}
                          style={{
                            padding: "4px 9px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            background: "#ffffff",
                            color: "#0f172a",
                            fontSize: "0.76rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Open Payslip
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGeneratePdf(true, item.sheet)}
                          disabled={isGeneratingPdf}
                          style={{
                            padding: "4px 9px",
                            borderRadius: "6px",
                            border: "none",
                            background: "#1d4ed8",
                            color: "#ffffff",
                            fontSize: "0.76rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                <tr className={styles.listTotalRow}>
                  <td colSpan={2}>TOTAL ({monthlySummaryList.length} Trainers)</td>
                  <td style={{ textAlign: "center" }}>{listGrandTotals.classes}</td>
                  <td style={{ textAlign: "right" }}>
                    {formatAccountingAmount(listGrandTotals.classPay, false)}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {formatAccountingAmount(listGrandTotals.adminPay, false)}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {formatAccountingAmount(listGrandTotals.extraOthers, false)}
                  </td>
                  <td style={{ textAlign: "right", color: "#b91c1c" }}>
                    {listGrandTotals.deductions > 0
                      ? `-${formatAccountingAmount(listGrandTotals.deductions, false)}`
                      : "0.00"}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {formatAccountingAmount(listGrandTotals.grandTotal, false)}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom Spreadsheet Tabs (Matches Reference Image: List | PAYROLL Template) */}
        <div className={styles.sheetTabsBar}>
          <button
            type="button"
            className={`${styles.sheetTabBtn} ${
              activeTab === "list" ? styles.sheetTabBtnActive : ""
            }`}
            onClick={() => setActiveTab("list")}
          >
            List
          </button>
          <button
            type="button"
            className={`${styles.sheetTabBtn} ${
              activeTab === "template" ? styles.sheetTabBtnActive : ""
            }`}
            onClick={() => setActiveTab("template")}
          >
            PAYROLL Template
          </button>
        </div>
      </div>

      {/* ── Coach Schedule Source Breakdown (Audit Trail) ── */}
      <div className={styles.scheduleSourceCard}>
        <button
          type="button"
          className={styles.scheduleSourceHeader}
          onClick={() => setShowScheduleBreakdown((v) => !v)}
        >
          <span>
            Coach Schedule Source Breakdown — {sheet.trainerName || "Trainer"} ({monthFullLabel}:{" "}
            {matchedRecords.length} {attendanceMode === "present" ? "attended" : "scheduled"} session
            {matchedRecords.length !== 1 ? "s" : ""})
          </span>
          <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
            {showScheduleBreakdown ? "▲ Hide" : "▼ Inspect Sessions"}
          </span>
        </button>

        {showScheduleBreakdown && (
          <div className={styles.scheduleSourceBody}>
            {matchedRecords.length === 0 ? (
              <p style={{ margin: 0, fontSize: "0.84rem", color: "#64748b" }}>
                No {attendanceMode === "present" ? "attended (present)" : "scheduled"} coach sessions found in Coach Schedule for {sheet.trainerName} in {monthFullLabel}. You can still edit quantities manually in the sheet above.
              </p>
            ) : (
              <table className={styles.sourceTable}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Class (Venue)</th>
                    <th>Mapped Payslip Category</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {matchedRecords.map((rec) => {
                    const parsed = parseScheduleNotes(rec.notes, rec.created_at);
                    const category = classifyScheduleProgram(
                      rec.classes?.name,
                      rec.classes?.type
                    );
                    return (
                      <tr key={rec.id}>
                        <td style={{ fontWeight: 600 }}>{rec.date}</td>
                        <td>{formatTimeRange(parsed.startTime, parsed.endTime)}</td>
                        <td>
                          {rec.classes?.name || "Swimming Class"}
                          {rec.classes?.locations?.name
                            ? ` (${rec.classes.locations.name})`
                            : ""}
                        </td>
                        <td style={{ fontWeight: 700, color: "#0369a1" }}>{category}</td>
                        <td>
                          <span
                            className={
                              rec.status === "present"
                                ? styles.statusPillPresent
                                : styles.statusPillOther
                            }
                          >
                            {rec.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
