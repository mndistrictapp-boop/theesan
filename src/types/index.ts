export type Language = 'en' | 'ta';

export type UserRole = 'admin' | 'officer';

export type ApplicationStatus =
  | 'Applied'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'
  | 'Equipment Ordered'
  | 'Equipment Received'
  | 'Equipment Issued';

export type SignatureStatus = 'Pending' | 'Signed' | 'Uploaded';

export type NavSection =
  | 'dashboard'
  | 'registration'
  | 'records'
  | 'tracking'
  | 'pending'
  | 'equipment'
  | 'received'
  | 'issued'
  | 'returned'
  | 'divisions'
  | 'search'
  | 'reports'
  | 'excel'
  | 'backup'
  | 'users'
  | 'settings';

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Applied',
  'Under Review',
  'Approved',
  'Rejected',
  'Equipment Ordered',
  'Equipment Received',
  'Equipment Issued',
];

export const DISABILITY_CATEGORIES = [
  'Physical / Mobility Impairment',
  'Visual Impairment',
  'Hearing Impairment',
  'Speech & Communication Impairment',
  'Intellectual / Developmental',
  'Multiple Disabilities',
  'Age-Related Mobility Support',
  'Other',
] as const;

export const EQUIPMENT_CATEGORIES = [
  'Mobility Aid',
  'Hearing Aid',
  'Visual Aid',
  'Prosthetics & Orthotics',
  'Daily Living & Care',
  'Communication Aid',
  'Other',
] as const;

export const FIELD_LIMITS = {
  NAME_MAX: 200,
  SHORT_NAME_MAX: 150,
  CODE_MAX: 40,
  TP_MIN: 7,
  TP_MAX: 30,
  NIC_MAX: 30,
  ADDRESS_MAX: 300,
  CATEGORY_MAX: 120,
  REMARKS_MAX: 600,
  NOTE_MAX: 400,
  SIGNATURE_DATA_MAX: 45000,
  STORAGE_PATH_MAX: 300,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  designation: string;
  division: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GNDivision {
  id: string;
  nameEn: string;
  nameTa: string;
  code: string;
  gnOfficerName: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EquipmentType {
  id: string;
  nameEn: string;
  nameTa: string;
  category: string;
  totalReceived: number;
  totalIssued: number;
  availableStock: number;
  remarks: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Beneficiary {
  id: string;
  serialNumber: number;
  serialNo: string;
  applicantName: string;
  gnDivisionId: string;
  gnDivisionName: string;
  equipmentId: string;
  equipmentName: string;
  appliedDate: string;
  tpNo: string;
  nicNo: string;
  address: string;
  disabilityCategory: string;
  remarks: string;
  status: ApplicationStatus;
  approvalDate: string;
  orderDate: string;
  receivedDate: string;
  issuedDate: string;
  signatureStatus: SignatureStatus;
  signatureDataUrl: string;
  signatureStoragePath: string;
  createdBy: string;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ApplicationHistoryEntry {
  id: string;
  status: ApplicationStatus;
  eventDate: string;
  note: string;
  updatedBy: string;
  updatedByName: string;
  createdAt?: unknown;
}

export interface EquipmentTransaction {
  id: string;
  type: 'received' | 'issued';
  equipmentId: string;
  equipmentName: string;
  beneficiaryId: string;
  applicantName: string;
  gnDivisionName: string;
  transactionDate: string;
  quantity: number;
  signatureConfirmed: boolean;
  remarks: string;
  performedBy: string;
  performedByName: string;
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  performedBy: string;
  performedByEmail: string;
  createdAt?: unknown;
}

export interface SystemSettings {
  officeNameEn: string;
  officeNameTa: string;
  districtEn: string;
  districtTa: string;
  longPendingDaysThreshold: number;
  serialPrefix: string;
  nextSerialNumber: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}
