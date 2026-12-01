import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { createTrainerPayrollPdfElement } from "@/lib/pdf/TrainerPayrollPdf";
import {
  formatMonthYearShort,
  type PayrollSheetData,
} from "@/lib/payroll/types";

export async function POST(request: Request) {
  try {
    // Ensure requester is authenticated
    const authClient = await createClient();
    const {
      data: { user },
    } = await authClient.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const forceDownload = url.searchParams.get("download") === "1";

    const body = (await request.json()) as PayrollSheetData;
    if (!body || typeof body !== "object" || !Array.isArray(body.classRows)) {
      return NextResponse.json(
        { error: "Invalid payroll payload." },
        { status: 400 }
      );
    }

    const docElement = createTrainerPayrollPdfElement(body);
    const pdfBuffer = await renderToBuffer(docElement);

    const monthYearLabel = formatMonthYearShort(
      Number(body.month) || 1,
      Number(body.year) || new Date().getFullYear()
    );
    const safeTrainer = (body.trainerName || "Trainer")
      .replace(/[^A-Za-z0-9_-]/g, "_")
      .replace(/_+/g, "_");
    const safeMonth = monthYearLabel.replace(/\s+/g, "_");
    const filename = `Payslip-${safeTrainer}-${safeMonth}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${
          forceDownload ? "attachment" : "inline"
        }; filename="${filename}"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err: any) {
    console.error("[POST /api/admin/payroll-pdf] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to generate payroll PDF." },
      { status: 500 }
    );
  }
}
