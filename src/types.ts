export interface MemberOption {
  id: string;
  name: string;
  active: boolean;
}

export interface ProjectOption {
  id: string;
  name: string;
  active: boolean;
}

export interface SubcategoryOption {
  id: string;
  name: string;
  active: boolean;
}

export interface CategoryOption {
  id: string;
  name: string;
  subcategories: SubcategoryOption[];
  active: boolean;
}

export interface MasterConfig {
  appTitle: string;
  slackChannelLabel: string;
  projectGuideText: string;
  members: MemberOption[];
  projects: ProjectOption[];
  categories: CategoryOption[];
}

export interface DraftEntry {
  id: string;
  projectId: string;
  projectName: string;
  categoryId: string;
  categoryName: string;
  subcategoryId: string;
  subcategoryName: string;
  startMinutes: number;
  endMinutes: number;
  breakMinutes: number;
  workMinutes: number;
  memo: string;
  artifactUrl: string;
  acknowledgedOverlapKeys?: string[];
}

export type RecordStatus = 'active' | 'cancelled';

export interface WorklogRecord {
  requestId: string;
  submittedAt: string;
  workDate: string; // YYYY-MM-DD
  memberId: string;
  memberName: string;
  projectName: string;
  categoryName: string;
  subcategoryName: string;
  startTime: string; // HH:MM (up to 28:00)
  endTime: string; // HH:MM (up to 28:00)
  breakMinutes: number;
  workMinutes: number;
  memo: string;
  artifactUrl: string;
  dailyNote: string;
  status?: RecordStatus;
  canCancel?: boolean;
  projectId?: string;
  categoryId?: string;
  subcategoryId?: string;
}

export interface SubmitPayload {
  memberId: string;
  memberName: string;
  workDate: string;
  dailyNote: string;
  entries: Array<{
    projectId: string;
    categoryId: string;
    subcategoryId: string;
    projectName: string;
    categoryName: string;
    subcategoryName: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    workMinutes: number;
    memo: string;
    artifactUrl: string;
  }>;
}

export interface ConnectionConfig {
  endpointUrl: string;
  accessKey: string;
}

export type ActiveTab = 'register' | 'history' | 'summary' | 'settings';
