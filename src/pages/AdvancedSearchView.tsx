import { useMemo, useState } from 'react';
import { Search, FileDown, FileSpreadsheet, RotateCcw, Eye } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { downloadPdfReport } from '../services/pdfReportService';
import { exportBeneficiariesToExcel } from '../services/excelService';
import { getPendingDays, isLongPending, isPendingStatus } from '../utils/dateAndValidation';
import { APPLICATION_STATUSES, type Beneficiary, type Language } from '../types';
import type { Translations } from '../i18n/translations';
import { StatusIndicator } from '../components/StatusIndicator';

export function AdvancedSearchView({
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
  const { beneficiaries, gnDivisions, equipmentTypes, transactions, settings } = useFirebase();

  const [keyword, setKeyword] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [status, setStatus] = useState('');
  const [preset, setPreset] = useState<
    'all' | 'not_received' | 'received_not_issued' | 'long_pending'
  >('all');
  const [dateField, setDateField] = useState<'appliedDate' | 'receivedDate' | 'issuedDate'>(
    'appliedDate'
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const results = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return beneficiaries.filter((b) => {
      if (q) {
        const hit =
          b.applicantName.toLowerCase().includes(q) ||
          b.tpNo.toLowerCase().includes(q) ||
          b.nicNo.toLowerCase().includes(q) ||
          b.serialNo.toLowerCase().includes(q) ||
          b.address.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (divisionId && b.gnDivisionId !== divisionId) return false;
      if (equipmentId && b.equipmentId !== equipmentId) return false;
      if (status && b.status !== status) return false;

      if (preset === 'not_received') {
        if (b.receivedDate || b.status === 'Equipment Received' || b.status === 'Equipment Issued' || b.status === 'Rejected') {
          return false;
        }
      } else if (preset === 'received_not_issued') {
        if (!(b.status === 'Equipment Received' || (Boolean(b.receivedDate) && !b.issuedDate && b.status !== 'Equipment Issued'))) {
          return false;
        }
      } else if (preset === 'long_pending') {
        if (!isLongPending(b, settings.longPendingDaysThreshold || 60)) return false;
      }

      const targetDate = b[dateField] || '';
      if (dateFrom && (!targetDate || targetDate < dateFrom)) return false;
      if (dateTo && (!targetDate || targetDate > dateTo)) return false;

      return true;
    });
  }, [
    beneficiaries,
    keyword,
    divisionId,
    equipmentId,
    status,
    preset,
    dateField,
    dateFrom,
    dateTo,
    settings.longPendingDaysThreshold,
  ]);

  const resetAll = () => {
    setKeyword('');
    setDivisionId('');
    setEquipmentId('');
    setStatus('');
    setPreset('all');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.search}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Combine multiple criteria simultaneously to locate applicants, stock status, or date-range cohorts instantly.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={results.length === 0}
            onClick={async () => {
              await downloadPdfReport({
                reportType: 'dateRange',
                language,
                settings,
                beneficiaries: results,
                equipmentTypes,
                transactions,
                filterLabel: `Advanced Search (${results.length} matches)`,
              });
              onNotify('success', 'Filtered PDF report downloaded.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Download Filtered PDF
          </button>
          <button
            type="button"
            disabled={results.length === 0}
            onClick={() => {
              exportBeneficiariesToExcel(results, `Filtered_Search_${results.length}.xlsx`);
              onNotify('success', 'Filtered Excel file exported.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Multi-Criteria Query Builder */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">Quick Filters:</span>
          {[
            { id: 'all', label: 'All Records' },
            { id: 'not_received', label: 'Not Yet Received Equipment' },
            { id: 'received_not_issued', label: 'Received But Not Issued' },
            { id: 'long_pending', label: `Long Pending (>= ${settings.longPendingDaysThreshold}d)` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setPreset(btn.id as typeof preset)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                preset === btn.id
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Name, TP, NIC, S.No, Address..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <select
            value={divisionId}
            onChange={(e) => setDivisionId(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Any GN Division</option>
            {gnDivisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nameEn}
              </option>
            ))}
          </select>

          <select
            value={equipmentId}
            onChange={(e) => setEquipmentId(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Any Equipment Type</option>
            {equipmentTypes.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.nameEn}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Any Application Status</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.statuses[s]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={dateField}
            onChange={(e) => setDateField(e.target.value as typeof dateField)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
          >
            <option value="appliedDate">Filter by Applied Date</option>
            <option value="receivedDate">Filter by Received Date</option>
            <option value="issuedDate">Filter by Issued Date</option>
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-lg"
          />
          <span className="text-xs text-slate-500">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-lg"
          />

          <button
            type="button"
            onClick={resetAll}
            className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.common.resetFilters}
          </button>
        </div>
      </div>

      {/* Instant Results */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>Search Results ({results.length} matching records)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">{t.fields.sNo}</th>
                <th className="py-2.5 px-4">{t.fields.applicantName}</th>
                <th className="py-2.5 px-4">{t.fields.gnDivision}</th>
                <th className="py-2.5 px-4">{t.fields.equipmentName}</th>
                <th className="py-2.5 px-4">{t.fields.appliedDate}</th>
                <th className="py-2.5 px-4">{t.fields.tpNo}</th>
                <th className="py-2.5 px-4">Pending</th>
                <th className="py-2.5 px-4">{t.fields.status}</th>
                <th className="py-2.5 px-4 text-right">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    {t.common.noRecords}
                  </td>
                </tr>
              ) : (
                results.map((b) => (
                  <tr key={b.id} className="hover:bg-blue-50/40">
                    <td className="py-2.5 px-4 font-mono-tabular text-xs font-semibold text-blue-700">
                      {b.serialNo}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{b.applicantName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{b.gnDivisionName}</td>
                    <td className="py-2.5 px-4 text-slate-700">{b.equipmentName}</td>
                    <td className="py-2.5 px-4 font-mono-tabular text-xs">{b.appliedDate}</td>
                    <td className="py-2.5 px-4 font-mono-tabular text-xs">{b.tpNo}</td>
                    <td className="py-2.5 px-4 font-mono-tabular text-xs">
                      {isPendingStatus(b.status) ? `${getPendingDays(b)} d` : '—'}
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
