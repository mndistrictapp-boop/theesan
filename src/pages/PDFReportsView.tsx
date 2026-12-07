import { useMemo, useState } from 'react';
import { FileDown, Printer, FileText } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { fetchBeneficiaryHistory } from '../services/firestoreService';
import {
  downloadPdfReport,
  printPdfReport,
  type PdfReportType,
} from '../services/pdfReportService';
import { isPendingStatus } from '../utils/dateAndValidation';
import type { Language } from '../types';
import type { Translations } from '../i18n/translations';
import { StatusIndicator } from '../components/StatusIndicator';

const REPORT_OPTIONS: Array<{ id: PdfReportType; title: string; desc: string }> = [
  {
    id: 'all',
    title: 'All Beneficiary Records',
    desc: 'Complete A4 Landscape register in exact original format.',
  },
  {
    id: 'division',
    title: 'GN Division-wise Records',
    desc: 'Register filtered by a selected Grama Niladhari division.',
  },
  {
    id: 'equipment',
    title: 'Equipment-wise Records',
    desc: 'All beneficiaries requesting a specific assistive device.',
  },
  {
    id: 'pending',
    title: 'Pending Applications',
    desc: 'Applicants awaiting delivery or distribution with days pending.',
  },
  {
    id: 'approved',
    title: 'Approved Applications',
    desc: 'Applications approved and cleared for procurement/issue.',
  },
  {
    id: 'received',
    title: 'Equipment Received List',
    desc: 'Applications whose equipment has arrived at the office.',
  },
  {
    id: 'issued',
    title: 'Equipment Issued List',
    desc: 'Completed distributions with dates and beneficiary signatures.',
  },
  {
    id: 'dateRange',
    title: 'Date Range Reports',
    desc: 'Register filtered between a start and end date.',
  },
  {
    id: 'individual',
    title: 'Individual Beneficiary Report',
    desc: 'Detailed single-applicant dossier with milestone history & signature.',
  },
  {
    id: 'stock',
    title: 'Equipment Stock Report',
    desc: 'Inventory summary showing Received, Issued, and Available Stock.',
  },
  {
    id: 'monthly',
    title: 'Monthly Summary Report',
    desc: 'Monthly KPI totals and application register for a selected month.',
  },
];

export function PDFReportsView({
  t,
  language,
  onNotify,
}: {
  t: Translations;
  language: Language;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { beneficiaries, gnDivisions, equipmentTypes, transactions, settings } = useFirebase();

  const [reportType, setReportType] = useState<PdfReportType>('all');
  const [divisionId, setDivisionId] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [beneficiaryId, setBeneficiaryId] = useState('');
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [busy, setBusy] = useState(false);

  const filteredRecords = useMemo(() => {
    let list = [...beneficiaries];
    if (reportType === 'division' && divisionId) {
      list = list.filter((b) => b.gnDivisionId === divisionId);
    } else if (reportType === 'equipment' && equipmentId) {
      list = list.filter((b) => b.equipmentId === equipmentId);
    } else if (reportType === 'pending') {
      list = list.filter((b) => isPendingStatus(b.status));
    } else if (reportType === 'approved') {
      list = list.filter((b) =>
        ['Approved', 'Equipment Ordered', 'Equipment Received', 'Equipment Issued'].includes(
          b.status
        )
      );
    } else if (reportType === 'received') {
      list = list.filter(
        (b) => b.status === 'Equipment Received' || Boolean(b.receivedDate)
      );
    } else if (reportType === 'issued') {
      list = list.filter((b) => b.status === 'Equipment Issued' || Boolean(b.issuedDate));
    } else if (reportType === 'dateRange') {
      if (dateFrom) list = list.filter((b) => b.appliedDate >= dateFrom);
      if (dateTo) list = list.filter((b) => b.appliedDate <= dateTo);
    } else if (reportType === 'monthly') {
      list = list.filter((b) => b.appliedDate.startsWith(monthFilter));
    } else if (reportType === 'individual') {
      const target = beneficiaries.find((b) => b.id === beneficiaryId) || beneficiaries[0];
      list = target ? [target] : [];
    }
    return list;
  }, [
    beneficiaries,
    reportType,
    divisionId,
    equipmentId,
    dateFrom,
    dateTo,
    monthFilter,
    beneficiaryId,
  ]);

  const filterLabel = useMemo(() => {
    if (reportType === 'division') {
      return gnDivisions.find((d) => d.id === divisionId)?.nameEn || 'All Divisions';
    }
    if (reportType === 'equipment') {
      return equipmentTypes.find((e) => e.id === equipmentId)?.nameEn || 'All Equipment';
    }
    if (reportType === 'dateRange') {
      return `${dateFrom || 'Start'} to ${dateTo || 'Present'}`;
    }
    if (reportType === 'monthly') return `Month: ${monthFilter}`;
    return `${filteredRecords.length} records`;
  }, [
    reportType,
    divisionId,
    equipmentId,
    dateFrom,
    dateTo,
    monthFilter,
    gnDivisions,
    equipmentTypes,
    filteredRecords.length,
  ]);

  const runPdfAction = async (mode: 'download' | 'print') => {
    setBusy(true);
    try {
      const selectedBen =
        reportType === 'individual'
          ? beneficiaries.find((b) => b.id === beneficiaryId) || beneficiaries[0] || null
          : null;

      if (reportType === 'individual' && !selectedBen) {
        onNotify('error', 'No beneficiary record available to generate an individual report.');
        return;
      }

      const selectedHistory = selectedBen
        ? await fetchBeneficiaryHistory(selectedBen.id)
        : [];

      const params = {
        reportType,
        language,
        settings,
        beneficiaries: filteredRecords,
        equipmentTypes,
        transactions,
        filterLabel,
        selectedBeneficiary: selectedBen,
        selectedHistory,
        monthFilter,
      };

      if (mode === 'download') {
        await downloadPdfReport(params);
        onNotify('success', 'Official A4 Landscape PDF report downloaded.');
      } else {
        await printPdfReport(params);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.reports}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Generate A4 Landscape government register PDFs with embedded Noto Sans Tamil Unicode font, page numbers, and authorized signature blocks.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => runPdfAction('print')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            {t.common.printReport}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runPdfAction('download')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            {busy ? 'Generating PDF...' : t.common.downloadPdf}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Report Type Selector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-3 space-y-1">
          {REPORT_OPTIONS.map((opt) => {
            const active = reportType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReportType(opt.id)}
                className={`w-full text-left p-3 rounded-lg transition-colors ${
                  active
                    ? 'bg-blue-50 border border-blue-200 text-blue-950'
                    : 'hover:bg-slate-50 text-slate-800 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FileText className={`w-4 h-4 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                  <span>{opt.title}</span>
                </div>
                <p className="text-xs text-slate-500 mt-1 pl-6">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Report Filter & Live Register Preview */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Report Parameters & Filters</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {reportType === 'division' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select GN Division
                  </label>
                  <select
                    value={divisionId}
                    onChange={(e) => setDivisionId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">All GN Divisions</option>
                    {gnDivisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {reportType === 'equipment' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Equipment Type
                  </label>
                  <select
                    value={equipmentId}
                    onChange={(e) => setEquipmentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">All Equipment Types</option>
                    {equipmentTypes.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {reportType === 'dateRange' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      From Applied Date
                    </label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      To Applied Date
                    </label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                    />
                  </div>
                </>
              )}

              {reportType === 'monthly' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Month
                  </label>
                  <input
                    type="month"
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {reportType === 'individual' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Beneficiary
                  </label>
                  <select
                    value={beneficiaryId || beneficiaries[0]?.id || ''}
                    onChange={(e) => setBeneficiaryId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    {beneficiaries.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.serialNo} · {b.applicantName} ({b.equipmentName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!['division', 'equipment', 'dateRange', 'monthly', 'individual'].includes(
                reportType
              ) && (
                <p className="text-xs text-slate-500 sm:col-span-2">
                  This report automatically compiles matching live records from the Divisional Secretariat register in A4 Landscape format.
                </p>
              )}
            </div>
          </div>

          {/* Preview Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>
                Print Preview · A4 Landscape (
                {reportType === 'stock' ? equipmentTypes.length : filteredRecords.length} rows)
              </span>
              <span>Noto Sans Tamil Unicode Embedded</span>
            </div>

            <div className="overflow-x-auto max-h-[420px]">
              {reportType === 'stock' ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3">Equipment</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3 text-right">Received</th>
                      <th className="py-2 px-3 text-right">Issued</th>
                      <th className="py-2 px-3 text-right">Available</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {equipmentTypes.map((eq) => (
                      <tr key={eq.id}>
                        <td className="py-2 px-3 font-medium">{eq.nameEn}</td>
                        <td className="py-2 px-3">{eq.category}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">
                          {eq.totalReceived}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular">
                          {eq.totalIssued}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular font-semibold">
                          {eq.availableStock}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3">S.No</th>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">GN Division</th>
                      <th className="py-2 px-3">Equipment Name</th>
                      <th className="py-2 px-3">Applied Date</th>
                      <th className="py-2 px-3">TP No</th>
                      <th className="py-2 px-3">Received</th>
                      <th className="py-2 px-3">Issued</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRecords.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-500">
                          No records match the selected report filters.
                        </td>
                      </tr>
                    ) : (
                      filteredRecords.slice(0, 40).map((b) => (
                        <tr key={b.id}>
                          <td className="py-2 px-3 font-mono-tabular font-semibold text-blue-700">
                            {b.serialNo}
                          </td>
                          <td className="py-2 px-3 font-medium">{b.applicantName}</td>
                          <td className="py-2 px-3">{b.gnDivisionName}</td>
                          <td className="py-2 px-3">{b.equipmentName}</td>
                          <td className="py-2 px-3 font-mono-tabular">{b.appliedDate}</td>
                          <td className="py-2 px-3 font-mono-tabular">{b.tpNo}</td>
                          <td className="py-2 px-3 font-mono-tabular">{b.receivedDate || '—'}</td>
                          <td className="py-2 px-3 font-mono-tabular">{b.issuedDate || '—'}</td>
                          <td className="py-2 px-3">
                            <StatusIndicator status={b.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
