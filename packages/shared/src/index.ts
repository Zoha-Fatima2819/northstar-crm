/**
 * Shared contract types used by both the API and the web client.
 * Keep this package dependency-free so it can run in any environment.
 */

export const API_PREFIX = "/api" as const;

export type HealthStatus = "ok" | "degraded";

export interface HealthResponse {
  status: HealthStatus;
  service: string;
  version: string;
  uptime: number;
  timestamp: string;
}

export interface HelloResponse {
  message: string;
  timestamp: string;
}

export interface ErrorResponse {
  error: string;
  path?: string;
  requestId?: string;
  details?: Record<string, string[]>;
}

/* ---------------------------------- Auth --------------------------------- */

export type UserRole = "admin" | "member";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface User extends SessionUser {
  isActive: boolean;
  createdAt: string;
}

export interface SetupInfo {
  needsSetup: boolean;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  inviteCode?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

/* -------------------------------- Companies ------------------------------ */

export interface Company {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  phone: string | null;
  notes: string | null;
  ownerId: string | null;
  ownerName: string | null;
  contactCount: number;
  openDealValueCents: number;
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------- Contacts ------------------------------- */

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  title: string | null;
  companyId: string | null;
  companyName: string | null;
  ownerId: string | null;
  ownerName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------------------------------- Deals -------------------------------- */

export const DEAL_STAGES = [
  "lead",
  "qualified",
  "proposal",
  "won",
  "lost",
] as const;

export type DealStage = (typeof DEAL_STAGES)[number];

export const DEAL_STAGE_LABELS: Record<DealStage, string> = {
  lead: "Lead",
  qualified: "Qualified",
  proposal: "Proposal",
  won: "Won",
  lost: "Lost",
};

export const OPEN_DEAL_STAGES: DealStage[] = ["lead", "qualified", "proposal"];

export interface Deal {
  id: string;
  title: string;
  companyId: string | null;
  companyName: string | null;
  contactId: string | null;
  contactName: string | null;
  valueCents: number;
  currency: string;
  stage: DealStage;
  expectedCloseDate: string | null;
  ownerId: string | null;
  ownerName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------- Activities ------------------------------ */

export const ACTIVITY_TYPES = ["call", "email", "meeting", "note", "task"] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  call: "Call",
  email: "Email",
  meeting: "Meeting",
  note: "Note",
  task: "Task",
};

export interface Activity {
  id: string;
  type: ActivityType;
  subject: string;
  body: string | null;
  companyId: string | null;
  companyName: string | null;
  contactId: string | null;
  contactName: string | null;
  dealId: string | null;
  dealTitle: string | null;
  dueAt: string | null;
  completedAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------- Dashboard ------------------------------ */

export interface PipelineStageTotal {
  stage: DealStage;
  count: number;
  valueCents: number;
}

export interface DashboardTotals {
  companies: number;
  contacts: number;
  openDeals: number;
  openPipelineValueCents: number;
  activitiesDue: number;
}

export interface DashboardData {
  totals: DashboardTotals;
  pipeline: PipelineStageTotal[];
  recentDeals: Deal[];
  upcomingActivities: Activity[];
}
