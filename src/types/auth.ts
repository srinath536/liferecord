export type UserRole = "patient" | "doctor";

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
}

export interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

export type TimelineKind = "hospital_visit" | "vaccination" | "report" | "medication" | "allergy";

export interface TimelineEvent {
  id: string;
  kind: TimelineKind;
  title: string;
  date: string;
  provider?: string;
  notes?: string;
}

export interface PatientVitals {
  bloodPressure?: string;
  pulse?: string;
  bloodSugar?: string;
  weight?: string;
  height?: string;
  temperature?: string;
  oxygenSaturation?: string;
  recordedAt?: string;
}

export interface PatientProfile {
  healthId: string;
  profileComplete: boolean;
  dateOfBirth?: string;
  gender?: string;
  bloodGroup?: string;
  address?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  medicalConditions: string[];
  allergies: string[];
  currentMedications: string[];
  recentVitals?: PatientVitals;
  timeline: TimelineEvent[];
  reports: ReportDocument[];
}

export interface ReportDocument {
  id: string;
  fileName: string;
  contentType: string;
  type: string;
  size: number;
  uploadedAt: string;
  provider?: string;
  reportDate?: string;
  category?: string;
  ocrStatus?: "pending" | "processing" | "completed" | "failed";
  extractionStatus?: "pending" | "processing" | "completed" | "failed";
  processedAt?: string;
  modelVersion?: string;
}

export interface SignupFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: UserRole;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}
