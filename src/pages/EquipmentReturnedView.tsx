import React, { useMemo, useState } from 'react';
import {
  RotateCcw,
  Search,
  CheckCircle2,
  UserCheck,
  Package,
  Plus,
  Check,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { createEquipmentType, recordEquipmentReceived } from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { todayIso } from '../utils/dateAndValidation';
import { STANDARD_EQUIPMENT_CATALOG } from '../data/standardEquipmentCatalog';
import { EQUIPMENT_CATEGORIES, type Beneficiary } from '../types';
import type { Translations } from '../i18n/translations';

const OTHERS_EQUIPMENT_VALUE = '__OTHERS__';
const PRESET_EQUIPMENT_PREFIX = 'preset:';

function normalizePhone(tp: string): string {
  return tp.replace(/\D/g, '');
}

function getPersonGroupKey(b: Beneficiary): string {
  const nic = b.nicNo.trim().toUpperCase();
  if (nic) return `nic:${nic}`;
  return `name_tp:${b.applicantName.trim().toLowerCase()}|${normalizePhone(b.tpNo)}`;
}

function isSamePerson(a: Beneficiary, b: Beneficiary): boolean {
  if (a.id === b.id) return true;
  const nicA = a.nicNo.trim().toUpperCase();
  const nicB = b.nicNo.trim().toUpperCase();
  if (nicA && nicB && nicA === nicB) return true;

  const sameName =
    a.applicantName.trim().toLowerCase() === b.applicantName.trim().toLowerCase();
  if (!sameName) return false;

  const tpA = normalizePhone(a.tpNo);
  const tpB = normalizePhone(b.tpNo);
  if (tpA && tpB && tpA === tpB) return true;

  return Boolean(a.gnDivisionId && b.gnDivisionId && a.gnDivisionId === b.gnDivisionId);
}

interface PersonGroup {
  key: string;
  primary: Beneficiary;
  items: Beneficiary[];
}

export function EquipmentReturnedView({
  t,
  onViewBeneficiary,
  onNotify,
}: {
  t: Translations;
  onViewBeneficiary?: (b: Beneficiary) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { beneficiaries, equipmentTypes, transactions } = useFirebase();

  const [mode, setMode] = useState<'registered' | 'manual'>('registered');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPersonPrimary, setSelectedPersonPrimary] = useState<Beneficiary | null>(null);
  const [selectedReturnRecordId, setSelectedReturnRecordId] = useState('');

  // Shared Return Form Fields
  const [returnDate, setReturnDate] = useState(todayIso());
  const [quantity, setQuantity] = useState(1);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Manual (unregistered) return fields
  const [manualName, setManualName] = useState('');
  const [manualDivision, setManualDivision] = useState('');
  const [manualEquipmentId, setManualEquipmentId] = useState('');
  const [newEqNameEn, setNewEqNameEn] = useState('');
  const [newEqNameTa, setNewEqNameTa] = useState('');
  const [newEqCat, setNewEqCat] = useState<string>('Other');

  const issuedBeneficiaries = useMemo(
    () => beneficiaries.filter((b) => b.status === 'Equipment Issued'),
    [beneficiaries]
  );

  // Map equipment display name (Tamil + English)
  const equipmentLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    equipmentTypes.forEach((eq) => {
      map.set(eq.id, eq.nameTa ? `${eq.nameTa} / ${eq.nameEn}` : eq.nameEn);
    });
    return map;
  }, [equipmentTypes]);

  // Prior returns per beneficiaryId
  const priorReturnsByBeneficiary = useMemo(() => {
    const map = new Map<string, { count: number; lastDate: string }>();
    transactions
      .filter(
        (tx) =>
          tx.type === 'received' &&
          tx.beneficiaryId &&
          (tx.remarks.startsWith('Returned') || tx.applicantName.includes('Returned'))
      )
      .forEach((tx) => {
        const curr = map.get(tx.beneficiaryId) || { count: 0, lastDate: '' };
        curr.count += tx.quantity;
        if (!curr.lastDate || tx.transactionDate > curr.lastDate) {
          curr.lastDate = tx.transactionDate;
        }
        map.set(tx.beneficiaryId, curr);
      });
    return map;
  }, [transactions]);

  // Group issued beneficiaries into unique people for search
  const groupedIssuedPeople = useMemo<PersonGroup[]>(() => {
    const groups: PersonGroup[] = [];
    const byKey = new Map<string, PersonGroup>();

    issuedBeneficiaries.forEach((b) => {
      const key = getPersonGroupKey(b);
      let group = byKey.get(key);
      if (!group) {
        // Also check fallback match against existing groups (e.g. missing NIC on one record)
        group = groups.find((g) => isSamePerson(g.primary, b));
      }
      if (group) {
        group.items.push(b);
      } else {
        const created: PersonGroup = { key, primary: b, items: [b] };
        groups.push(created);
        byKey.set(key, created);
      }
    });

    return groups;
  }, [issuedBeneficiaries]);

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groupedIssuedPeople.slice(0, 12);

    return groupedIssuedPeople.filter((group) =>
      group.items.some(
        (b) =>
          b.applicantName.toLowerCase().includes(q) ||
          b.serialNo.toLowerCase().includes(q) ||
          b.tpNo.toLowerCase().includes(q) ||
          b.nicNo.toLowerCase().includes(q) ||
          b.gnDivisionName.toLowerCase().includes(q) ||
          b.equipmentName.toLowerCase().includes(q) ||
          (equipmentLabelMap.get(b.equipmentId) || '').toLowerCase().includes(q)
      )
    );
  }, [groupedIssuedPeople, searchQuery, equipmentLabelMap]);

  // All equipment issued to the currently selected person
  const selectedPersonIssuedItems = useMemo(() => {
    if (!selectedPersonPrimary) return [];
    return issuedBeneficiaries.filter((b) => isSamePerson(selectedPersonPrimary, b));
  }, [selectedPersonPrimary, issuedBeneficiaries]);

  const selectedReturnRecord = useMemo(() => {
    if (!selectedReturnRecordId) return null;
    return selectedPersonIssuedItems.find((b) => b.id === selectedReturnRecordId) || null;
  }, [selectedPersonIssuedItems, selectedReturnRecordId]);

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

  const returnHistory = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          tx.type === 'received' &&
          (tx.remarks.startsWith('Returned') || tx.applicantName.includes('Returned'))
      ),
    [transactions]
  );

  const handleSelectPerson = (group: PersonGroup) => {
    setSelectedPersonPrimary(group.primary);
    setQuantity(1);
    setRemarks('');
    if (group.items.length === 1) {
      setSelectedReturnRecordId(group.items[0].id);
    } else {
      setSelectedReturnRecordId('');
    }
  };

  const handleAddManualEquipmentInline = async () => {
    const trimmed = newEqNameEn.trim();
    if (!trimmed) {
      onNotify('error', 'Please type the new equipment name.');
      return;
    }
    const existing = equipmentTypes.find(
      (eq) =>
        eq.nameEn.trim().toLowerCase() === trimmed.toLowerCase() ||
        (eq.nameTa && eq.nameTa.trim().toLowerCase() === trimmed.toLowerCase())
    );
    if (existing) {
      setManualEquipmentId(existing.id);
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
      setManualEquipmentId(id);
      setNewEqNameEn('');
      setNewEqNameTa('');
      setNewEqCat('Other');
      onNotify('success', 'New Equipment type added and selected.');
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    }
  };

  const resolveManualEquipment = async (): Promise<{ id: string; name: string }> => {
    if (manualEquipmentId === OTHERS_EQUIPMENT_VALUE) {
      const trimmed = newEqNameEn.trim();
      if (!trimmed) {
        throw new Error('Please type the new equipment name under ஏனையவை / Others.');
      }
      const existing = equipmentTypes.find(
        (eq) =>
          eq.nameEn.trim().toLowerCase() === trimmed.toLowerCase() ||
          (eq.nameTa && eq.nameTa.trim().toLowerCase() === trimmed.toLowerCase())
      );
      if (existing) return { id: existing.id, name: existing.nameEn };
      const newId = await createEquipmentType({
        nameEn: trimmed,
        nameTa: newEqNameTa.trim(),
        category: newEqCat || 'Other',
      });
      return { id: newId, name: trimmed };
    }

    if (manualEquipmentId.startsWith(PRESET_EQUIPMENT_PREFIX)) {
      const presetId = manualEquipmentId.slice(PRESET_EQUIPMENT_PREFIX.length);
      const preset = STANDARD_EQUIPMENT_CATALOG.find((item) => item.docId === presetId);
      if (!preset) throw new Error('Selected equipment item could not be found.');
      const existing = equipmentTypes.find(
        (eq) =>
          eq.id === preset.docId ||
          eq.nameEn.trim().toLowerCase() === preset.nameEn.trim().toLowerCase()
      );
      if (existing) return { id: existing.id, name: existing.nameEn };
      const newId = await createEquipmentType({
        nameEn: preset.nameEn,
        nameTa: preset.nameTa,
        category: preset.category,
      });
      return { id: newId, name: preset.nameEn };
    }

    const eq = equipmentTypes.find((item) => item.id === manualEquipmentId);
    if (!eq) throw new Error('Please select an equipment type.');
    return { id: eq.id, name: eq.nameEn };
  };

  const handleConfirmRegisteredReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPersonPrimary) {
      onNotify('error', 'Please search and select the recipient returning the equipment.');
      return;
    }
    if (!selectedReturnRecord) {
      onNotify('error', 'Please select which issued equipment item is being returned.');
      return;
    }

    setSubmitting(true);
    try {
      await recordEquipmentReceived({
        equipmentId: selectedReturnRecord.equipmentId,
        equipmentName: selectedReturnRecord.equipmentName,
        beneficiary: selectedReturnRecord,
        isReturn: true,
        receivedDate: returnDate,
        quantity,
        remarks,
      });
      onNotify(
        'success',
        `Recorded return of ${quantity} × ${selectedReturnRecord.equipmentName} from ${selectedReturnRecord.applicantName}. Stock updated automatically.`
      );
      setSelectedReturnRecordId('');
      setQuantity(1);
      setRemarks('');
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmManualReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) {
      onNotify('error', 'Returner name is required.');
      return;
    }
    if (!manualEquipmentId) {
      onNotify('error', 'Please select the returned equipment.');
      return;
    }

    setSubmitting(true);
    try {
      const resolvedEq = await resolveManualEquipment();
      await recordEquipmentReceived({
        equipmentId: resolvedEq.id,
        equipmentName: resolvedEq.name,
        sourceName: manualName.trim(),
        sourceDivision: manualDivision.trim() || 'Returned to Store',
        isReturn: true,
        receivedDate: returnDate,
        quantity,
        remarks,
      });
      onNotify(
        'success',
        `Recorded return of ${quantity} × ${resolvedEq.name} from ${manualName.trim()}.`
      );
      setManualName('');
      setManualDivision('');
      setManualEquipmentId('');
      setNewEqNameEn('');
      setNewEqNameTa('');
      setNewEqCat('Other');
      setQuantity(1);
      setRemarks('');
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
          <h1 className="text-xl font-semibold text-slate-900">
            {t.nav.returned} / மீள ஒப்படைப்பு பதிவு
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Search the database to identify a recipient, inspect all equipment issued to them, and record returned equipment back into store stock.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg text-xs shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('registered')}
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
              mode === 'registered'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Search Issued Recipient
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
              mode === 'manual'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Manual / Legacy Return
          </button>
        </div>
      </div>

      {mode === 'registered' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Step 1: Search & Identify Recipient from Database */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  1. Search Recipient in Database
                </h2>
                <span className="text-xs font-mono-tabular text-slate-500">
                  {groupedIssuedPeople.length} issued recipients
                </span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Name, NIC, TP No, S.No, or GN Division..."
                  className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {filteredPeople.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm text-slate-500">
                    No matching issued recipients found in database.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('manual');
                      setManualName(searchQuery.trim());
                    }}
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    Record as Manual / Legacy Return instead →
                  </button>
                </div>
              ) : (
                filteredPeople.map((group) => {
                  const p = group.primary;
                  const selected =
                    selectedPersonPrimary !== null && isSamePerson(selectedPersonPrimary, p);
                  return (
                    <button
                      key={group.key}
                      type="button"
                      onClick={() => handleSelectPerson(group)}
                      className={`w-full text-left p-4 transition-colors hover:bg-blue-50/50 ${
                        selected ? 'bg-blue-50 border-l-4 border-l-blue-700' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {p.applicantName}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            GN: {p.gnDivisionName}
                            {p.address ? ` · ${p.address}` : ''}
                          </div>
                        </div>
                        <span className="text-xs font-mono-tabular font-semibold text-blue-700 shrink-0">
                          {group.items.length} issued
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 font-mono-tabular">
                        <span>TP: {p.tpNo}</span>
                        {p.nicNo && <span>NIC: {p.nicNo}</span>}
                        <span>S.No: {group.items.map((i) => i.serialNo).join(', ')}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Step 2 & 3: Selected Recipient Profile + All Issued Equipment + Confirm Return */}
          <div className="lg:col-span-7 space-y-5">
            {!selectedPersonPrimary ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
                <UserCheck className="w-8 h-8 text-slate-400 mx-auto" />
                <h3 className="text-sm font-semibold text-slate-800">
                  Select a Recipient from Search Results
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Search by Name, NIC, TP Number, or Serial Number on the left to verify the person&apos;s identity and view all equipment issued to them.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleConfirmRegisteredReturn}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
              >
                {/* Verified Person Identity Summary */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-blue-700" />
                      <h2 className="text-sm font-semibold text-slate-900">
                        {selectedPersonPrimary.applicantName}
                      </h2>
                    </div>
                    <div className="flex items-center gap-3">
                      {onViewBeneficiary && (
                        <button
                          type="button"
                          onClick={() => onViewBeneficiary(selectedPersonPrimary)}
                          className="text-xs font-medium text-blue-700 hover:underline"
                        >
                          View Full Dossier
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPersonPrimary(null);
                          setSelectedReturnRecordId('');
                        }}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Change Person
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 pt-1">
                    <div>
                      <span className="text-slate-400">NIC:</span>{' '}
                      <span className="font-mono-tabular font-medium text-slate-800">
                        {selectedPersonPrimary.nicNo || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">TP No:</span>{' '}
                      <span className="font-mono-tabular font-medium text-slate-800">
                        {selectedPersonPrimary.tpNo}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">GN Division:</span>{' '}
                      <span className="font-medium text-slate-800">
                        {selectedPersonPrimary.gnDivisionName}
                      </span>
                    </div>
                    {selectedPersonPrimary.address && (
                      <div className="sm:col-span-3">
                        <span className="text-slate-400">Address:</span>{' '}
                        <span className="text-slate-800">{selectedPersonPrimary.address}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* All Equipment Issued to This Person */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-700">
                      2. All Equipment Issued to This Person ({selectedPersonIssuedItems.length}) — Select Item to Return *
                    </h3>
                  </div>

                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 overflow-hidden">
                    {selectedPersonIssuedItems.map((item) => {
                      const isChosen = selectedReturnRecordId === item.id;
                      const prior = priorReturnsByBeneficiary.get(item.id);
                      const eqDisplay =
                        equipmentLabelMap.get(item.equipmentId) || item.equipmentName;

                      return (
                        <label
                          key={item.id}
                          className={`flex items-start gap-3 p-3.5 cursor-pointer transition-colors ${
                            isChosen ? 'bg-blue-50/80' : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="selectedReturnItem"
                            value={item.id}
                            checked={isChosen}
                            onChange={() => {
                              setSelectedReturnRecordId(item.id);
                              setQuantity(1);
                            }}
                            className="mt-1 w-4 h-4 text-blue-700"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {eqDisplay}
                              </span>
                              <span className="text-xs font-mono-tabular font-semibold text-blue-700">
                                {item.serialNo}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                              <span>
                                Issued Date:{' '}
                                <strong className="font-mono-tabular text-slate-700">
                                  {item.issuedDate || '—'}
                                </strong>
                              </span>
                              <span>
                                Applied Date:{' '}
                                <span className="font-mono-tabular">{item.appliedDate}</span>
                              </span>
                              {prior && (
                                <span className="text-amber-700 font-medium">
                                  Previously returned: {prior.count} (on {prior.lastDate})
                                </span>
                              )}
                            </div>
                          </div>
                          {isChosen && (
                            <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Return Date, Quantity & Condition Remarks */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Return Date / மீள ஒப்படைத்த திகதி *
                    </label>
                    <input
                      type="date"
                      required
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Quantity Returned *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={100}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Return Condition / Remarks (மீள ஒப்படைப்பு காரணம் மற்றும் நிலை)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="e.g. Good working condition, returned by family / no longer needed / requires servicing"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !selectedReturnRecord}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50"
                >
                  <RotateCcw className="w-4 h-4" />
                  {submitting
                    ? 'Recording Return...'
                    : selectedReturnRecord
                    ? `Confirm Return of ${selectedReturnRecord.equipmentName} to Stock`
                    : 'Select an Issued Equipment Item Above'}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        /* Manual / Legacy Return Mode */
        <form
          onSubmit={handleConfirmManualReturn}
          className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Manual / Legacy Return Entry
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Use this only if the person returning equipment received it prior to digital registration and is not listed in the database search.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Returner Full Name / மீள ஒப்படைத்தவர் பெயர் *
              </label>
              <input
                type="text"
                required
                maxLength={180}
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Full name of returner"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                GN Division / Address / TP No (Optional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={manualDivision}
                onChange={(e) => setManualDivision(e.target.value)}
                placeholder="GN Division or contact details"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                {t.fields.equipmentName} *
              </label>
              <button
                type="button"
                onClick={() =>
                  setManualEquipmentId((prev) =>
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
              value={manualEquipmentId}
              onChange={(e) => setManualEquipmentId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">-- Select Equipment / உபகரணத்தை தெரிவு செய்க --</option>
              {equipmentDropdownOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              <option value={OTHERS_EQUIPMENT_VALUE}>
                ஏனையவை / Others (புதிதாக தட்டச்சு செய்க / Type New)
              </option>
            </select>

            {manualEquipmentId === OTHERS_EQUIPMENT_VALUE && (
              <div className="mt-2 p-3 bg-blue-50/70 border border-blue-200 rounded-lg space-y-2">
                <input
                  type="text"
                  required
                  maxLength={150}
                  placeholder="Type new equipment name (English or Tamil) *"
                  value={newEqNameEn}
                  onChange={(e) => setNewEqNameEn(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                />
                <input
                  type="text"
                  maxLength={150}
                  placeholder="தமிழ் பெயர் / Tamil Name (Optional)"
                  value={newEqNameTa}
                  onChange={(e) => setNewEqNameTa(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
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
                    onClick={handleAddManualEquipmentInline}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800 whitespace-nowrap"
                  >
                    <Check className="w-3 h-3" /> Add &amp; Select
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualEquipmentId('');
                      setNewEqNameEn('');
                      setNewEqNameTa('');
                    }}
                    className="p-1.5 text-slate-500 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Return Date *
              </label>
              <input
                type="date"
                required
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantity Returned *
              </label>
              <input
                type="number"
                required
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Condition / Remarks
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Condition of returned equipment or notes"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
          >
            <RotateCcw className="w-4 h-4" />
            {submitting ? 'Recording...' : 'Confirm Manual Equipment Return'}
          </button>
        </form>
      )}

      {/* Permanent Return History Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <Package className="w-4 h-4 text-blue-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Returned Equipment Ledger ({returnHistory.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Return Date</th>
                <th className="py-2.5 px-4">Equipment Name</th>
                <th className="py-2.5 px-4">Returned By</th>
                <th className="py-2.5 px-4">GN Division / Source</th>
                <th className="py-2.5 px-4 text-right">Qty</th>
                <th className="py-2.5 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {returnHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No equipment returns recorded yet.
                  </td>
                </tr>
              ) : (
                returnHistory.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono-tabular text-xs">{tx.transactionDate}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{tx.equipmentName}</td>
                    <td className="py-2.5 px-4 text-slate-800">{tx.applicantName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{tx.gnDivisionName}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-sky-700">
                      +{tx.quantity}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{tx.remarks || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
