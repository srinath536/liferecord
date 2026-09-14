import type { AuthUser } from "@/types/auth";

/** Pure access rules — used by API routes and security tests. */
export function canPatientAccessOwnReport(
  patientUserId: string,
  reportOwnerUserId: string,
): boolean {
  return patientUserId === reportOwnerUserId;
}

export function canDoctorAccessReport(hasApprovedConsent: boolean): boolean {
  return hasApprovedConsent;
}

export function resolveReportAccess(
  user: AuthUser,
  reportOwnerUserId: string,
  hasApprovedConsent: boolean,
): { allowed: true } | { allowed: false; message: string } {
  if (user.role === "patient") {
    if (canPatientAccessOwnReport(user.id, reportOwnerUserId)) {
      return { allowed: true };
    }
    return {
      allowed: false,
      message: "You do not have permission to access this report.",
    };
  }

  if (user.role === "doctor") {
    if (canDoctorAccessReport(hasApprovedConsent)) {
      return { allowed: true };
    }
    return {
      allowed: false,
      message: "You do not have consent to access this report.",
    };
  }

  return {
    allowed: false,
    message: "You do not have permission to access this report.",
  };
}

export function canPatientDeleteReport(
  patientUserId: string,
  reportOwnerUserId: string,
): boolean {
  return canPatientAccessOwnReport(patientUserId, reportOwnerUserId);
}

export function isViewableInline(contentType: string): boolean {
  return (
    contentType === "application/pdf" || contentType.startsWith("image/")
  );
}

export function reportTypeLabel(contentType: string): string {
  if (contentType === "application/pdf") return "PDF";
  if (contentType.startsWith("image/")) {
    const subtype = contentType.split("/")[1]?.toUpperCase();
    return subtype ? `Image (${subtype})` : "Image";
  }
  if (contentType.includes("wordprocessingml") || contentType === "application/msword") {
    return "Document";
  }
  return "File";
}

export function inferReportCategory(contentType: string, explicit?: string): string {
  if (explicit?.trim()) return explicit.trim();
  if (contentType === "application/pdf") return "Laboratory / Report";
  if (contentType.startsWith("image/")) return "Imaging";
  return "Medical record";
}
