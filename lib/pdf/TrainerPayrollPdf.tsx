import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";
import fs from "fs";
import path from "path";
import {
  COMPANY_PAYSLIP_INFO,
  calculatePayrollTotals,
  calcLineTotal,
  formatAccountingAmount,
  formatMonthYearShort,
  type PayrollSheetData,
} from "@/lib/payroll/types";

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 36,
    paddingHorizontal: 44,
    backgroundColor: "#FFFFFF",
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#111827",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "flex-start",
    marginBottom: 8,
  },
  logoWrap: {
    width: 112,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  logo: {
    width: 92,
    height: 92,
    objectFit: "contain",
  },
  companyInfo: {
    flex: 1,
    paddingTop: 4,
  },
  companyName: {
    fontSize: 13.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  ssmText: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Oblique",
    color: "#374151",
    marginBottom: 3,
  },
  addressText: {
    fontSize: 9.5,
    color: "#1F2937",
    lineHeight: 1.38,
  },
  monthRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 8,
    marginTop: 2,
  },
  monthText: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  banner: {
    backgroundColor: "#7FA6D6",
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  bannerText: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#1E293B",
    letterSpacing: 0.6,
  },
  metaBlock: {
    marginBottom: 18,
    paddingLeft: 18,
  },
  metaRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  metaLabel: {
    width: 125,
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#1F2937",
  },
  metaValue: {
    flex: 1,
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  table: {
    width: "100%",
    marginBottom: 4,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#9BB6DA",
    borderTop: "1 solid #64748B",
    borderBottom: "1 solid #64748B",
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  thClass: {
    width: "44%",
    textAlign: "center",
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  thBasePay: {
    width: "21%",
    textAlign: "center",
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  thQty: {
    width: "13%",
    textAlign: "center",
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  thTotal: {
    width: "22%",
    textAlign: "center",
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  tr: {
    flexDirection: "row",
    borderBottom: "0.75 solid #CBD5E1",
    paddingVertical: 5,
    paddingHorizontal: 6,
    minHeight: 22,
    alignItems: "center",
  },
  trTall: {
    flexDirection: "row",
    borderBottom: "0.75 solid #CBD5E1",
    paddingVertical: 7,
    paddingHorizontal: 6,
    minHeight: 28,
    alignItems: "center",
  },
  tdClassCenter: {
    width: "44%",
    textAlign: "center",
    fontSize: 9.5,
    color: "#1F2937",
  },
  tdOtherWrap: {
    width: "44%",
    flexDirection: "row",
    alignItems: "center",
  },
  tdOtherPrefix: {
    width: 48,
    fontSize: 9.5,
    color: "#374151",
  },
  tdOtherDesc: {
    flex: 1,
    fontSize: 9.5,
    color: "#111827",
    textAlign: "center",
  },
  tdMoneyCell: {
    width: "21%",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    fontSize: 9.5,
    color: "#1F2937",
  },
  tdQtyCell: {
    width: "13%",
    textAlign: "center",
    fontSize: 9.5,
    color: "#1F2937",
  },
  tdTotalCell: {
    width: "22%",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    fontSize: 9.5,
    color: "#111827",
  },
  grandTotalRow: {
    flexDirection: "row",
    marginTop: 8,
    alignItems: "stretch",
  },
  grandTotalSpacer: {
    width: "56%",
  },
  grandTotalLabelBox: {
    width: "22%",
    backgroundColor: "#7FA6D6",
    paddingVertical: 6,
    paddingHorizontal: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  grandTotalLabelText: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  grandTotalValueBox: {
    width: "22%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTop: "1 solid #111827",
    borderBottom: "2.2 solid #111827",
  },
  grandTotalValueText: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  remarksSection: {
    marginTop: 22,
    minHeight: 72,
  },
  remarksTitle: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#1F2937",
    marginBottom: 4,
  },
  remarksBody: {
    fontSize: 9.2,
    color: "#374151",
    lineHeight: 1.45,
  },
  footerWrap: {
    marginTop: 32,
    alignItems: "center",
  },
  footerText: {
    fontSize: 9,
    color: "#4B5563",
  },
});

function MoneySplit({
  amount,
  negative = false,
  blankWhenZero = false,
  showDashWhenZero = true,
  bold = false,
}: {
  amount: number;
  negative?: boolean;
  blankWhenZero?: boolean;
  showDashWhenZero?: boolean;
  bold?: boolean;
}) {
  const isZero = Math.abs(amount) < 0.005;
  if (blankWhenZero && isZero) {
    return (
      <>
        <Text> </Text>
        <Text> </Text>
      </>
    );
  }
  const prefix = negative && !isZero ? "-RM" : "RM";
  const formatted = formatAccountingAmount(amount, showDashWhenZero);
  const textStyle = bold ? { fontFamily: "Helvetica-Bold" as const } : {};
  return (
    <>
      <Text style={textStyle}>{prefix}</Text>
      <Text style={textStyle}>{formatted}</Text>
    </>
  );
}

export function createTrainerPayrollPdfElement(sheet: PayrollSheetData) {
  let logoBase64: string | null = null;
  try {
    const logoPath = path.join(process.cwd(), "public", "logo.png");
    if (fs.existsSync(logoPath)) {
      const buf = fs.readFileSync(logoPath);
      logoBase64 = `data:image/png;base64,${buf.toString("base64")}`;
    }
  } catch {
    logoBase64 = null;
  }

  const totals = calculatePayrollTotals(sheet);
  const monthYearLabel = formatMonthYearShort(sheet.month, sheet.year);

  const adminTotal = calcLineTotal(sheet.adminRow.basePay, sheet.adminRow.quantity);
  const extraTotal = calcLineTotal(sheet.extraRow.basePay, sheet.extraRow.quantity);
  const deductionBase = Math.abs(Number(sheet.deductionRow.basePay) || 0);
  const deductionQty = Number(sheet.deductionRow.quantity) || 0;
  const deductionTotal = Math.abs(calcLineTotal(deductionBase, deductionQty));

  return (
    <Document
      title={`Trainer Payslip - ${sheet.trainerName} - ${monthYearLabel}`}
    >
      <Page size="A4" orientation="portrait" style={styles.page}>
        {/* Company Header */}
        <View style={styles.headerRow}>
          <View style={styles.logoWrap}>
            {logoBase64 && <Image src={logoBase64} style={styles.logo} />}
          </View>
          <View style={styles.companyInfo}>
            <Text style={styles.companyName}>{COMPANY_PAYSLIP_INFO.name}</Text>
            <Text style={styles.ssmText}>{COMPANY_PAYSLIP_INFO.ssm}</Text>
            {COMPANY_PAYSLIP_INFO.addressLines.map((line, i) => (
              <Text key={i} style={styles.addressText}>
                {line}
              </Text>
            ))}
            <Text style={styles.addressText}>{COMPANY_PAYSLIP_INFO.tel}</Text>
          </View>
        </View>

        {/* Period (e.g. Sep 2026) */}
        <View style={styles.monthRow}>
          <Text style={styles.monthText}>{monthYearLabel}</Text>
        </View>

        {/* Blue Banner: TRAINER'S PAYSLIP */}
        <View style={styles.banner}>
          <Text style={styles.bannerText}>TRAINER&apos;S PAYSLIP</Text>
        </View>

        {/* Trainer Meta Info */}
        <View style={styles.metaBlock}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>TRAINER</Text>
            <Text style={styles.metaValue}>{sheet.trainerName || "-"}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>NRIC</Text>
            <Text style={styles.metaValue}>{sheet.nric || "-"}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>BANK NAME</Text>
            <Text style={styles.metaValue}>{sheet.bankName || "-"}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>ACCOUNT NO</Text>
            <Text style={styles.metaValue}>{sheet.accountNo || "-"}</Text>
          </View>
        </View>

        {/* Main Payroll Sheet Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={styles.thClass}>Class</Text>
            <Text style={styles.thBasePay}>Base Pay</Text>
            <Text style={styles.thQty}>Quantity</Text>
            <Text style={styles.thTotal}>Total Pay</Text>
          </View>

          {/* Class Rows (From Coach Schedule) */}
          {sheet.classRows.map((row) => {
            const lineTotal = calcLineTotal(row.basePay, row.quantity);
            return (
              <View key={row.id} style={styles.tr}>
                <Text style={styles.tdClassCenter}>{row.label}</Text>
                <View style={styles.tdMoneyCell}>
                  <MoneySplit amount={row.basePay} blankWhenZero={true} showDashWhenZero={false} />
                </View>
                <Text style={styles.tdQtyCell}>
                  {row.quantity > 0 ? String(row.quantity) : ""}
                </Text>
                <View style={styles.tdTotalCell}>
                  <MoneySplit amount={lineTotal} showDashWhenZero={true} />
                </View>
              </View>
            );
          })}

          {/* Admin Row */}
          <View style={styles.tr}>
            <Text style={styles.tdClassCenter}>Admin</Text>
            <View style={styles.tdMoneyCell}>
              <MoneySplit
                amount={sheet.adminRow.basePay}
                blankWhenZero={true}
                showDashWhenZero={false}
              />
            </View>
            <Text style={styles.tdQtyCell}>
              {sheet.adminRow.quantity > 0 ? String(sheet.adminRow.quantity) : ""}
            </Text>
            <View style={styles.tdTotalCell}>
              <MoneySplit amount={adminTotal} showDashWhenZero={true} />
            </View>
          </View>

          {/* Extra Row */}
          <View style={styles.tr}>
            <Text style={styles.tdClassCenter}>Extra</Text>
            <View style={styles.tdMoneyCell}>
              <MoneySplit
                amount={sheet.extraRow.basePay}
                blankWhenZero={true}
                showDashWhenZero={false}
              />
            </View>
            <Text style={styles.tdQtyCell}>
              {sheet.extraRow.quantity > 0 ? String(sheet.extraRow.quantity) : ""}
            </Text>
            <View style={styles.tdTotalCell}>
              <MoneySplit amount={extraTotal} showDashWhenZero={true} />
            </View>
          </View>

          {/* Others 1, Others 2, Others 3 */}
          {sheet.otherRows.map((row) => {
            const lineTotal = calcLineTotal(row.basePay, row.quantity);
            return (
              <View key={row.id} style={styles.trTall}>
                <View style={styles.tdOtherWrap}>
                  <Text style={styles.tdOtherPrefix}>Other:</Text>
                  <Text style={styles.tdOtherDesc}>{row.description || ""}</Text>
                </View>
                <View style={styles.tdMoneyCell}>
                  <MoneySplit
                    amount={row.basePay}
                    blankWhenZero={true}
                    showDashWhenZero={false}
                  />
                </View>
                <Text style={styles.tdQtyCell}>
                  {row.quantity > 0 ? String(row.quantity) : ""}
                </Text>
                <View style={styles.tdTotalCell}>
                  <MoneySplit amount={lineTotal} showDashWhenZero={true} />
                </View>
              </View>
            );
          })}

          {/* Deduction Row (EPF/KWSP, EIS, SOCSO) */}
          <View style={styles.trTall}>
            <View style={styles.tdOtherWrap}>
              <Text style={styles.tdOtherPrefix}>Other:</Text>
              <Text style={styles.tdOtherDesc}>
                {sheet.deductionRow.description || "KWSP, EIS, SOCSO"}
              </Text>
            </View>
            <View style={styles.tdMoneyCell}>
              <MoneySplit
                amount={deductionBase}
                negative={true}
                blankWhenZero={true}
                showDashWhenZero={false}
              />
            </View>
            <Text style={styles.tdQtyCell}>
              {deductionBase > 0 && deductionQty > 0 ? String(deductionQty) : ""}
            </Text>
            <View style={styles.tdTotalCell}>
              <MoneySplit
                amount={deductionTotal}
                negative={true}
                showDashWhenZero={true}
              />
            </View>
          </View>
        </View>

        {/* GRAND TOTAL Row */}
        <View style={styles.grandTotalRow}>
          <View style={styles.grandTotalSpacer} />
          <View style={styles.grandTotalLabelBox}>
            <Text style={styles.grandTotalLabelText}>GRAND TOTAL</Text>
          </View>
          <View style={styles.grandTotalValueBox}>
            <Text style={styles.grandTotalValueText}>
              {totals.grandTotal < 0 ? "-RM" : "RM"}
            </Text>
            <Text style={styles.grandTotalValueText}>
              {formatAccountingAmount(totals.grandTotal, false)}
            </Text>
          </View>
        </View>

        {/* Remarks */}
        <View style={styles.remarksSection}>
          <Text style={styles.remarksTitle}>Remarks:</Text>
          {sheet.remarks?.trim() ? (
            <Text style={styles.remarksBody}>{sheet.remarks.trim()}</Text>
          ) : null}
        </View>

        {/* Computer-generated footer */}
        <View style={styles.footerWrap}>
          <Text style={styles.footerText}>
            This is computer generated, no signature is required.
          </Text>
        </View>
      </Page>
    </Document>
  );
}
