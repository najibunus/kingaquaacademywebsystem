/**
 * Formats a phone number for the WhatsApp API (wa.me).
 * Removes spaces, dashes, parentheses, and non-digit characters,
 * and ensures the Malaysian "60" country code is at the front.
 */
export function formatPhoneNumber(phone?: string | null): string {
  if (!phone) return "";

  // Strip everything except digits
  let digits = phone.replace(/\D/g, "");
  if (!digits) return "";

  // Handle "0060..." international prefix
  if (digits.startsWith("0060")) {
    digits = digits.slice(2);
  }

  // Handle Malaysian local format starting with "0" (e.g. 0123456789 -> 60123456789)
  if (digits.startsWith("0")) {
    digits = "60" + digits.slice(1);
  } else if (!digits.startsWith("60")) {
    // Handle numbers entered without leading 0 or 60 (e.g. 123456789 -> 60123456789)
    digits = "60" + digits;
  }

  return digits;
}

/**
 * Generates a deterministic Official Receipt ID from an invoice number or UUID.
 */
export function generateReceiptId(invoiceNumber?: string, invoiceId?: string): string {
  if (invoiceNumber) {
    const clean = invoiceNumber
      .replace(/^INV[-_]?/i, "")
      .replace(/[^A-Z0-9-]/gi, "")
      .toUpperCase();
    if (clean) {
      return `RCP-${clean}`;
    }
  }
  if (invoiceId) {
    return `RCP-KA-${invoiceId.slice(0, 8).toUpperCase()}`;
  }
  return `RCP-KA-${Date.now().toString().slice(-6)}`;
}

export interface ReceiptSummaryParams {
  phone?: string | null;
  receiptId: string;
  date: string;
  parentName: string;
  childName: string;
  packageDetails: string;
  className?: string;
  amountPaid: number;
  invoiceNumber?: string;
  pdfUrl?: string;
  isPaid?: boolean;
}

/**
 * Builds the plain text message content for a receipt or unpaid invoice reminder.
 */
export function buildReceiptMessageText(params: ReceiptSummaryParams): string {
  const pkgLine =
    params.className && params.className !== "Unassigned"
      ? `${params.packageDetails} (${params.className})`
      : params.packageDetails;

  const isPaid = params.isPaid !== false;

  if (!isPaid) {
    const unpaidLines = [
      `*KINGAQUA ACADEMY — PAYMENT REMINDER (UNPAID INVOICE)* ⚠️`,
      `----------------------------------------`,
      `*Payment Status:* *UNPAID ❌ (NOT YET PAID)*`,
      ...(params.invoiceNumber ? [`*Invoice No:* ${params.invoiceNumber}`] : []),
      `*Date Issued:* ${params.date}`,
      `*Parent Name:* ${params.parentName}`,
      `*Child Name:* ${params.childName}`,
      `*Package Details:* ${pkgLine}`,
      `*Total Amount Due:* *RM ${params.amountPaid.toFixed(2)}*`,
      `----------------------------------------`,
      ...(params.pdfUrl
        ? [
            `📄 *View / Download Unpaid Invoice (PDF):*`,
            `${params.pdfUrl}`,
            `----------------------------------------`,
          ]
        : []),
      `⚠️ *Reminder:* Our records show that this invoice is currently *UNPAID*. Please make payment via Maybank (*5515 8406 8475* - KENCANA AQUA ACADEMY) or DuitNow QR, and upload your receipt in the KingAqua Academy Parent Portal. Thank you!`,
    ];

    return unpaidLines.join("\n");
  }

  const lines = [
    `*KINGAQUA ACADEMY — OFFICIAL PAYMENT RECEIPT*`,
    `----------------------------------------`,
    `*Receipt ID:* ${params.receiptId}`,
    ...(params.invoiceNumber ? [`*Invoice No:* ${params.invoiceNumber}`] : []),
    `*Date:* ${params.date}`,
    `*Parent Name:* ${params.parentName}`,
    `*Child Name:* ${params.childName}`,
    `*Package Details:* ${pkgLine}`,
    `*Amount Paid:* RM ${params.amountPaid.toFixed(2)}`,
    `*Payment Status:* PAID ✅`,
    `----------------------------------------`,
    ...(params.pdfUrl
      ? [
          `📄 *Download Official PDF Receipt:*`,
          `${params.pdfUrl}`,
          `----------------------------------------`,
        ]
      : []),
    `Thank you for your payment! Your child's swimming class payment at KingAqua Academy has been confirmed.`,
  ];

  return lines.join("\n");
}

/**
 * Builds a pre-written WhatsApp message and returns the full https://wa.me/... URL.
 */
export function buildWhatsAppReceiptUrl(params: ReceiptSummaryParams): string {
  const formattedPhone = formatPhoneNumber(params.phone);
  const text = buildReceiptMessageText(params);
  const encodedText = encodeURIComponent(text);

  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}

/**
 * Builds a generic WhatsApp share URL (either direct to a phone number or open picker for any group/contact).
 */
export function buildWhatsAppTextUrl(text: string, phone?: string | null): string {
  const formattedPhone = formatPhoneNumber(phone);
  const encodedText = encodeURIComponent(text);

  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
}

export interface CoachAttendanceWhatsAppEntry {
  date: string; // YYYY-MM-DD
  timeRange: string;
  coachName: string;
  className: string;
  locationName?: string;
  status: string;
  remarks?: string;
}

function formatAttendanceStatusBadge(status: string): string {
  switch (status) {
    case "present":
      return "✅ *Present*";
    case "absent":
      return "❌ *Absent*";
    case "medical":
      return "🏥 *Medical (MC)*";
    case "leave":
      return "📝 *Leave*";
    default:
      return `• *${status}*`;
  }
}

function formatDateHeadingMY(dateStr: string): string {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("en-MY", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Generates a structured WhatsApp text report for coach attendance (daily, monthly, or per-coach).
 */
export function buildCoachAttendanceWhatsAppText(params: {
  periodLabel: string;
  coachName?: string;
  entries: CoachAttendanceWhatsAppEntry[];
  includeRemarks?: boolean;
}): string {
  const { periodLabel, coachName, entries, includeRemarks = true } = params;

  const presentCount = entries.filter((e) => e.status === "present").length;
  const absentCount = entries.filter((e) => e.status === "absent").length;
  const medicalCount = entries.filter((e) => e.status === "medical").length;
  const leaveCount = entries.filter((e) => e.status === "leave").length;

  const lines: string[] = [
    `*KINGAQUA ACADEMY — COACH ATTENDANCE REPORT* 🏊‍♂️`,
    `----------------------------------------`,
    `*Period:* ${periodLabel}`,
    ...(coachName ? [`*Coach:* ${coachName}`] : []),
    `*Total Sessions:* ${entries.length}`,
    `✅ Present: ${presentCount}  |  ❌ Absent: ${absentCount}`,
    ...(medicalCount > 0 || leaveCount > 0
      ? [`🏥 Medical (MC): ${medicalCount}  |  📝 Leave: ${leaveCount}`]
      : []),
    `----------------------------------------`,
  ];

  if (entries.length === 0) {
    lines.push(`_No scheduled coach sessions recorded for this period._`);
  } else {
    // Group entries by date cleanly
    const byDate = new Map<string, CoachAttendanceWhatsAppEntry[]>();
    for (const entry of entries) {
      const list = byDate.get(entry.date) || [];
      list.push(entry);
      byDate.set(entry.date, list);
    }

    for (const [dateStr, dayEntries] of byDate.entries()) {
      lines.push(`📅 *${formatDateHeadingMY(dateStr)}*`);
      dayEntries.forEach((item, idx) => {
        const locPart = item.locationName ? ` (${item.locationName})` : "";
        const coachPrefix = coachName ? "" : `*${item.coachName}* — `;
        lines.push(`${idx + 1}. ${coachPrefix}${item.className}${locPart}`);
        lines.push(
          `   ⏰ ${item.timeRange} | ${formatAttendanceStatusBadge(item.status)}`
        );
        if (includeRemarks && item.remarks?.trim()) {
          lines.push(`   💬 _${item.remarks.trim()}_`);
        }
      });
      lines.push(``);
    }
  }

  lines.push(`----------------------------------------`);
  lines.push(`_Generated via KingAqua Academy Admin System_`);

  return lines.join("\n");
}
