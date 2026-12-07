import { useMemo, useState } from 'react';
import { FileDown, AlertTriangle, RotateCcw, Eye } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { downloadPdfReport } from '../services/pdfReportService';
import { getPendingDays, isLongPending, isPendingStatus } from '../utils/dateAndValidation';
import type { Beneficiary, Language } from '../types';
import type { Translations } from '../i18n/translations';
import { StatusIndicator } from '../components/StatusIndicator';

export function PendingApplicationsView({
  t,
  language,
  onViewDetails,
  onNotify,
}: {
  t: Translations;
  language: Language;
  onViewDetails: (b: Beneficiary) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { beneficiaries, gnDivisions, equipmentTypes, settings } = useFirebase();

  const [divisionFilter, setDivisionFilter] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState('');
  const [appliedDateFilter, setAppliedDateFilter] = useState('');
  const [durationFilter, setDurationFilter] = useState<'all' | '30' | '60' | '90'>('all');
  const [downloading, setDownloading] = useState(false);

  const pendingList = useMemo(() => {
    return beneficiaries
      .filter((b) => isPendingStatus(b.status))
      .filter((b) => {
        if (divisionFilter && b.gnDivisionId !== divisionFilter) return false;
        if (equipmentFilter && b.equipmentId !== equipmentFilter) return false;
        if (appliedDateFilter && b.appliedDate !== appliedDateFilter) return false;
        const days = getPendingDays(b);
        if (durationFilter === '30' && days < 30) return false;
        if (durationFilter === '60' && days < 60) return false;
        if (durationFilter === '90' && days < 90) return false;
        return true;
      })
      .sort((a, b) => getPendingDays(b) - getPendingDays(a));
  }, [beneficiaries, divisionFilter, equipmentFilter, appliedDateFilter, durationFilter]);

  const longPendingCount = useMemo(
    () =>
      pendingList.filter((b) => isLongPending(b, settings.longPendingDaysThreshold || 60)).length,
    [pendingList, settings.longPendingDaysThreshold]
  );

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadPdfReport({
        reportType: 'pending',
        language,
        settings,
        beneficiaries: pendingList,
        equipmentTypes,
        transactions: [],
        filterLabel: `Pending (${pendingList.length} records)`,
      });
      onNotify('success', 'Pending applications PDF downloaded.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.pending}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Applicants awaiting assistive equipment delivery or distribution. Long-pending cases (&ge;{' '}
            {settings.longPendingDaysThreshold} days) are highlighted.
          </p>
        </div>

        <button
          type="button"
          disabled={downloading || pendingList.length === 0}
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4" />
          {downloading ? 'Generating PDF...' : 'Download Pending List PDF'}
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500">Total Filtered Pending</span>
          <div className="text-2xl font-semibold font-mono-tabular text-slate-900 mt-1">
            {pendingList.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500">
            Long Pending (&ge; {settings.longPendingDaysThreshold} days)
          </span>
          <div className="text-2xl font-semibold font-mono-tabular text-red-700 mt-1">
            {longPendingCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500">Received & Ready to Issue</span>
          <div className="text-2xl font-semibold font-mono-tabular text-blue-700 mt-1">
            {pendingList.filter((b) => b.status === 'Equipment Received').length}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={divisionFilter}
          onChange={(e) => setDivisionFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="">All GN Divisions</option>
          {gnDivisions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nameEn}
            </option>
          ))}
        </select>

        <select
          value={equipmentFilter}
          onChange={(e) => setEquipmentFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="">All Equipment Types</option>
          {equipmentTypes.map((eq) => (
            <option key={eq.id} value={eq.id}>
              {eq.nameEn}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={appliedDateFilter}
          onChange={(e) => setAppliedDateFilter(e.target.value)}
          aria-label="Filter by Applied Date"
          className="px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
        />

        <select
          value={durationFilter}
          onChange={(e) => setDurationFilter(e.target.value as typeof durationFilter)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="all">All Pending Durations</option>
          <option value="30">&ge; 30 days pending</option>
          <option value="60">&ge; 60 days pending</option>
          <option value="90">&ge; 90 days pending</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setDivisionFilter('');
            setEquipmentFilter('');
            setAppliedDateFilter('');
            setDurationFilter('all');
          }}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t.common.resetFilters}
        </button>
      </div>

      {/* Pending Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">{t.fields.sNo}</th>
                <th className="py-3 px-4">{t.fields.applicantName}</th>
                <th className="py-3 px-4">{t.fields.gnDivision}</th>
                <th className="py-3 px-4">Equipment Required</th>
                <th className="py-3 px-4">{t.fields.appliedDate}</th>
                <th className="py-3 px-4">{t.fields.tpNo}</th>
                <th className="py-3 px-4 text-right">{t.fields.daysPending}</th>
                <th className="py-3 px-4">Current Status</th>
                <th className="py-3 px-4 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    {t.common.noRecords}
                  </td>
                </tr>
              ) : (
                pendingList.map((b) => {
                  const days = getPendingDays(b);
                  const long = isLongPending(b, settings.longPendingDaysThreshold || 60);
                  return (
                    <tr
                      key={b.id}
                      className={long ? 'bg-red-50/50 hover:bg-red-50' : 'hover:bg-slate-50'}
                    >
                      <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-blue-700">
                        {b.serialNo}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{b.applicantName}</span>
                          {long && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {t.common.longPending}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{b.gnDivisionName}</td>
                      <td className="py-2.5 px-4 text-slate-700">{b.equipmentName}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                        {b.appliedDate}
                      </td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700">
                        {b.tpNo}
                      </td>
                      <td
                        className={`py-2.5 px-4 font-mono-tabular text-right font-semibold ${
                          long ? 'text-red-700' : 'text-slate-800'
                        }`}
                      >
                        {days} {t.common.days}
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusIndicator status={b.status} label={t.statuses[b.status]} />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onViewDetails(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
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
  );
}
