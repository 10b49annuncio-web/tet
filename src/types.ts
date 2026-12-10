export type Role = 'admin' | 'school';

export type TetPassedStatus = '' | 'Passed' | 'Not Passed' | 'Exempted';
export type AppliedStatus = '' | 'Applied' | 'Not Applied' | 'N/A';

export interface AuthUser {
  id: number;
  username: string;
  role: Role;
  displayName: string;
  schoolUdise: string | null;
}

export interface PublicSchool {
  udiseCode: string;
  name: string;
  block: string;
  level: string;
}

export interface SchoolStats {
  totalActive: number;
  totalAll: number;
  inactiveCount: number;
  passed: number;
  notPassed: number;
  exempted: number;
  pendingTet: number;
  applied: number;
  notApplied: number;
  notPassedApplied: number;
  notPassedNotApplied: number;
  notPassedPendingApplied: number;
  completedCount: number;
  missingMobile: number;
}

export interface School {
  udiseCode: string;
  name: string;
  block: string;
  educationDistrict: string;
  schoolType: string;
  level: string;
  submissionStatus: 'PENDING' | 'IN_PROGRESS' | 'SUBMITTED';
  isLocked: boolean;
  submittedAt: string | null;
  submittedBy: string | null;
  updatedAt: string | null;
  stats?: SchoolStats;
}

export interface Teacher {
  id: number;
  schoolUdise: string;
  cadre: string;
  sourceSheet: string;
  sourceRow: number;
  name: string;
  sex: string;
  designation: string;
  qualification: string;
  mainSubject: string;
  mobile: string;
  email: string;
  dob: string;
  dor: string;
  sheetRemarks: string;
  tetPassedStatus: TetPassedStatus;
  appliedStatus: AppliedStatus;
  tetPaper: string;
  tetRemarks: string;
  isActive: boolean;
  isCustom: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface BlockSummary {
  block: string;
  schoolsCount: number;
  submittedSchools: number;
  totalActive: number;
  completedCount: number;
  passed: number;
  notPassed: number;
  exempted: number;
  notPassedApplied: number;
  notPassedNotApplied: number;
  pendingTet: number;
}

export interface CadreSummary extends SchoolStats {
  cadre: string;
}

export interface AuditLog {
  id: number;
  actorUsername: string;
  actorRole: string;
  action: string;
  schoolUdise: string | null;
  details: string;
  createdAt: string;
}

export interface AdminOverviewResponse {
  summary: SchoolStats & {
    totalSchools: number;
    submittedSchools: number;
    inProgressSchools: number;
    pendingSchools: number;
    lockedSchools: number;
  };
  blocks: BlockSummary[];
  cadres: CadreSummary[];
  schools: (School & { stats: SchoolStats })[];
  recentLogs: AuditLog[];
}

export interface ReportTeacherRow {
  slNo: number;
  id: number;
  name: string;
  designation: string;
  cadre: string;
  mobile: string;
  tetPassedStatus: TetPassedStatus;
  appliedStatus: AppliedStatus;
  tetPaper: string;
  tetRemarks: string;
  isActive: boolean;
}

export interface ReportSchoolBlock {
  udiseCode: string;
  name: string;
  block: string;
  level: string;
  submissionStatus: string;
  submittedAt: string | null;
  teachers: ReportTeacherRow[];
}

export interface TetReportPayload {
  title: string;
  subtitle: string;
  generatedAt: string;
  isAllSchoolsReport?: boolean;
  schools: ReportSchoolBlock[];
}

