import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { getInvoices as getSalesInvoices } from "@/lib/sales/store";
import { GET as renderReceiptPdf } from "@/app/api/receipts/[id]/pdf/route";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    if (!code) {
      return NextResponse.json({ error: "Missing receipt code." }, { status: 400 });
    }

    const url = new URL(request.url);
    const forceDownload = url.searchParams.get("download") === "1";
    const cleanCode = decodeURIComponent(code).replace(/\.pdf$/i, "").trim();
    const safeCode = cleanCode.replace(/[^A-Za-z0-9_-]/g, "_");

    if (!safeCode) {
      return NextResponse.json({ error: "Invalid receipt code." }, { status: 400 });
    }

    const supabase = await createAdminClient();

    // 1. Fast path: serve cached PDF directly from Supabase Storage under KingAqua's own domain
    const candidatePaths = safeCode.toUpperCase().startsWith("RCP-")
      ? [
          { path: `official_receipts/${safeCode}.pdf`, filename: `Receipt-${safeCode}.pdf` },
          { path: `sales_invoices/${safeCode}.pdf`, filename: `Sales-Receipt-${safeCode}.pdf` },
        ]
      : [
          { path: `unpaid_invoices/${safeCode}.pdf`, filename: `Invoice-${safeCode}.pdf` },
          { path: `sales_invoices/${safeCode}.pdf`, filename: `Sales-Invoice-${safeCode}.pdf` },
          { path: `official_receipts/${safeCode}.pdf`, filename: `Receipt-${safeCode}.pdf` },
        ];

    for (const candidate of candidatePaths) {
      const { data: fileBlob, error: dlErr } = await supabase.storage
        .from("receipts")
        .download(candidate.path);

      if (!dlErr && fileBlob) {
        const arrayBuf = await fileBlob.arrayBuffer();
        return new Response(new Uint8Array(arrayBuf), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `${
              forceDownload ? "attachment" : "inline"
            }; filename="${candidate.filename}"`,
            "Cache-Control": "public, max-age=300",
          },
        });
      }
    }

    // 2. Fallback: Resolve invoice in database or sales store and render PDF on demand
    let matchedInvoiceId: string | null = null;

    if (UUID_REGEX.test(cleanCode)) {
      matchedInvoiceId = cleanCode;
    } else {
      // Try matching by invoice_number (e.g. RCP-STD-785867-2 -> INV-STD-785867-2 or STD-785867-2)
      const strippedPrefix = safeCode.replace(/^RCP-/i, "");
      const candidateInvNumbers = Array.from(
        new Set([safeCode, strippedPrefix, `INV-${strippedPrefix}`])
      );

      const { data: invMatch } = await supabase
        .from("invoices")
        .select("id")
        .in("invoice_number", candidateInvNumbers)
        .limit(1)
        .maybeSingle();

      if (invMatch?.id) {
        matchedInvoiceId = invMatch.id;
      } else {
        // Check Sales Invoices store
        const salesInvoices = await getSalesInvoices();
        const salesMatch = salesInvoices.find((s) => {
          const sSafe = (s.number || s.id).replace(/[^A-Za-z0-9_-]/g, "_");
          return s.id === cleanCode || sSafe.toLowerCase() === safeCode.toLowerCase();
        });
        if (salesMatch) {
          matchedInvoiceId = salesMatch.id;
        }
      }
    }

    if (matchedInvoiceId) {
      return renderReceiptPdf(request, {
        params: Promise.resolve({ id: matchedInvoiceId }),
      });
    }

    return NextResponse.json(
      { error: "Receipt or invoice not found." },
      { status: 404 }
    );
  } catch (err: any) {
    console.error("[GET /receipt/[code]] Error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to load receipt PDF." },
      { status: 500 }
    );
  }
}
