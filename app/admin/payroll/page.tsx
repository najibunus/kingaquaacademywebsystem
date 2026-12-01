import { createAdminClient } from "@/lib/supabase/server";
import type { SavedTrainerPayrollProfile } from "@/lib/payroll/types";
import AdminPayrollClient, {
  type PayrollScheduleRecord,
  type PayrollTrainerOption,
} from "./AdminPayrollClient";

export const dynamic = "force-dynamic";

export default async function AdminPayrollPage() {
  const supabase = await createAdminClient();

  // 1. Fetch coaches and staff who can receive trainer payslips
  const { data: usersData, error: usersError } = await supabase
    .from("users")
    .select("id, auth_id, display_name, phone, role, is_active")
    .in("role", ["coach", "staff"])
    .order("role", { ascending: true })
    .order("display_name", { ascending: true });

  // 2. Fetch auth user metadata for saved rate_per_class & payroll_profile
  const { data: authUsersData } = await supabase.auth.admin.listUsers({
    perPage: 1000,
  });

  const authMetaMap = new Map<
    string,
    { ratePerClass: number; payrollProfile: SavedTrainerPayrollProfile | null }
  >();

  if (authUsersData?.users) {
    for (const au of authUsersData.users) {
      const meta = (au.user_metadata || {}) as Record<string, any>;
      const rate = Number(meta.rate_per_class);
      authMetaMap.set(au.id, {
        ratePerClass: !isNaN(rate) && rate >= 0 ? rate : 0,
        payrollProfile: (meta.payroll_profile as SavedTrainerPayrollProfile) || null,
      });
    }
  }

  const trainers: PayrollTrainerOption[] = ((usersData as any[]) || [])
    .map((u) => {
      const meta = u.auth_id ? authMetaMap.get(u.auth_id) : undefined;
      return {
        id: u.id,
        display_name: u.display_name || "Unnamed Trainer",
        phone: u.phone || null,
        role: u.role || "coach",
        is_active: Boolean(u.is_active),
        rate_per_class: meta?.ratePerClass ?? 0,
        payroll_profile: meta?.payrollProfile ?? null,
      };
    })
    .sort((a, b) => {
      // Coaches first, then staff, alphabetically within each group
      if (a.role !== b.role) return a.role === "coach" ? -1 : 1;
      return (a.display_name || "").localeCompare(b.display_name || "");
    });

  // 3. Fetch coach schedule records from coach_attendance
  const { data: scheduleRecords, error: scheduleError } = await supabase
    .from("coach_attendance")
    .select(
      `
      id,
      coach_id,
      class_id,
      date,
      status,
      notes,
      created_at,
      classes:class_id(id, name, type, locations(name))
    `
    )
    .order("date", { ascending: true })
    .order("created_at", { ascending: true });

  const anyError = usersError || scheduleError;

  return (
    <div className="animate-fade-in-up">
      {anyError && (
        <div
          style={{
            backgroundColor: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fca5a5",
            borderRadius: "var(--radius-md)",
            padding: "14px 16px",
            marginBottom: "16px",
            fontSize: "0.9rem",
          }}
        >
          Failed to load payroll data: {anyError.message}
        </div>
      )}
      <AdminPayrollClient
        trainers={trainers}
        scheduleRecords={(scheduleRecords as unknown as PayrollScheduleRecord[]) || []}
      />
    </div>
  );
}
