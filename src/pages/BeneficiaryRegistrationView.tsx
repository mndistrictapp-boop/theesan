import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  RefreshCw,
  Trash2,
  Eraser,
  Eye,
  Plus,
  Check,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  createEquipmentType,
  createGNDivision,
  deleteBeneficiary,
  registerBeneficiary,
  updateBeneficiary,
} from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { todayIso, validateBeneficiaryForm } from '../utils/dateAndValidation';
import {
  APPLICATION_STATUSES,
  DISABILITY_CATEGORIES,
  EQUIPMENT_CATEGORIES,
  type ApplicationStatus,
  type Beneficiary,
  type SignatureStatus,
} from '../types';
import { STANDARD_EQUIPMENT_CATALOG } from '../data/standardEquipmentCatalog';
import type { Translations } from '../i18n/translations';
import { SignaturePadControl } from '../components/SignaturePadModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

const OTHERS_EQUIPMENT_VALUE = '__OTHERS__';
const PRESET_EQUIPMENT_PREFIX = 'preset:';

interface BeneficiaryRegistrationViewProps {
  t: Translations;
  editingBeneficiary: Beneficiary | null;
  onClearEditing: () => void;
  onViewDetails: (b: Beneficiary) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function BeneficiaryRegistrationView({
  t,
  editingBeneficiary,
  onClearEditing,
  onViewDetails,
  onNotify,
}: BeneficiaryRegistrationViewProps) {
  const { gnDivisions, equipmentTypes, beneficiaries, settings, isAdmin } = useFirebase();

  const [applicantName, setApplicantName] = useState('');
  const [gnDivisionId, setGnDivisionId] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [appliedDate, setAppliedDate] = useState(todayIso());
  const [tpNo, setTpNo] = useState('');
  const [receivedDate, setReceivedDate] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [approvalDate, setApprovalDate] = useState('');
  const [orderDate, setOrderDate] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('Applied');
  const [signatureStatus, setSignatureStatus] = useState<SignatureStatus>('Pending');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [nicNo, setNicNo] = useState('');
  const [address, setAddress] = useState('');
  const [disabilityCategory, setDisabilityCategory] = useState('');
  const [remarks, setRemarks] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Inline Add-New GN Division
  const [addingDivision, setAddingDivision] = useState(false);
  const [newDivNameEn, setNewDivNameEn] = useState('');
  const [newDivNameTa, setNewDivNameTa] = useState('');
  const [newDivCode, setNewDivCode] = useState('');

  // Inline Add-New / "Others" Equipment
  const [newEqNameEn, setNewEqNameEn] = useState('');
  const [newEqNameTa, setNewEqNameTa] = useState('');
  const [newEqCat, setNewEqCat] = useState<string>('Other');

  const isOthersSelected = equipmentId === OTHERS_EQUIPMENT_VALUE;

  const equipmentDropdownOptions = useMemo(() => {
    const byNameEn = new Map(
      equipmentTypes.map((eq) => [eq.nameEn.trim().toLowerCase(), eq])
    );
    const matchedIds = new Set<string>();

    const standardOptions = STANDARD_EQUIPMENT_CATALOG.map((item) => {
      const existing =
        equipmentTypes.find((eq) => eq.id === item.docId) ||
        byNameEn.get(item.nameEn.trim().toLowerCase());
      if (existing) {
        matchedIds.add(existing.id);
        return {
          value: existing.id,
          label: `${item.nameTa} / ${item.nameEn} (Stock: ${existing.availableStock})`,
        };
      }
      return {
        value: `${PRESET_EQUIPMENT_PREFIX}${item.docId}`,
        label: `${item.nameTa} / ${item.nameEn}`,
      };
    });

    const customOptions = equipmentTypes
      .filter((eq) => !matchedIds.has(eq.id))
      .map((eq) => ({
        value: eq.id,
        label: `${eq.nameTa ? `${eq.nameTa} / ` : ''}${eq.nameEn} (Stock: ${eq.availableStock})`,
      }));

    return [...standardOptions, ...customOptions];
  }, [equipmentTypes]);

  useEffect(() => {
    if (editingBeneficiary) {
      setApplicantName(editingBeneficiary.applicantName);
      setGnDivisionId(editingBeneficiary.gnDivisionId);
      setEquipmentId(editingBeneficiary.equipmentId);
      setNewEqNameEn('');
      setNewEqNameTa('');
      setNewEqCat('Other');
      setAppliedDate(editingBeneficiary.appliedDate);
      setTpNo(editingBeneficiary.tpNo);
      setReceivedDate(editingBeneficiary.receivedDate || '');
      setIssuedDate(editingBeneficiary.issuedDate || '');
      setApprovalDate(editingBeneficiary.approvalDate || '');
      setOrderDate(editingBeneficiary.orderDate || '');
      setStatus(editingBeneficiary.status);
      setSignatureStatus(editingBeneficiary.signatureStatus || 'Pending');
      setSignatureDataUrl(editingBeneficiary.signatureDataUrl || '');
      setNicNo(editingBeneficiary.nicNo || '');
      setAddress(editingBeneficiary.address || '');
      setDisabilityCategory(editingBeneficiary.disabilityCategory || '');
      setRemarks(editingBeneficiary.remarks || '');
    }
  }, [editingBeneficiary]);

  const previewSerialNo = editingBeneficiary
    ? editingBeneficiary.serialNo
    : `${settings.serialPrefix || 'SS'}-${(appliedDate || todayIso()).slice(0, 4)}-${String(
        settings.nextSerialNumber || 1
      ).padStart(4, '0')}`;

  const handleClear = () => {
    onClearEditing();
    setApplicantName('');
    setGnDivisionId('');
    setEquipmentId('');
    setNewEqNameEn('');
    setNewEqNameTa('');
    setNewEqCat('Other');
    setAppliedDate(todayIso());
    setTpNo('');
    setReceivedDate('');
    setIssuedDate('');
    setApprovalDate('');
    setOrderDate('');
    setStatus('Applied');
    setSignatureStatus('Pending');
    setSignatureDataUrl('');
    setNicNo('');
    setAddress('');
    setDisabilityCategory('');
    setRemarks('');
  };

  const handleAddDivisionInline = async () => {
    if (!newDivNameEn.trim()) {
      onNotify('error', 'GN Division name is required.');
      return;
    }
    try {
      const id = await createGNDivision({
        nameEn: newDivNameEn.trim(),
        nameTa: newDivNameTa.trim(),
        code: newDivCode.trim(),
        gnOfficerName: '',
      });
      setGnDivisionId(id);
      setAddingDivision(false);
      setNewDivNameEn('');
      setNewDivNameTa('');
      setNewDivCode('');
      onNotify('success', 'New GN Division added and selected.');
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    }
  };

  const handleAddEquipmentInline = async () => {
    const trimmed = newEqNameEn.trim();
    if (!trimmed) {
      onNotify('error', 'Please type the new equipment name.');
      return;
    }
    const existing = equipmentTypes.find(
      (eq) => eq.nameEn.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setEquipmentId(existing.id);
      setNewEqNameEn('');
      setNewEqNameTa('');
      onNotify('info', `Existing equipment "${existing.nameEn}" selected.`);
      return;
    }
    try {
      const id = await createEquipmentType({
        nameEn: trimmed,
        nameTa: newEqNameTa.trim(),
        category: newEqCat || 'Other',
      });
      setEquipmentId(id);
      setNewEqNameEn('');
      setNewEqNameTa('');
      setNewEqCat('Other');
      onNotify('success', 'New Equipment type added and selected.');
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    }
  };

  const getCandidateEquipmentIdForValidation = (): {
    candidateId: string;
    customError: string | null;
  } => {
    if (!equipmentId) {
      return { candidateId: '', customError: null };
    }
    if (equipmentId === OTHERS_EQUIPMENT_VALUE) {
      const trimmed = newEqNameEn.trim();
      if (!trimmed) {
        return {
          candidateId: '',
          customError: 'Please type the new equipment name under ஏனையவை / Others.',
        };
      }
      const existing = equipmentTypes.find(
        (eq) =>
          eq.nameEn.trim().toLowerCase() === trimmed.toLowerCase() ||
          (eq.nameTa && eq.nameTa.trim().toLowerCase() === trimmed.toLowerCase())
      );
      return {
        candidateId: existing ? existing.id : '__PENDING_CUSTOM_EQUIPMENT__',
        customError: null,
      };
    }
    if (equipmentId.startsWith(PRESET_EQUIPMENT_PREFIX)) {
      const presetId = equipmentId.slice(PRESET_EQUIPMENT_PREFIX.length);
      const preset = STANDARD_EQUIPMENT_CATALOG.find((item) => item.docId === presetId);
      if (!preset) {
        return { candidateId: '', customError: 'Selected equipment item is invalid.' };
      }
      const existing = equipmentTypes.find(
        (eq) =>
          eq.id === preset.docId ||
          eq.nameEn.trim().toLowerCase() === preset.nameEn.trim().toLowerCase()
      );
      return {
        candidateId: existing ? existing.id : '__PENDING_PRESET_EQUIPMENT__',
        customError: null,
      };
    }
    return { candidateId: equipmentId, customError: null };
  };

  const resolveEquipmentRecord = async (): Promise<{ id: string; name: string }> => {
    if (equipmentId === OTHERS_EQUIPMENT_VALUE) {
      const trimmed = newEqNameEn.trim();
      const existing = equipmentTypes.find(
        (eq) =>
          eq.nameEn.trim().toLowerCase() === trimmed.toLowerCase() ||
          (eq.nameTa && eq.nameTa.trim().toLowerCase() === trimmed.toLowerCase())
      );
      if (existing) {
        return { id: existing.id, name: existing.nameEn };
      }
      const newId = await createEquipmentType({
        nameEn: trimmed,
        nameTa: newEqNameTa.trim(),
        category: newEqCat || 'Other',
      });
      return { id: newId, name: trimmed };
    }

    if (equipmentId.startsWith(PRESET_EQUIPMENT_PREFIX)) {
      const presetId = equipmentId.slice(PRESET_EQUIPMENT_PREFIX.length);
      const preset = STANDARD_EQUIPMENT_CATALOG.find((item) => item.docId === presetId);
      if (!preset) {
        throw new Error('Selected equipment item could not be found.');
      }
      const existing = equipmentTypes.find(
        (eq) =>
          eq.id === preset.docId ||
          eq.nameEn.trim().toLowerCase() === preset.nameEn.trim().toLowerCase()
      );
      if (existing) {
        return { id: existing.id, name: existing.nameEn };
      }
      const newId = await createEquipmentType({
        nameEn: preset.nameEn,
        nameTa: preset.nameTa,
        category: preset.category,
      });
      return { id: newId, name: preset.nameEn };
    }

    const eqObj = equipmentTypes.find((e) => e.id === equipmentId);
    return {
      id: equipmentId,
      name: eqObj?.nameEn || editingBeneficiary?.equipmentName || '',
    };
  };

  const buildPayload = (resolvedEquipmentId: string, resolvedEquipmentName: string) => {
    const divObj = gnDivisions.find((d) => d.id === gnDivisionId);
    let derivedStatus = status;
    if (issuedDate && derivedStatus !== 'Equipment Issued' && derivedStatus !== 'Rejected') {
      derivedStatus = 'Equipment Issued';
    } else if (
      receivedDate &&
      !issuedDate &&
      ['Applied', 'Under Review', 'Approved', 'Equipment Ordered'].includes(derivedStatus)
    ) {
      derivedStatus = 'Equipment Received';
    }

    return {
      applicantName: applicantName.trim(),
      gnDivisionId,
      gnDivisionName: divObj?.nameEn || editingBeneficiary?.gnDivisionName || '',
      equipmentId: resolvedEquipmentId,
      equipmentName: resolvedEquipmentName,
      appliedDate,
      tpNo: tpNo.trim(),
      nicNo: nicNo.trim(),
      address: address.trim(),
      disabilityCategory,
      remarks: remarks.trim(),
      status: derivedStatus,
      approvalDate,
      orderDate,
      receivedDate,
      issuedDate,
      signatureStatus,
      signatureDataUrl,
      signatureStoragePath: editingBeneficiary?.signatureStoragePath || '',
    };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const { candidateId, customError } = getCandidateEquipmentIdForValidation();
    if (customError) {
      onNotify('error', customError);
      return;
    }

    const errorMsg = validateBeneficiaryForm(
      {
        applicantName,
        gnDivisionId,
        equipmentId: candidateId,
        appliedDate,
        tpNo,
        nicNo,
        receivedDate,
        issuedDate,
        approvalDate,
        orderDate,
        status,
      },
      beneficiaries
    );
    if (errorMsg) {
      onNotify('error', errorMsg);
      return;
    }

    setSubmitting(true);
    try {
      const resolvedEq = await resolveEquipmentRecord();
      const res = await registerBeneficiary(
        buildPayload(resolvedEq.id, resolvedEq.name),
        settings
      );
      onNotify('success', `Beneficiary registered successfully (${res.serialNo}).`);
      handleClear();
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async () => {
    if (!editingBeneficiary) return;
    const { candidateId, customError } = getCandidateEquipmentIdForValidation();
    if (customError) {
      onNotify('error', customError);
      return;
    }

    const errorMsg = validateBeneficiaryForm(
      {
        applicantName,
        gnDivisionId,
        equipmentId: candidateId,
        appliedDate,
        tpNo,
        nicNo,
        receivedDate,
        issuedDate,
        approvalDate,
        orderDate,
        status,
      },
      beneficiaries,
      editingBeneficiary.id
    );
    if (errorMsg) {
      onNotify('error', errorMsg);
      return;
    }

    setSubmitting(true);
    try {
      const resolvedEq = await resolveEquipmentRecord();
      await updateBeneficiary(
        editingBeneficiary.id,
        buildPayload(resolvedEq.id, resolvedEq.name),
        editingBeneficiary.status
      );
      onNotify('success', `Updated record ${editingBeneficiary.serialNo}.`);
      handleClear();
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!editingBeneficiary) return;
    setSubmitting(true);
    try {
      await deleteBeneficiary(editingBeneficiary);
      onNotify('success', `Deleted record ${editingBeneficiary.serialNo}.`);
      setConfirmDeleteOpen(false);
      handleClear();
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.registration}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Register applicants for assistive equipment with automatic serial numbering and duplicate checks.
          </p>
        </div>
        {editingBeneficiary && (
          <span className="text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
            Editing Record: <strong className="font-mono-tabular">{editingBeneficiary.serialNo}</strong>
          </span>
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {/* S.No */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.sNo} (Auto-Generated)
            </label>
            <input
              type="text"
              readOnly
              value={previewSerialNo}
              className="w-full px-3 py-2 text-sm font-mono-tabular font-semibold bg-slate-100 text-slate-800 border border-slate-200 rounded-lg"
            />
          </div>

          {/* Applicant Name */}
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.applicantName} <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              placeholder="Full name (English or Tamil Unicode)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* GN Division with Add New */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {t.fields.gnDivision} <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAddingDivision((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.common.addNew}
              </button>
            </div>
            <select
              required
              value={gnDivisionId}
              onChange={(e) => setGnDivisionId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">-- Select GN Division --</option>
              {gnDivisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code ? `${d.code} · ` : ''}
                  {d.nameEn}
                  {d.nameTa ? ` / ${d.nameTa}` : ''}
                </option>
              ))}
            </select>

            {addingDivision && (
              <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <input
                  type="text"
                  placeholder="Division Name (EN) *"
                  value={newDivNameEn}
                  onChange={(e) => setNewDivNameEn(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                />
                <input
                  type="text"
                  placeholder="Tamil Name (Optional)"
                  value={newDivNameTa}
                  onChange={(e) => setNewDivNameTa(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="GN Code"
                    value={newDivCode}
                    onChange={(e) => setNewDivCode(e.target.value)}
                    className="w-24 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={handleAddDivisionInline}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800"
                  >
                    <Check className="w-3 h-3" /> Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingDivision(false)}
                    className="p-1.5 text-slate-500 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Equipment Name with 18 Standard Items + Typeable Others Option */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {t.fields.equipmentName} <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setEquipmentId((prev) =>
                    prev === OTHERS_EQUIPMENT_VALUE ? '' : OTHERS_EQUIPMENT_VALUE
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.common.addNew}
              </button>
            </div>
            <select
              required
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">-- Select Equipment / உபகரணத்தை தெரிவு செய்க --</option>
              {equipmentDropdownOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              {editingBeneficiary &&
                equipmentId &&
                equipmentId !== OTHERS_EQUIPMENT_VALUE &&
                !equipmentDropdownOptions.some((o) => o.value === equipmentId) && (
                  <option value={equipmentId}>{editingBeneficiary.equipmentName}</option>
                )}
              <option value={OTHERS_EQUIPMENT_VALUE}>
                ஏனையவை / Others (புதிதாக தட்டச்சு செய்க / Type New)
              </option>
            </select>

            {isOthersSelected && (
              <div className="mt-2 p-3 bg-blue-50/70 border border-blue-200 rounded-lg space-y-2">
                <div className="text-xs font-semibold text-blue-900">
                  ஏனையவை / Others — புதிய உபகரணத்தை தட்டச்சு செய்க *
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={150}
                  placeholder="Type new equipment name (English or Tamil) *"
                  value={newEqNameEn}
                  onChange={(e) => setNewEqNameEn(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="text"
                  maxLength={150}
                  placeholder="தமிழ் பெயர் / Tamil Name (Optional)"
                  value={newEqNameTa}
                  onChange={(e) => setNewEqNameTa(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={newEqCat}
                    onChange={(e) => setNewEqCat(e.target.value)}
                    className="flex-1 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                  >
                    {EQUIPMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddEquipmentInline}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800 whitespace-nowrap"
                  >
                    <Check className="w-3 h-3" /> Add &amp; Select
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEquipmentId('');
                      setNewEqNameEn('');
                      setNewEqNameTa('');
                    }}
                    title={t.common.cancel}
                    className="p-1.5 text-slate-500 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* TP No */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.tpNo} <span className="text-red-600">*</span>
            </label>
            <input
              type="tel"
              required
              maxLength={30}
              value={tpNo}
              onChange={(e) => setTpNo(e.target.value)}
              placeholder="0771234567"
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Applied Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.appliedDate} <span className="text-red-600">*</span>
            </label>
            <input
              type="date"
              required
              value={appliedDate}
              onChange={(e) => setAppliedDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Received Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.receivedDate}
            </label>
            <input
              type="date"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Issued Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.issuedDate}
            </label>
            <input
              type="date"
              value={issuedDate}
              onChange={(e) => setIssuedDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* NIC Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.nicNo} (Optional)
            </label>
            <input
              type="text"
              maxLength={30}
              value={nicNo}
              onChange={(e) => setNicNo(e.target.value)}
              placeholder="e.g. 198512345678 or 851234567V"
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Disability Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.disabilityCategory} (Optional)
            </label>
            <select
              value={disabilityCategory}
              onChange={(e) => setDisabilityCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">-- Select Category --</option>
              {DISABILITY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Application Status */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.status}
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t.statuses[s]}
                </option>
              ))}
            </select>
          </div>

          {/* Address */}
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.address} (Optional)
            </label>
            <input
              type="text"
              maxLength={300}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Residential street / village address"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t.fields.remarks}
            </label>
            <input
              type="text"
              maxLength={600}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Additional assessment or officer notes"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Signature */}
          <div className="lg:col-span-3 pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              {t.fields.signature}
            </label>
            <SignaturePadControl
              signatureStatus={signatureStatus}
              signatureDataUrl={signatureDataUrl}
              onChange={(st, url) => {
                setSignatureStatus(st);
                setSignatureDataUrl(url);
              }}
              onError={(msg) => onNotify('error', msg)}
            />
          </div>
        </div>

        {/* Action Buttons: Save, Update, Delete, Clear, View Details */}
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200">
          {!editingBeneficiary && (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              {submitting ? 'Saving...' : t.common.save}
            </button>
          )}

          {editingBeneficiary && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleUpdate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              {submitting ? 'Updating...' : t.common.update}
            </button>
          )}

          {editingBeneficiary && (
            <button
              type="button"
              onClick={() => onViewDetails(editingBeneficiary)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Eye className="w-4 h-4" />
              {t.common.viewDetails}
            </button>
          )}

          {editingBeneficiary && isAdmin && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              {t.common.delete}
            </button>
          )}

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Eraser className="w-4 h-4" />
            {t.common.clear}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Beneficiary Record"
        message={`Are you sure you want to permanently delete ${editingBeneficiary?.serialNo} (${editingBeneficiary?.applicantName})? This action cannot be undone.`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={submitting}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
