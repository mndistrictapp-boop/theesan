import React, { useMemo, useState } from 'react';
import { MapPin, Plus, Edit3, Trash2, FileDown, Users, X, DownloadCloud } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  createGNDivision,
  deleteGNDivision,
  importManthaiWestGNDivisions,
  updateGNDivision,
} from '../services/firestoreService';
import { downloadPdfReport } from '../services/pdfReportService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { isPendingStatus } from '../utils/dateAndValidation';
import type { Beneficiary, GNDivision, Language } from '../types';
import type { Translations } from '../i18n/translations';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusIndicator } from '../components/StatusIndicator';

export function GNDivisionManagementView({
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
  const { gnDivisions, beneficiaries, equipmentTypes, transactions, settings, isAdmin } =
    useFirebase();

  const [editingDiv, setEditingDiv] = useState<GNDivision | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameTa, setNameTa] = useState('');
  const [code, setCode] = useState('');
  const [gnOfficerName, setGnOfficerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [importingMw, setImportingMw] = useState(false);

  const [selectedDivision, setSelectedDivision] = useState<GNDivision | null>(null);
  const [onlyPendingInView, setOnlyPendingInView] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GNDivision | null>(null);

  const divisionMetrics = useMemo(() => {
    const map = new Map<string, { total: number; pending: number; issued: number }>();
    beneficiaries.forEach((b) => {
      const curr = map.get(b.gnDivisionId) || { total: 0, pending: 0, issued: 0 };
      curr.total++;
      if (isPendingStatus(b.status)) curr.pending++;
      if (b.status === 'Equipment Issued') curr.issued++;
      map.set(b.gnDivisionId, curr);
    });
    return map;
  }, [beneficiaries]);

  const divisionApplicants = useMemo(() => {
    if (!selectedDivision) return [];
    return beneficiaries
      .filter((b) => b.gnDivisionId === selectedDivision.id)
      .filter((b) => !onlyPendingInView || isPendingStatus(b.status));
  }, [beneficiaries, selectedDivision, onlyPendingInView]);

  const resetForm = () => {
    setEditingDiv(null);
    setNameEn('');
    setNameTa('');
    setCode('');
    setGnOfficerName('');
  };

  const handleEdit = (d: GNDivision) => {
    setEditingDiv(d);
    setNameEn(d.nameEn);
    setNameTa(d.nameTa);
    setCode(d.code);
    setGnOfficerName(d.gnOfficerName);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim()) {
      onNotify('error', 'GN Division Name (English) is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingDiv) {
        await updateGNDivision(editingDiv.id, {
          nameEn: nameEn.trim(),
          nameTa: nameTa.trim(),
          code: code.trim(),
          gnOfficerName: gnOfficerName.trim(),
        });
        onNotify('success', `Updated GN Division "${nameEn.trim()}".`);
      } else {
        await createGNDivision({
          nameEn: nameEn.trim(),
          nameTa: nameTa.trim(),
          code: code.trim(),
          gnOfficerName: gnOfficerName.trim(),
        });
        onNotify('success', `Added GN Division "${nameEn.trim()}".`);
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
      await deleteGNDivision(deleteTarget.id, deleteTarget.nameEn);
      onNotify('success', `Deleted GN Division "${deleteTarget.nameEn}".`);
      setDeleteTarget(null);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportManthaiWest = async () => {
    setImportingMw(true);
    try {
      const res = await importManthaiWestGNDivisions();
      onNotify(
        'success',
        `Manthai West GN Divisions synced: ${res.added} added, ${res.updated} updated (Total 36 divisions MN/01–MN/36).`
      );
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setImportingMw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.divisions}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage Grama Niladhari divisions, review division-level pending cases, and generate division-wise PDF reports.
          </p>
        </div>

        <button
          type="button"
          disabled={importingMw}
          onClick={handleImportManthaiWest}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <DownloadCloud className="w-4 h-4" />
          {importingMw
            ? 'Syncing 36 GN Divisions...'
            : 'Sync All 36 Manthai West GN Divisions (MN/01–MN/36)'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              {editingDiv ? 'Edit GN Division' : 'Add GN Division'}
            </h2>
            {editingDiv && (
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
              Division Name (English) *
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="e.g. Chavakachcheri South (GN 05)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Division Name (Tamil)
            </label>
            <input
              type="text"
              maxLength={150}
              value={nameTa}
              onChange={(e) => setNameTa(e.target.value)}
              placeholder="e.g. சாவகச்சேரி தெற்கு"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Division Code
            </label>
            <input
              type="text"
              maxLength={40}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. GN-05"
              className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              GN Officer Name
            </label>
            <input
              type="text"
              maxLength={150}
              value={gnOfficerName}
              onChange={(e) => setGnOfficerName(e.target.value)}
              placeholder="Optional Grama Niladhari name"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {editingDiv ? t.common.update : 'Add GN Division'}
          </button>
        </form>

        {/* Divisions Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Registered GN Divisions ({gnDivisions.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Code</th>
                  <th className="py-2.5 px-4">GN Division Name</th>
                  <th className="py-2.5 px-4">GN Officer &amp; Contact</th>
                  <th className="py-2.5 px-4 text-right">Applicants</th>
                  <th className="py-2.5 px-4 text-right">Pending</th>
                  <th className="py-2.5 px-4 text-right">Issued</th>
                  <th className="py-2.5 px-4 text-right">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gnDivisions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      No GN Divisions configured yet. Click &quot;Sync All 36 Manthai West GN Divisions&quot; above to load MN/01–MN/36.
                    </td>
                  </tr>
                ) : (
                  gnDivisions.map((d) => {
                    const m = divisionMetrics.get(d.id) || { total: 0, pending: 0, issued: 0 };
                    return (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-blue-700 whitespace-nowrap">
                          {d.code || '—'}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900">{d.nameEn}</div>
                          {d.nameTa && <div className="text-xs text-slate-500">{d.nameTa}</div>}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">
                          {d.gnOfficerName || '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular">{m.total}</td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-amber-700">
                          {m.pending}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-emerald-700">
                          {m.issued}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDivision(d);
                                setOnlyPendingInView(false);
                              }}
                              title="View Applicants"
                              className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                            >
                              <Users className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadPdfReport({
                                  reportType: 'division',
                                  language,
                                  settings,
                                  beneficiaries: beneficiaries.filter(
                                    (b) => b.gnDivisionId === d.id
                                  ),
                                  equipmentTypes,
                                  transactions,
                                  filterLabel: d.nameEn,
                                })
                              }
                              title="Download Division Report PDF"
                              className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                            >
                              <FileDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEdit(d)}
                              title={t.common.edit}
                              className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(d)}
                                title={t.common.delete}
                                className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Division Applicants Drilldown */}
      {selectedDivision && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Applicants in {selectedDivision.nameEn}
              </h3>
              <p className="text-xs text-slate-500">
                Showing {divisionApplicants.length} records
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setOnlyPendingInView(false)}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    !onlyPendingInView ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  All Applicants
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyPendingInView(true)}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    onlyPendingInView ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Pending Only
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadPdfReport({
                    reportType: onlyPendingInView ? 'pending' : 'division',
                    language,
                    settings,
                    beneficiaries: divisionApplicants,
                    equipmentTypes,
                    transactions,
                    filterLabel: `${selectedDivision.nameEn}${
                      onlyPendingInView ? ' (Pending)' : ''
                    }`,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
              >
                <FileDown className="w-3.5 h-3.5" />
                PDF Report
              </button>
              <button
                type="button"
                onClick={() => setSelectedDivision(null)}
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
                  <th className="py-2.5 px-4">{t.fields.equipmentName}</th>
                  <th className="py-2.5 px-4">{t.fields.appliedDate}</th>
                  <th className="py-2.5 px-4">{t.fields.tpNo}</th>
                  <th className="py-2.5 px-4">{t.fields.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {divisionApplicants.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No matching applicants in this GN Division.
                    </td>
                  </tr>
                ) : (
                  divisionApplicants.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => onViewBeneficiary(b)}
                      className="hover:bg-blue-50/40 cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-blue-700">
                        {b.serialNo}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{b.applicantName}</td>
                      <td className="py-2.5 px-4 text-slate-700">{b.equipmentName}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs">{b.appliedDate}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs">{b.tpNo}</td>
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete GN Division"
        message={`Delete GN Division "${deleteTarget?.nameEn}"? Existing beneficiary records retain their division label.`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={submitting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
