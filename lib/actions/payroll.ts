"use server";

import { createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import {
  makeMonthKey,
  type PayrollSheetData,
  type SavedTrainerPayrollProfile,
} from "@/lib/payroll/types";

export async function saveTrainerPayrollAction(sheet: PayrollSheetData) {
  try {
    if (!sheet.coachId) {
      return { error: "Please select a trainer before saving." };
    }

    const supabase = await createAdminClient();

    const { data: userRow, error: userErr } = await supabase
      .from("users")
      .select("id, auth_id")
      .eq("id", sheet.coachId)
      .single();

    if (userErr || !userRow?.auth_id) {
      return {
        error:
          userErr?.message ||
          "Trainer account is missing an auth profile and cannot persist metadata.",
      };
    }

    const { data: authUserData, error: authErr } =
      await supabase.auth.admin.getUserById(userRow.auth_id);

    if (authErr || !authUserData?.user) {
      return { error: authErr?.message || "Failed to load trainer auth profile." };
    }

    const existingMeta = (authUserData.user.user_metadata || {}) as Record<string, any>;
    const existingProfile = (existingMeta.payroll_profile || {}) as SavedTrainerPayrollProfile;
    const monthKey = makeMonthKey(sheet.year, sheet.month);

    const classRates: Record<string, number> = {
      ...(existingProfile.classRates || {}),
    };
    for (const row of sheet.classRows) {
      if (row.label.trim()) {
        classRates[row.label.trim()] = Number(row.basePay) || 0;
      }
    }

    const updatedProfile: SavedTrainerPayrollProfile = {
      nric: sheet.nric.trim(),
      bankName: sheet.bankName.trim(),
      accountNo: sheet.accountNo.trim(),
      adminBasePay: Number(sheet.adminRow.basePay) || 0,
      adminQuantity: Number(sheet.adminRow.quantity) || 0,
      defaultDeductionLabel:
        sheet.deductionRow.description.trim() || "KWSP, EIS, SOCSO",
      defaultDeductionAmount: Math.abs(Number(sheet.deductionRow.basePay) || 0),
      classRates,
      sheets: {
        ...(existingProfile.sheets || {}),
        [monthKey]: {
          classRows: sheet.classRows,
          adminRow: sheet.adminRow,
          extraRow: sheet.extraRow,
          otherRows: sheet.otherRows,
          deductionRow: sheet.deductionRow,
          remarks: sheet.remarks,
          nric: sheet.nric.trim(),
          bankName: sheet.bankName.trim(),
          accountNo: sheet.accountNo.trim(),
        },
      },
    };

    const { error: updateErr } = await supabase.auth.admin.updateUserById(
      userRow.auth_id,
      {
        user_metadata: {
          ...existingMeta,
          payroll_profile: updatedProfile,
        },
      }
    );

    if (updateErr) {
      console.error("[saveTrainerPayrollAction]", updateErr.message);
      return { error: updateErr.message };
    }

    revalidatePath("/admin/payroll");
    return { success: true };
  } catch (err: any) {
    console.error("[saveTrainerPayrollAction]", err);
    return { error: err?.message || "Unexpected error saving payroll sheet." };
  }
}
