import React, { useMemo, useState } from 'react';
import { PackageCheck, FileDown, Plus, Check, X } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { createEquipmentType, recordEquipmentReceived } from '../services/firestoreService';
import { downloadPdfReport } from '../services/pdfReportService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { todayIso } from '../utils/dateAndValidation';
import { STANDARD_EQUIPMENT_CATALOG } from '../data/standardEquipmentCatalog';
import { EQUIPMENT_CATEGORIES, type Language } from '../types';
import type { Translations } from '../i18n/translations';

const OTHERS_EQUIPMENT_VALUE = '__OTHERS__';
const PRESET_EQUIPMENT_PREFIX = 'preset:';

const RECEIPT_SOURCES = [
  {
    value: '__SOURCE_NP__',
    label: 'Social Service Dept, NP / சமூக சேவைகள் திணைக்களம்',
  },
  {
    value: '__SOURCE_MANNAR__',
    label: 'District Office, Mannar / மாவட்ட சமூக சேவைத்திணைக்களம்',
  },
] as const;

export function EquipmentReceivedView({
  t,
  language,
  onNotify,
}: {
  t: Translations;
  language: Language;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { beneficiaries, equipmentTypes, transactions, settings } = useFirebase();

  const [beneficiaryId, setBeneficiaryId] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [newEqNameEn, setNewEqNameEn] = useState('');
  const [newEqNameTa, setNewEqNameTa] = useState('');
  const [newEqCat, setNewEqCat] = useState<string>('Other');
  const [receivedDate, setReceivedDate] = useState(todayIso());
  const [quantity, setQuantity] = useState(1);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isOthersSelected = equipmentId === OTHERS_EQUIPMENT_VALUE;

  const eligibleApplicants = useMemo(() => {
    return beneficiaries.filter((b) =>
      ['Applied', 'Under Review', 'Approved', 'Equipment Ordered'].includes(b.status)
    );
  }, [beneficiaries]);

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

  const receivedHistory = useMemo(
    () => transactions.filter((tx) => tx.type === 'received'),
    [transactions]
  );

  const handleSelectApplicant = (id: string) => {
    setBeneficiaryId(id);
    if (RECEIPT_SOURCES.some((s) => s.value === id)) {
      return;
    }
    const found = beneficiaries.find((b) => b.id === id);
    if (found) {
      setEquipmentId(found.equipmentId);
      setQuantity(1);
    }
  };

  const handleAddEquipmentInline = async () => {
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

  const resolveEquipmentRecord = async (): Promise<{ id: string; name: string }> => {
    if (equipmentId === OTHERS_EQUIPMENT_VALUE) {
      const trimmed = newEqNameEn.trim();
      if (!trimmed) {
        throw new Error('Please type the new equipment name under ஏனையவை / Others.');
      }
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

    const eq = equipmentTypes.find((item) => item.id === equipmentId);
    if (!eq) {
      throw new Error('Please select an equipment type.');
    }
    return { id: eq.id, name: eq.nameEn };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!equipmentId) {
      onNotify('error', 'Please select an equipment type.');
      return;
    }
    if (equipmentId === OTHERS_EQUIPMENT_VALUE && !newEqNameEn.trim()) {
      onNotify('error', 'Please type the new equipment name under ஏனையவை / Others.');
      return;
    }

    const selectedSource = RECEIPT_SOURCES.find((s) => s.value === beneficiaryId);
    const linkedApplicant =
      !selectedSource && beneficiaryId
        ? beneficiaries.find((b) => b.id === beneficiaryId) || null
        : null;

    setSubmitting(true);
    try {
      const resolvedEq = await resolveEquipmentRecord();
      await recordEquipmentReceived({
        equipmentId: resolvedEq.id,
        equipmentName: resolvedEq.name,
        beneficiary: linkedApplicant,
        sourceName: selectedSource ? selectedSource.label : undefined,
        receivedDate,
        quantity,
        remarks,
      });
      onNotify(
        'success',
        `Recorded receipt of ${quantity} × ${resolvedEq.name}. Stock balance updated automatically.`
      );
      setBeneficiaryId('');
      if (equipmentId === OTHERS_EQUIPMENT_VALUE || equipmentId.startsWith(PRESET_EQUIPMENT_PREFIX)) {
        setEquipmentId(resolvedEq.id);
      }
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

  const handleDownloadReceivedPdf = async () => {
    const receivedApps = beneficiaries.filter(
      (b) => b.status === 'Equipment Received' || Boolean(b.receivedDate)
    );
    await downloadPdfReport({
      reportType: 'received',
      language,
      settings,
      beneficiaries: receivedApps,
      equipmentTypes,
      transactions,
      filterLabel: `${receivedApps.length} Received Records`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.received}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Register assistive equipment deliveries received at the Divisional Secretariat and link them to applications.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadReceivedPdf}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4" />
          Download Received List PDF
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Record Equipment Receipt</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Applicant Name (Optional — leave blank for central stock delivery)
            </label>
            <select
              value={beneficiaryId}
              onChange={(e) => handleSelectApplicant(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">-- Central Divisional Stock Delivery --</option>
              <optgroup label="Department / District Office Sources">
                {RECEIPT_SOURCES.map((src) => (
                  <option key={src.value} value={src.value}>
                    {src.label}
                  </option>
                ))}
              </optgroup>
              {eligibleApplicants.length > 0 && (
                <optgroup label="Registered Beneficiaries">
                  {eligibleApplicants.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.serialNo} · {b.applicantName} ({b.equipmentName})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                {t.fields.equipmentName} *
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.fields.receivedDate} *
              </label>
              <input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantity Received *
              </label>
              <input
                type="number"
                required
                min={1}
                max={10000}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.fields.remarks}
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Supplier, voucher no, or ministry allocation reference"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
          >
            <PackageCheck className="w-4 h-4" />
            {submitting ? 'Recording...' : 'Confirm Equipment Received'}
          </button>
        </form>

        {/* Permanent Receipt History */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Equipment Receipt Ledger ({receivedHistory.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Received Date</th>
                  <th className="py-2.5 px-4">Equipment Name</th>
                  <th className="py-2.5 px-4">Applicant / Allocation</th>
                  <th className="py-2.5 px-4 text-right">Qty</th>
                  <th className="py-2.5 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receivedHistory.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No equipment receipt transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  receivedHistory.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono-tabular text-xs">
                        {tx.transactionDate}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{tx.equipmentName}</td>
                      <td className="py-2.5 px-4 text-slate-700">{tx.applicantName}</td>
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
    </div>
  );
}
