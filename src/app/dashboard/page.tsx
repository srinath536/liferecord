import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { DoctorContent } from "@/components/dashboard/DashboardShell";
import PatientDashboard from "@/components/dashboard/PatientDashboard";
import { getPatientProfile } from "@/lib/patient";

export default async function DashboardPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role === "doctor") return <DoctorContent user={user} />;
  const profile = await getPatientProfile(user.id);
  return <PatientDashboard user={user} profile={profile} />;
}
