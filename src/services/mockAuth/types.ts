import type {
  DemoDepartment,
  DemoRole,
  DepartmentFilterOption,
  SupportedLanguage,
  UiChatMessage,
} from '../../types/api';

/**
 * Contract for CampusGenie authentication and user preference persistence.
 *
 * IMPORTANT: The companion `mockAuthService.ts` implements this contract purely
 * with client-side mock data for development/demo UX testing. Replace it with
 * a verified production auth provider before handling real user accounts.
 */
export interface MockUserProfile {
  userId: string;
  fullName: string;
  email: string;
  department: DemoDepartment;
  role: DemoRole;
  createdAt: string;
  isMockDemoAccount: true;
}

export interface UserPreferences {
  theme: 'light' | 'dark';
  defaultLanguage: SupportedLanguage;
  defaultDepartmentFilter: DepartmentFilterOption;
  enterToSend: boolean;
}

export interface StoredConversation {
  conversationId: string;
  title: string;
  messages: UiChatMessage[];
  createdAt: string;
  updatedAt: string;
  summaryVersion?: number | null;
}

export interface MockAuthSession {
  user: MockUserProfile;
  authenticatedAt: string;
  isMockSession: true;
}

export interface SignUpInput {
  fullName: string;
  email: string;
  password: string;
  department: DemoDepartment;
  role: DemoRole;
}

export interface LoginInput {
  email: string;
  password: string;
}
