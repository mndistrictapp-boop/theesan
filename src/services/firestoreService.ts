import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  limit,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errorHandler';
import { clampStr, todayIso } from '../utils/dateAndValidation';
import {
  FIELD_LIMITS,
  type ApplicationHistoryEntry,
  type ApplicationStatus,
  type Beneficiary,
  type EquipmentTransaction,
  type EquipmentType,
  type GNDivision,
  type SignatureStatus,
  type SystemSettings,
  type UserProfile,
  type UserRole,
} from '../types';
import { MANTHAI_WEST_GN_DIVISIONS } from '../data/manthaiWestGnDivisions';
import { STANDARD_EQUIPMENT_CATALOG } from '../data/standardEquipmentCatalog';

function requireAuthUid(): { uid: string; email: string; displayName: string } {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email || 'Officer',
  };
}

export async function logAuditEvent(
  action: string,
  entityType: string,
  entityId: string,
  summary: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await addDoc(collection(db, 'auditLogs'), {
      action: clampStr(action, 80),
      entityType: clampStr(entityType, 60),
      entityId: clampStr(entityId, 128),
      summary: clampStr(summary, 400),
      performedBy: user.uid,
      performedByEmail: clampStr(user.email || '', 254),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking audit log fallback, but still surface console warning
    console.warn('Audit log write skipped:', err);
  }
}

// --- GN Divisions ---
export async function createGNDivision(input: {
  nameEn: string;
  nameTa: string;
  code: string;
  gnOfficerName: string;
}): Promise<string> {
  const { uid } = requireAuthUid();
  try {
    const docRef = await addDoc(collection(db, 'gnDivisions'), {
      nameEn: clampStr(input.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
      nameTa: clampStr(input.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
      code: clampStr(input.code, FIELD_LIMITS.CODE_MAX),
      gnOfficerName: clampStr(input.gnOfficerName, FIELD_LIMITS.SHORT_NAME_MAX),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent('CREATE_GN_DIVISION', 'gnDivisions', docRef.id, `Added GN Division: ${input.nameEn}`);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'gnDivisions');
  }
}

export async function updateGNDivision(
  divisionId: string,
  input: { nameEn: string; nameTa: string; code: string; gnOfficerName: string }
): Promise<void> {
  requireAuthUid();
  try {
    await updateDoc(doc(db, 'gnDivisions', divisionId), {
      nameEn: clampStr(input.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
      nameTa: clampStr(input.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
      code: clampStr(input.code, FIELD_LIMITS.CODE_MAX),
      gnOfficerName: clampStr(input.gnOfficerName, FIELD_LIMITS.SHORT_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent('UPDATE_GN_DIVISION', 'gnDivisions', divisionId, `Updated GN Division: ${input.nameEn}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gnDivisions/${divisionId}`);
  }
}

export async function deleteGNDivision(divisionId: string, divisionName: string): Promise<void> {
  requireAuthUid();
  try {
    await deleteDoc(doc(db, 'gnDivisions', divisionId));
    await logAuditEvent('DELETE_GN_DIVISION', 'gnDivisions', divisionId, `Deleted GN Division: ${divisionName}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gnDivisions/${divisionId}`);
  }
}

// --- Equipment Types ---
export async function createEquipmentType(input: {
  nameEn: string;
  nameTa: string;
  category: string;
  initialReceived?: number;
  remarks?: string;
}): Promise<string> {
  const { uid } = requireAuthUid();
  const qty = Math.max(0, Math.floor(input.initialReceived || 0));
  try {
    const docRef = await addDoc(collection(db, 'equipmentTypes'), {
      nameEn: clampStr(input.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
      nameTa: clampStr(input.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
      category: clampStr(input.category || 'Mobility Aid', 100),
      totalReceived: qty,
      totalIssued: 0,
      availableStock: qty,
      remarks: clampStr(input.remarks || '', 500),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent('CREATE_EQUIPMENT', 'equipmentTypes', docRef.id, `Added equipment type: ${input.nameEn}`);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'equipmentTypes');
  }
}

export async function updateEquipmentType(
  equipmentId: string,
  input: { nameEn: string; nameTa: string; category: string; remarks: string }
): Promise<void> {
  requireAuthUid();
  try {
    await updateDoc(doc(db, 'equipmentTypes', equipmentId), {
      nameEn: clampStr(input.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
      nameTa: clampStr(input.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
      category: clampStr(input.category, 100),
      remarks: clampStr(input.remarks, 500),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent('UPDATE_EQUIPMENT', 'equipmentTypes', equipmentId, `Updated equipment: ${input.nameEn}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `equipmentTypes/${equipmentId}`);
  }
}

export async function deleteEquipmentType(equipmentId: string, name: string): Promise<void> {
  requireAuthUid();
  try {
    await deleteDoc(doc(db, 'equipmentTypes', equipmentId));
    await logAuditEvent('DELETE_EQUIPMENT', 'equipmentTypes', equipmentId, `Deleted equipment: ${name}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `equipmentTypes/${equipmentId}`);
  }
}

// --- Signature Storage Helper ---
export async function uploadSignatureAsset(
  beneficiaryId: string,
  dataUrl: string
): Promise<{ signatureDataUrl: string; signatureStoragePath: string }> {
  if (!dataUrl) {
    return { signatureDataUrl: '', signatureStoragePath: '' };
  }
  const safeDataUrl = dataUrl.slice(0, FIELD_LIMITS.SIGNATURE_DATA_MAX);
  const path = `signatures/${beneficiaryId}/sig_${Date.now()}.png`;
  try {
    const storageRef = ref(storage, path);
    await uploadString(storageRef, safeDataUrl, 'data_url');
    await getDownloadURL(storageRef);
    return {
      signatureDataUrl: safeDataUrl,
      signatureStoragePath: clampStr(path, FIELD_LIMITS.STORAGE_PATH_MAX),
    };
  } catch {
    // If Firebase Storage bucket isn't initialized with open rules, retain compressed dataUrl safely within Firestore cap
    return {
      signatureDataUrl: safeDataUrl,
      signatureStoragePath: '',
    };
  }
}

// --- Beneficiaries ---
export interface BeneficiaryPayload {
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
  signatureStoragePath?: string;
}

export async function registerBeneficiary(
  payload: BeneficiaryPayload,
  settings: SystemSettings
): Promise<{ id: string; serialNo: string }> {
  const { uid, displayName } = requireAuthUid();
  const beneficiaryRef = doc(collection(db, 'beneficiaries'));
  const settingsRef = doc(db, 'settings', 'office');
  const historyRef = doc(collection(db, 'beneficiaries', beneficiaryRef.id, 'history'));

  let storagePath = payload.signatureStoragePath || '';
  if (payload.signatureDataUrl) {
    const uploaded = await uploadSignatureAsset(beneficiaryRef.id, payload.signatureDataUrl);
    storagePath = uploaded.signatureStoragePath;
  }

  let allocatedSerialNo = '';
  try {
    await runTransaction(db, async (tx) => {
      const settingsSnap = await tx.get(settingsRef);
      let nextNum = settings.nextSerialNumber || 1;
      const prefix = settings.serialPrefix || 'SS';
      if (settingsSnap.exists()) {
        const data = settingsSnap.data() as SystemSettings;
        nextNum = data.nextSerialNumber || 1;
        tx.update(settingsRef, {
          nextSerialNumber: nextNum + 1,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(settingsRef, {
          officeNameEn: settings.officeNameEn,
          officeNameTa: settings.officeNameTa,
          districtEn: settings.districtEn,
          districtTa: settings.districtTa,
          longPendingDaysThreshold: settings.longPendingDaysThreshold,
          serialPrefix: prefix,
          nextSerialNumber: nextNum + 1,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }

      const year = payload.appliedDate.slice(0, 4) || String(new Date().getFullYear());
      allocatedSerialNo = `${prefix}-${year}-${String(nextNum).padStart(4, '0')}`;

      tx.set(beneficiaryRef, {
        serialNumber: nextNum,
        serialNo: clampStr(allocatedSerialNo, 40),
        applicantName: clampStr(payload.applicantName, FIELD_LIMITS.NAME_MAX),
        gnDivisionId: payload.gnDivisionId,
        gnDivisionName: clampStr(payload.gnDivisionName, FIELD_LIMITS.SHORT_NAME_MAX),
        equipmentId: payload.equipmentId,
        equipmentName: clampStr(payload.equipmentName, FIELD_LIMITS.SHORT_NAME_MAX),
        appliedDate: payload.appliedDate,
        tpNo: clampStr(payload.tpNo, FIELD_LIMITS.TP_MAX),
        nicNo: clampStr(payload.nicNo, FIELD_LIMITS.NIC_MAX),
        address: clampStr(payload.address, FIELD_LIMITS.ADDRESS_MAX),
        disabilityCategory: clampStr(payload.disabilityCategory, FIELD_LIMITS.CATEGORY_MAX),
        remarks: clampStr(payload.remarks, FIELD_LIMITS.REMARKS_MAX),
        status: payload.status,
        approvalDate: payload.approvalDate || '',
        orderDate: payload.orderDate || '',
        receivedDate: payload.receivedDate || '',
        issuedDate: payload.issuedDate || '',
        signatureStatus: payload.signatureStatus,
        signatureDataUrl: clampStr(payload.signatureDataUrl, FIELD_LIMITS.SIGNATURE_DATA_MAX),
        signatureStoragePath: clampStr(storagePath, FIELD_LIMITS.STORAGE_PATH_MAX),
        createdBy: uid,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await setDoc(historyRef, {
      status: payload.status,
      eventDate: payload.appliedDate,
      note: clampStr(`Application registered (${allocatedSerialNo})`, FIELD_LIMITS.NOTE_MAX),
      updatedBy: uid,
      updatedByName: clampStr(displayName, 160),
      createdAt: serverTimestamp(),
    });

    await logAuditEvent(
      'CREATE_BENEFICIARY',
      'beneficiaries',
      beneficiaryRef.id,
      `Registered ${payload.applicantName} (${allocatedSerialNo}) for ${payload.equipmentName}`
    );

    return { id: beneficiaryRef.id, serialNo: allocatedSerialNo };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'beneficiaries');
  }
}

export async function updateBeneficiary(
  beneficiaryId: string,
  payload: BeneficiaryPayload,
  previousStatus: ApplicationStatus
): Promise<void> {
  const { uid, displayName } = requireAuthUid();
  let storagePath = payload.signatureStoragePath || '';
  if (payload.signatureDataUrl && !storagePath) {
    const uploaded = await uploadSignatureAsset(beneficiaryId, payload.signatureDataUrl);
    storagePath = uploaded.signatureStoragePath;
  }

  try {
    await updateDoc(doc(db, 'beneficiaries', beneficiaryId), {
      applicantName: clampStr(payload.applicantName, FIELD_LIMITS.NAME_MAX),
      gnDivisionId: payload.gnDivisionId,
      gnDivisionName: clampStr(payload.gnDivisionName, FIELD_LIMITS.SHORT_NAME_MAX),
      equipmentId: payload.equipmentId,
      equipmentName: clampStr(payload.equipmentName, FIELD_LIMITS.SHORT_NAME_MAX),
      appliedDate: payload.appliedDate,
      tpNo: clampStr(payload.tpNo, FIELD_LIMITS.TP_MAX),
      nicNo: clampStr(payload.nicNo, FIELD_LIMITS.NIC_MAX),
      address: clampStr(payload.address, FIELD_LIMITS.ADDRESS_MAX),
      disabilityCategory: clampStr(payload.disabilityCategory, FIELD_LIMITS.CATEGORY_MAX),
      remarks: clampStr(payload.remarks, FIELD_LIMITS.REMARKS_MAX),
      status: payload.status,
      approvalDate: payload.approvalDate || '',
      orderDate: payload.orderDate || '',
      receivedDate: payload.receivedDate || '',
      issuedDate: payload.issuedDate || '',
      signatureStatus: payload.signatureStatus,
      signatureDataUrl: clampStr(payload.signatureDataUrl, FIELD_LIMITS.SIGNATURE_DATA_MAX),
      signatureStoragePath: clampStr(storagePath, FIELD_LIMITS.STORAGE_PATH_MAX),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });

    if (previousStatus !== payload.status) {
      await addDoc(collection(db, 'beneficiaries', beneficiaryId, 'history'), {
        status: payload.status,
        eventDate: todayIso(),
        note: clampStr(`Status updated from ${previousStatus} to ${payload.status}`, FIELD_LIMITS.NOTE_MAX),
        updatedBy: uid,
        updatedByName: clampStr(displayName, 160),
        createdAt: serverTimestamp(),
      });
    }

    await logAuditEvent(
      'UPDATE_BENEFICIARY',
      'beneficiaries',
      beneficiaryId,
      `Updated beneficiary record: ${payload.applicantName}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `beneficiaries/${beneficiaryId}`);
  }
}

export async function updateApplicationStatus(
  beneficiary: Beneficiary,
  newStatus: ApplicationStatus,
  milestoneDates: {
    appliedDate: string;
    approvalDate: string;
    orderDate: string;
    receivedDate: string;
    issuedDate: string;
  },
  note: string
): Promise<void> {
  const { uid, displayName } = requireAuthUid();
  try {
    await updateDoc(doc(db, 'beneficiaries', beneficiary.id), {
      status: newStatus,
      appliedDate: milestoneDates.appliedDate,
      approvalDate: milestoneDates.approvalDate,
      orderDate: milestoneDates.orderDate,
      receivedDate: milestoneDates.receivedDate,
      issuedDate: milestoneDates.issuedDate,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });

    const eventDate =
      newStatus === 'Approved'
        ? milestoneDates.approvalDate || todayIso()
        : newStatus === 'Equipment Ordered'
        ? milestoneDates.orderDate || todayIso()
        : newStatus === 'Equipment Received'
        ? milestoneDates.receivedDate || todayIso()
        : newStatus === 'Equipment Issued'
        ? milestoneDates.issuedDate || todayIso()
        : todayIso();

    await addDoc(collection(db, 'beneficiaries', beneficiary.id, 'history'), {
      status: newStatus,
      eventDate,
      note: clampStr(note || `Status moved to ${newStatus}`, FIELD_LIMITS.NOTE_MAX),
      updatedBy: uid,
      updatedByName: clampStr(displayName, 160),
      createdAt: serverTimestamp(),
    });

    await logAuditEvent(
      'UPDATE_STATUS',
      'beneficiaries',
      beneficiary.id,
      `${beneficiary.serialNo} (${beneficiary.applicantName}) -> ${newStatus}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `beneficiaries/${beneficiary.id}`);
  }
}

export async function deleteBeneficiary(beneficiary: Beneficiary): Promise<void> {
  requireAuthUid();
  try {
    await deleteDoc(doc(db, 'beneficiaries', beneficiary.id));
    await logAuditEvent(
      'DELETE_BENEFICIARY',
      'beneficiaries',
      beneficiary.id,
      `Deleted beneficiary ${beneficiary.serialNo} (${beneficiary.applicantName})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `beneficiaries/${beneficiary.id}`);
  }
}

export async function fetchBeneficiaryHistory(beneficiaryId: string): Promise<ApplicationHistoryEntry[]> {
  try {
    const q = query(
      collection(db, 'beneficiaries', beneficiaryId, 'history'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ApplicationHistoryEntry, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `beneficiaries/${beneficiaryId}/history`);
  }
}

// --- Equipment Stock Transactions (Received / Issued) ---
export async function recordEquipmentReceived(input: {
  equipmentId: string;
  equipmentName: string;
  beneficiary?: Beneficiary | null;
  sourceName?: string;
  sourceDivision?: string;
  isReturn?: boolean;
  receivedDate: string;
  quantity: number;
  remarks: string;
}): Promise<void> {
  const { uid, displayName } = requireAuthUid();
  const qty = Math.floor(input.quantity);
  if (qty < 1) throw new Error('Quantity received must be at least 1.');

  const eqRef = doc(db, 'equipmentTypes', input.equipmentId);
  const txRef = doc(collection(db, 'equipmentTransactions'));
  const resolvedApplicantLabel = input.beneficiary
    ? clampStr(
        input.isReturn
          ? `${input.beneficiary.applicantName} (Returned / மீள ஒப்படைப்பு)`
          : input.beneficiary.applicantName,
        FIELD_LIMITS.NAME_MAX
      )
    : clampStr(
        input.isReturn && input.sourceName
          ? `${input.sourceName} (Returned / மீள ஒப்படைப்பு)`
          : input.sourceName || 'Divisional Stock Receipt',
        FIELD_LIMITS.NAME_MAX
      );
  const resolvedDivisionLabel = input.beneficiary
    ? clampStr(input.beneficiary.gnDivisionName, FIELD_LIMITS.SHORT_NAME_MAX)
    : input.isReturn
    ? clampStr(input.sourceDivision || 'Returned to Store', FIELD_LIMITS.SHORT_NAME_MAX)
    : input.sourceName
    ? 'Departmental Supply'
    : 'Central Store';
  const resolvedRemarks = input.isReturn
    ? clampStr(
        `Returned${input.beneficiary ? ` (${input.beneficiary.serialNo})` : ''}${
          input.remarks ? ` — ${input.remarks}` : ''
        }`,
        500
      )
    : clampStr(input.remarks, 500);

  try {
    await runTransaction(db, async (tx) => {
      const eqSnap = await tx.get(eqRef);
      if (!eqSnap.exists()) throw new Error('Selected equipment type does not exist.');
      const eqData = eqSnap.data() as EquipmentType;
      const newReceived = (eqData.totalReceived || 0) + qty;
      const newAvailable = newReceived - (eqData.totalIssued || 0);

      tx.update(eqRef, {
        totalReceived: newReceived,
        availableStock: newAvailable,
        updatedAt: serverTimestamp(),
      });

      if (input.beneficiary && !input.isReturn) {
        const bRef = doc(db, 'beneficiaries', input.beneficiary.id);
        tx.update(bRef, {
          status: 'Equipment Received',
          receivedDate: input.receivedDate,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(txRef, {
        type: 'received',
        equipmentId: input.equipmentId,
        equipmentName: clampStr(input.equipmentName, FIELD_LIMITS.SHORT_NAME_MAX),
        beneficiaryId: input.beneficiary ? input.beneficiary.id : '',
        applicantName: resolvedApplicantLabel,
        gnDivisionName: resolvedDivisionLabel,
        transactionDate: input.receivedDate,
        quantity: qty,
        signatureConfirmed: false,
        remarks: resolvedRemarks,
        performedBy: uid,
        performedByName: clampStr(displayName, 160),
        createdAt: serverTimestamp(),
      });
    });

    if (input.beneficiary) {
      await addDoc(collection(db, 'beneficiaries', input.beneficiary.id, 'history'), {
        status: 'Equipment Received',
        eventDate: input.receivedDate,
        note: clampStr(
          input.isReturn
            ? `Equipment returned to store (${qty} × ${input.equipmentName}). ${input.remarks}`.trim()
            : `Equipment received (${qty} × ${input.equipmentName}). ${input.remarks}`.trim(),
          FIELD_LIMITS.NOTE_MAX
        ),
        updatedBy: uid,
        updatedByName: clampStr(displayName, 160),
        createdAt: serverTimestamp(),
      });
    }

    await logAuditEvent(
      input.isReturn ? 'RETURN_EQUIPMENT' : 'RECEIVE_EQUIPMENT',
      'equipmentTransactions',
      txRef.id,
      `${input.isReturn ? 'Returned' : 'Received'} ${qty} × ${input.equipmentName}${
        input.beneficiary
          ? ` ${input.isReturn ? 'by' : 'for'} ${input.beneficiary.applicantName}`
          : input.sourceName
          ? ` from ${input.sourceName}`
          : ''
      }`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'equipmentTransactions');
  }
}

export async function recordEquipmentIssued(input: {
  equipmentId: string;
  equipmentName: string;
  beneficiary: Beneficiary;
  issuedDate: string;
  quantity: number;
  signatureConfirmed: boolean;
  signatureDataUrl?: string;
  remarks: string;
}): Promise<void> {
  const { uid, displayName } = requireAuthUid();
  const qty = Math.floor(input.quantity);
  if (qty < 1) throw new Error('Quantity issued must be at least 1.');
  if (!input.signatureConfirmed) {
    throw new Error('Beneficiary signature confirmation is required before issuing equipment.');
  }

  let signatureDataUrl = input.signatureDataUrl || input.beneficiary.signatureDataUrl || '';
  let signatureStoragePath = input.beneficiary.signatureStoragePath || '';
  if (input.signatureDataUrl) {
    const uploaded = await uploadSignatureAsset(input.beneficiary.id, input.signatureDataUrl);
    signatureDataUrl = uploaded.signatureDataUrl;
    signatureStoragePath = uploaded.signatureStoragePath;
  }

  const eqRef = doc(db, 'equipmentTypes', input.equipmentId);
  const bRef = doc(db, 'beneficiaries', input.beneficiary.id);
  const txRef = doc(collection(db, 'equipmentTransactions'));

  try {
    await runTransaction(db, async (tx) => {
      const eqSnap = await tx.get(eqRef);
      if (!eqSnap.exists()) throw new Error('Selected equipment type does not exist.');
      const eqData = eqSnap.data() as EquipmentType;
      const available = eqData.availableStock || 0;
      if (available < qty) {
        throw new Error(
          `Insufficient stock for ${eqData.nameEn}. Available: ${available}, Requested: ${qty}.`
        );
      }

      const newIssued = (eqData.totalIssued || 0) + qty;
      const newAvailable = (eqData.totalReceived || 0) - newIssued;
      if (newAvailable < 0) {
        throw new Error('Stock balance cannot become negative.');
      }

      tx.update(eqRef, {
        totalIssued: newIssued,
        availableStock: newAvailable,
        updatedAt: serverTimestamp(),
      });

      tx.update(bRef, {
        status: 'Equipment Issued',
        issuedDate: input.issuedDate,
        receivedDate: input.beneficiary.receivedDate || input.issuedDate,
        signatureStatus: signatureDataUrl ? 'Signed' : 'Signed',
        signatureDataUrl: clampStr(signatureDataUrl, FIELD_LIMITS.SIGNATURE_DATA_MAX),
        signatureStoragePath: clampStr(signatureStoragePath, FIELD_LIMITS.STORAGE_PATH_MAX),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        type: 'issued',
        equipmentId: input.equipmentId,
        equipmentName: clampStr(input.equipmentName, FIELD_LIMITS.SHORT_NAME_MAX),
        beneficiaryId: input.beneficiary.id,
        applicantName: clampStr(input.beneficiary.applicantName, FIELD_LIMITS.NAME_MAX),
        gnDivisionName: clampStr(input.beneficiary.gnDivisionName, FIELD_LIMITS.SHORT_NAME_MAX),
        transactionDate: input.issuedDate,
        quantity: qty,
        signatureConfirmed: true,
        remarks: clampStr(input.remarks, 500),
        performedBy: uid,
        performedByName: clampStr(displayName, 160),
        createdAt: serverTimestamp(),
      });
    });

    await addDoc(collection(db, 'beneficiaries', input.beneficiary.id, 'history'), {
      status: 'Equipment Issued',
      eventDate: input.issuedDate,
      note: clampStr(`Issued ${qty} × ${input.equipmentName}. Signature confirmed. ${input.remarks}`.trim(), FIELD_LIMITS.NOTE_MAX),
      updatedBy: uid,
      updatedByName: clampStr(displayName, 160),
      createdAt: serverTimestamp(),
    });

    await logAuditEvent(
      'ISSUE_EQUIPMENT',
      'equipmentTransactions',
      txRef.id,
      `Issued ${qty} × ${input.equipmentName} to ${input.beneficiary.applicantName} (${input.beneficiary.serialNo})`
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('Insufficient stock')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'equipmentTransactions');
  }
}

// --- Settings & Reference Initialization ---
export async function updateSystemSettings(settings: Omit<SystemSettings, 'updatedBy' | 'updatedAt'>): Promise<void> {
  const { uid } = requireAuthUid();
  try {
    await setDoc(doc(db, 'settings', 'office'), {
      officeNameEn: clampStr(settings.officeNameEn, 200),
      officeNameTa: clampStr(settings.officeNameTa, 200),
      districtEn: clampStr(settings.districtEn, 120),
      districtTa: clampStr(settings.districtTa, 120),
      longPendingDaysThreshold: Math.max(1, Math.min(3650, Math.floor(settings.longPendingDaysThreshold))),
      serialPrefix: clampStr(settings.serialPrefix || 'SS', 20),
      nextSerialNumber: Math.max(1, Math.floor(settings.nextSerialNumber)),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent('UPDATE_SETTINGS', 'settings', 'office', 'Updated Divisional Secretariat office settings');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/office');
  }
}

export async function updateUserRoleAndStatus(
  targetUser: UserProfile,
  role: UserRole,
  active: boolean,
  designation: string,
  division: string
): Promise<void> {
  const { uid } = requireAuthUid();
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      role,
      active,
      designation: clampStr(designation, 160),
      division: clampStr(division, 160),
      updatedAt: serverTimestamp(),
    });

    if (role === 'admin' && active) {
      await setDoc(doc(db, 'admins', targetUser.uid), {
        uid: targetUser.uid,
        email: targetUser.email,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    } else if (targetUser.uid !== uid) {
      await deleteDoc(doc(db, 'admins', targetUser.uid)).catch(() => {});
    }

    await logAuditEvent(
      'UPDATE_USER_ROLE',
      'users',
      targetUser.uid,
      `Set ${targetUser.email} role=${role}, active=${active}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

// Import all 36 Manthai West Divisional Secretariat GN Divisions (MN/01 to MN/36)
export async function importManthaiWestGNDivisions(): Promise<{
  added: number;
  updated: number;
}> {
  const { uid } = requireAuthUid();
  try {
    const existingSnap = await getDocs(query(collection(db, 'gnDivisions'), limit(500)));
    const byCode = new Map<string, string>();
    const byName = new Map<string, string>();
    existingSnap.docs.forEach((d) => {
      const data = d.data();
      if (data.code) byCode.set(String(data.code).trim().toUpperCase(), d.id);
      if (data.nameEn) byName.set(String(data.nameEn).trim().toLowerCase(), d.id);
    });

    const batch = writeBatch(db);
    let added = 0;
    let updated = 0;

    for (const div of MANTHAI_WEST_GN_DIVISIONS) {
      const existingId =
        byCode.get(div.code.toUpperCase()) || byName.get(div.nameEn.toLowerCase());
      const officerSummary = `${div.gsEn} (${div.phone})`;

      if (existingId) {
        batch.update(doc(db, 'gnDivisions', existingId), {
          nameEn: clampStr(div.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
          nameTa: clampStr(div.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
          code: clampStr(div.code, FIELD_LIMITS.CODE_MAX),
          gnOfficerName: clampStr(officerSummary, FIELD_LIMITS.SHORT_NAME_MAX),
          updatedAt: serverTimestamp(),
        });
        updated++;
      } else {
        const docId = div.code.replace(/[^a-zA-Z0-9_-]/g, '-');
        batch.set(doc(db, 'gnDivisions', docId), {
          nameEn: clampStr(div.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
          nameTa: clampStr(div.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
          code: clampStr(div.code, FIELD_LIMITS.CODE_MAX),
          gnOfficerName: clampStr(officerSummary, FIELD_LIMITS.SHORT_NAME_MAX),
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added++;
      }
    }

    await batch.commit();
    await logAuditEvent(
      'IMPORT_MANTHAI_WEST_GN',
      'gnDivisions',
      'manthai_west_36',
      `Imported Manthai West GN Divisions: ${added} added, ${updated} updated`
    );

    return { added, updated };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'gnDivisions');
  }
}

// Import all 18 Standard Assistive Equipment Types (bilingual Tamil & English)
export async function importStandardEquipmentCatalog(): Promise<{
  added: number;
  updated: number;
}> {
  const { uid } = requireAuthUid();
  try {
    const existingSnap = await getDocs(query(collection(db, 'equipmentTypes'), limit(500)));
    const byId = new Set<string>();
    const byNameEn = new Map<string, string>();
    existingSnap.docs.forEach((d) => {
      byId.add(d.id);
      const data = d.data();
      if (data.nameEn) {
        byNameEn.set(String(data.nameEn).trim().toLowerCase(), d.id);
      }
    });

    const batch = writeBatch(db);
    let added = 0;
    let updated = 0;

    for (const eq of STANDARD_EQUIPMENT_CATALOG) {
      const existingId =
        (byId.has(eq.docId) ? eq.docId : undefined) ||
        byNameEn.get(eq.nameEn.trim().toLowerCase());

      if (existingId) {
        batch.update(doc(db, 'equipmentTypes', existingId), {
          nameEn: clampStr(eq.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
          nameTa: clampStr(eq.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
          category: clampStr(eq.category, 100),
          updatedAt: serverTimestamp(),
        });
        updated++;
      } else {
        batch.set(doc(db, 'equipmentTypes', eq.docId), {
          nameEn: clampStr(eq.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
          nameTa: clampStr(eq.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
          category: clampStr(eq.category, 100),
          totalReceived: 0,
          totalIssued: 0,
          availableStock: 0,
          remarks: '',
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added++;
      }
    }

    await batch.commit();
    await logAuditEvent(
      'IMPORT_STANDARD_EQUIPMENT',
      'equipmentTypes',
      'standard_catalog_18',
      `Synced Standard Equipment Catalog: ${added} added, ${updated} updated`
    );

    return { added, updated };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'equipmentTypes');
  }
}

// Explicit user-triggered initialization of Manthai West GN divisions & standard equipment catalog
export async function seedStandardCatalogData(): Promise<{
  divisionsAdded: number;
  equipmentAdded: number;
}> {
  const divResult = await importManthaiWestGNDivisions();
  const eqResult = await importStandardEquipmentCatalog();

  if (divResult.added > 0 || eqResult.added > 0) {
    await logAuditEvent(
      'SEED_REFERENCE_DATA',
      'system',
      'catalog',
      `Initialized ${divResult.added} GN Divisions and ${eqResult.added} Equipment Types`
    );
  }
  return { divisionsAdded: divResult.added, equipmentAdded: eqResult.added };
}

// --- Backup & Restore ---
export interface BackupArchive {
  version: string;
  exportedAt: string;
  exportedBy: string;
  settings: SystemSettings | null;
  gnDivisions: GNDivision[];
  equipmentTypes: EquipmentType[];
  beneficiaries: Beneficiary[];
  equipmentTransactions: EquipmentTransaction[];
}

export async function restoreFromBackup(archive: BackupArchive): Promise<{
  divisions: number;
  equipment: number;
  beneficiaries: number;
  transactions: number;
}> {
  const { uid } = requireAuthUid();
  if (!archive || !Array.isArray(archive.gnDivisions) || !Array.isArray(archive.equipmentTypes)) {
    throw new Error('Invalid backup file format.');
  }

  // Step 1: Restore parent collections first (gnDivisions, equipmentTypes, settings) so exists() rules pass
  const parentBatch = writeBatch(db);
  for (const div of archive.gnDivisions) {
    const id = div.id && /^[a-zA-Z0-9_\-]+$/.test(div.id) ? div.id : doc(collection(db, 'gnDivisions')).id;
    parentBatch.set(doc(db, 'gnDivisions', id), {
      nameEn: clampStr(div.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
      nameTa: clampStr(div.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
      code: clampStr(div.code, FIELD_LIMITS.CODE_MAX),
      gnOfficerName: clampStr(div.gnOfficerName, FIELD_LIMITS.SHORT_NAME_MAX),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const eq of archive.equipmentTypes) {
    const id = eq.id && /^[a-zA-Z0-9_\-]+$/.test(eq.id) ? eq.id : doc(collection(db, 'equipmentTypes')).id;
    const totalReceived = Math.max(0, Math.floor(eq.totalReceived || 0));
    const totalIssued = Math.max(0, Math.min(totalReceived, Math.floor(eq.totalIssued || 0)));
    parentBatch.set(doc(db, 'equipmentTypes', id), {
      nameEn: clampStr(eq.nameEn, FIELD_LIMITS.SHORT_NAME_MAX),
      nameTa: clampStr(eq.nameTa, FIELD_LIMITS.SHORT_NAME_MAX),
      category: clampStr(eq.category || 'Mobility Aid', 100),
      totalReceived,
      totalIssued,
      availableStock: totalReceived - totalIssued,
      remarks: clampStr(eq.remarks, 500),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (archive.settings) {
    parentBatch.set(doc(db, 'settings', 'office'), {
      officeNameEn: clampStr(archive.settings.officeNameEn || 'Divisional Secretariat', 200),
      officeNameTa: clampStr(archive.settings.officeNameTa || '', 200),
      districtEn: clampStr(archive.settings.districtEn || '', 120),
      districtTa: clampStr(archive.settings.districtTa || '', 120),
      longPendingDaysThreshold: Math.max(1, Math.floor(archive.settings.longPendingDaysThreshold || 60)),
      serialPrefix: clampStr(archive.settings.serialPrefix || 'SS', 20),
      nextSerialNumber: Math.max(1, Math.floor(archive.settings.nextSerialNumber || 1)),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  }
  await parentBatch.commit();

  // Step 2: Restore child collections (beneficiaries & transactions) in chunks of 400
  const childDocs: Array<{ col: 'beneficiaries' | 'equipmentTransactions'; id: string; data: Record<string, unknown> }> = [];
  for (const b of archive.beneficiaries || []) {
    const id = b.id && /^[a-zA-Z0-9_\-]+$/.test(b.id) ? b.id : doc(collection(db, 'beneficiaries')).id;
    childDocs.push({
      col: 'beneficiaries',
      id,
      data: {
        serialNumber: Math.max(1, Math.floor(b.serialNumber || 1)),
        serialNo: clampStr(b.serialNo || 'SS-0001', 40),
        applicantName: clampStr(b.applicantName, FIELD_LIMITS.NAME_MAX),
        gnDivisionId: b.gnDivisionId,
        gnDivisionName: clampStr(b.gnDivisionName, FIELD_LIMITS.SHORT_NAME_MAX),
        equipmentId: b.equipmentId,
        equipmentName: clampStr(b.equipmentName, FIELD_LIMITS.SHORT_NAME_MAX),
        appliedDate: b.appliedDate || todayIso(),
        tpNo: clampStr(b.tpNo || '0000000', FIELD_LIMITS.TP_MAX),
        nicNo: clampStr(b.nicNo || '', FIELD_LIMITS.NIC_MAX),
        address: clampStr(b.address || '', FIELD_LIMITS.ADDRESS_MAX),
        disabilityCategory: clampStr(b.disabilityCategory || '', FIELD_LIMITS.CATEGORY_MAX),
        remarks: clampStr(b.remarks || '', FIELD_LIMITS.REMARKS_MAX),
        status: b.status || 'Applied',
        approvalDate: b.approvalDate || '',
        orderDate: b.orderDate || '',
        receivedDate: b.receivedDate || '',
        issuedDate: b.issuedDate || '',
        signatureStatus: b.signatureStatus || 'Pending',
        signatureDataUrl: clampStr(b.signatureDataUrl || '', FIELD_LIMITS.SIGNATURE_DATA_MAX),
        signatureStoragePath: clampStr(b.signatureStoragePath || '', FIELD_LIMITS.STORAGE_PATH_MAX),
        createdBy: uid,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const t of archive.equipmentTransactions || []) {
    const id = t.id && /^[a-zA-Z0-9_\-]+$/.test(t.id) ? t.id : doc(collection(db, 'equipmentTransactions')).id;
    childDocs.push({
      col: 'equipmentTransactions',
      id,
      data: {
        type: t.type === 'issued' ? 'issued' : 'received',
        equipmentId: t.equipmentId,
        equipmentName: clampStr(t.equipmentName, FIELD_LIMITS.SHORT_NAME_MAX),
        beneficiaryId: clampStr(t.beneficiaryId || '', 128),
        applicantName: clampStr(t.applicantName || '', FIELD_LIMITS.NAME_MAX),
        gnDivisionName: clampStr(t.gnDivisionName || '', FIELD_LIMITS.SHORT_NAME_MAX),
        transactionDate: t.transactionDate || todayIso(),
        quantity: Math.max(1, Math.floor(t.quantity || 1)),
        signatureConfirmed: Boolean(t.signatureConfirmed),
        remarks: clampStr(t.remarks || '', 500),
        performedBy: uid,
        performedByName: clampStr(t.performedByName || 'Restored', 160),
        createdAt: serverTimestamp(),
      },
    });
  }

  for (let i = 0; i < childDocs.length; i += 400) {
    const chunk = childDocs.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(doc(db, item.col, item.id), item.data);
    }
    await batch.commit();
  }

  await logAuditEvent(
    'RESTORE_BACKUP',
    'system',
    'restore',
    `Restored ${archive.gnDivisions.length} divisions, ${archive.equipmentTypes.length} equipment, ${(archive.beneficiaries || []).length} beneficiaries`
  );

  return {
    divisions: archive.gnDivisions.length,
    equipment: archive.equipmentTypes.length,
    beneficiaries: (archive.beneficiaries || []).length,
    transactions: (archive.equipmentTransactions || []).length,
  };
}
