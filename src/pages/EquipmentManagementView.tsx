import React, { useMemo, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Package,
  FileDown,
  Users,
  X,
  DownloadCloud,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  createEquipmentType,
  deleteEquipmentType,
  importStandardEquipmentCatalog,
  updateEquipmentType,
} from '../services/firestoreService';
import { downloadPdfReport } from '../services/pdfReportService';
import { extractFriendlyError } from '../firebase/errorHandler';
import {
  EQUIPMENT_CATEGORIES,
  type Beneficiary,
  type EquipmentType,
  type Language,
} from '../types';
import type { Translations } from '../i18n/translations';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusIndicator } from '../components/StatusIndicator';

export function EquipmentManagementView({
  t,
  language,
  onViewBeneficiary,
  onNotify,
}: {
  t: Translations;
  language: Language;
  onViewBeneficiary: (b: Beneficiary) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { equipmentTypes, beneficiaries, transactions, settings, isAdmin } = useFirebase();

  const [editingEq, setEditingEq] = useState<EquipmentType | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameTa, setNameTa] = useState('');
  const [category, setCategory] = useState<string>(EQUIPMENT_CATEGORIES[0]);
  const [initialReceived, setInitialReceived] = useState(0);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [syncingCatalog, setSyncingCatalog] = useState(false);

  const [inspectEquipment, setInspectEquipment] = useState<EquipmentType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EquipmentType | null>(null);

  const totals = useMemo(() => {
    return equipmentTypes.reduce(
      (acc, eq) => {
        acc.received += eq.totalReceived || 0;
        acc.issued += eq.totalIssued || 0;
        acc.available += eq.availableStock || 0;
        return acc;
      },
      { received: 0, issued: 0, available: 0 }
    );
  }, [equipmentTypes]);

  const equipmentBeneficiaries = useMemo(() => {
    if (!inspectEquipment) return [];
    return beneficiaries.filter((b) => b.equipmentId === inspectEquipment.id);
  }, [beneficiaries, inspectEquipment]);

  const resetForm = () => {
    setEditingEq(null);
    setNameEn('');
    setNameTa('');
    setCategory(EQUIPMENT_CATEGORIES[0]);
    setInitialReceived(0);
    setRemarks('');
  };

  const handleEditClick = (eq: EquipmentType) => {
    setEditingEq(eq);
    setNameEn(eq.nameEn);
    setNameTa(eq.nameTa);
    setCategory(eq.category);
    setRemarks(eq.remarks);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim()) {
      onNotify('error', 'Equipment Name (English) is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingEq) {
        await updateEquipmentType(editingEq.id, {
          nameEn: nameEn.trim(),
          nameTa: nameTa.trim(),
          category,
          remarks: remarks.trim(),
        });
        onNotify('success', `Updated equipment "${nameEn.trim()}".`);
      } else {
        await createEquipmentType({
          nameEn: nameEn.trim(),
          nameTa: nameTa.trim(),
          category,
          initialReceived,
          remarks: remarks.trim(),
        });
        onNotify('success', `Added new equipment type "${nameEn.trim()}".`);
      }
      resetForm();
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteEquipmentType(deleteTarget.id, deleteTarget.nameEn);
      onNotify('success', `Deleted equipment "${deleteTarget.nameEn}".`);
      setDeleteTarget(null);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStockPdf = async () => {
    await downloadPdfReport({
      reportType: 'stock',
      language,
      settings,
      beneficiaries,
      equipmentTypes,
      transactions,
      filterLabel: 'Current Stock Summary',
    });
  };

  const handleSyncStandardCatalog = async () => {
    setSyncingCatalog(true);
    try {
      const res = await importStandardEquipmentCatalog();
      onNotify(
        'success',
        `Standard Equipment Catalog synced: ${res.added} added, ${res.updated} updated (18 equipment types).`
      );
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSyncingCatalog(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.equipment}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Maintain assistive equipment catalog, stock balances, equipment-wise beneficiaries, and distribution ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingCatalog}
            onClick={handleSyncStandardCatalog}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <DownloadCloud className="w-4 h-4" />
            {syncingCatalog
              ? 'Syncing 18 Equipment Types...'
              : 'Sync 18 Standard Equipment Types'}
          </button>

          <button
            type="button"
            onClick={handleStockPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Download Stock PDF
          </button>
        </div>
      </div>

      {/* Stock Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500">{t.fields.totalReceived}</span>
          <div className="text-2xl font-semibold font-mono-tabular text-sky-700 mt-1">
            {totals.received}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500">{t.fields.totalIssued}</span>
          <div className="text-2xl font-semibold font-mono-tabular text-emerald-700 mt-1">
            {totals.issued}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500">{t.fields.availableStock}</span>
          <div className="text-2xl font-semibold font-mono-tabular text-blue-700 mt-1">
            {totals.available}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add / Edit Equipment Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              {editingEq ? 'Edit Equipment Type' : 'Add Equipment Type'}
            </h2>
            {editingEq && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Equipment Name (English) *
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="e.g. Standard Wheelchair"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Equipment Name (Tamil)
            </label>
            <input
              type="text"
              maxLength={150}
              value={nameTa}
              onChange={(e) => setNameTa(e.target.value)}
              placeholder="e.g. சக்கர நாற்காலி"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {EQUIPMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {!editingEq && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Opening Stock Quantity
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={initialReceived}
                onChange={(e) => setInitialReceived(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
            <input
              type="text"
              maxLength={500}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Specifications or donor notes"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {editingEq ? t.common.update : 'Add Equipment Type'}
          </button>
        </form>

        {/* Stock Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <Package className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-semibold text-slate-900">Equipment Stock Records</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">{t.fields.equipmentName}</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4 text-right">Received</th>
                  <th className="py-2.5 px-4 text-right">Issued</th>
                  <th className="py-2.5 px-4 text-right">Available</th>
                  <th className="py-2.5 px-4 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {equipmentTypes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No equipment types registered yet.
                    </td>
                  </tr>
                ) : (
                  equipmentTypes.map((eq) => (
                    <tr key={eq.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{eq.nameEn}</div>
                        {eq.nameTa && <div className="text-xs text-slate-500">{eq.nameTa}</div>}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{eq.category}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-700">
                        {eq.totalReceived}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-700">
                        {eq.totalIssued}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono-tabular font-semibold ${
                          eq.availableStock === 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {eq.availableStock}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setInspectEquipment(eq)}
                            title="View Equipment Beneficiaries"
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                          >
                            <Users className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditClick(eq)}
                            title={t.common.edit}
                            className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(eq)}
                              title={t.common.delete}
                              className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Equipment-wise Beneficiary Panel */}
      {inspectEquipment && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Beneficiaries for: {inspectEquipment.nameEn}
              </h3>
              <p className="text-xs text-slate-500">
                {equipmentBeneficiaries.length} applications recorded
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadPdfReport({
                    reportType: 'equipment',
                    language,
                    settings,
                    beneficiaries: equipmentBeneficiaries,
                    equipmentTypes,
                    transactions,
                    filterLabel: inspectEquipment.nameEn,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
              >
                <FileDown className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => setInspectEquipment(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">{t.fields.sNo}</th>
                  <th className="py-2.5 px-4">{t.fields.applicantName}</th>
                  <th className="py-2.5 px-4">{t.fields.gnDivision}</th>
                  <th className="py-2.5 px-4">{t.fields.appliedDate}</th>
                  <th className="py-2.5 px-4">{t.fields.issuedDate}</th>
                  <th className="py-2.5 px-4">{t.fields.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {equipmentBeneficiaries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No applicants for this equipment yet.
                    </td>
                  </tr>
                ) : (
                  equipmentBeneficiaries.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => onViewBeneficiary(b)}
                      className="hover:bg-blue-50/40 cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-blue-700">
                        {b.serialNo}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{b.applicantName}</td>
                      <td className="py-2.5 px-4 text-slate-600">{b.gnDivisionName}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs">{b.appliedDate}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs">
                        {b.issuedDate || '—'}
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusIndicator status={b.status} label={t.statuses[b.status]} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Equipment Distribution History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Equipment Distribution History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Equipment</th>
                <th className="py-2.5 px-4">Beneficiary / Source</th>
                <th className="py-2.5 px-4">GN Division</th>
                <th className="py-2.5 px-4 text-right">Qty</th>
                <th className="py-2.5 px-4">Recorded By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No stock receipt or issue transactions recorded yet.
                  </td>
                </tr>
              ) : (
                transactions.slice(0, 50).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono-tabular text-xs">{tx.transactionDate}</td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      <span
                        className={tx.type === 'received' ? 'text-sky-700' : 'text-emerald-700'}
                      >
                        {tx.type === 'received' ? 'Received' : 'Issued'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{tx.equipmentName}</td>
                    <td className="py-2.5 px-4 text-slate-700">{tx.applicantName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{tx.gnDivisionName}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">
                      {tx.quantity}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">{tx.performedByName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Equipment Type"
        message={`Delete "${deleteTarget?.nameEn}" from the equipment catalog?`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={submitting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
