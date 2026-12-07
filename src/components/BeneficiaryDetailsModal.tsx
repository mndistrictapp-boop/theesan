import { useEffect, useState } from 'react';
import { X, Printer, FileDown, Clock, CheckCircle2 } from 'lucide-react';
import type { ApplicationHistoryEntry, Beneficiary, Language, SystemSettings } from '../types';
import { fetchBeneficiaryHistory } from '../services/firestoreService';
import { downloadPdfReport, printPdfReport } from '../services/pdfReportService';
import { getPendingDays } from '../utils/dateAndValidation';
import { StatusIndicator } from './StatusIndicator';

interface BeneficiaryDetailsModalProps {
  beneficiary: Beneficiary | null;
  settings: SystemSettings;
  language: Language;
  onClose: () => void;
}

const TIMELINE_STEPS = [
  'Applied',
  'Under Review',
  'Approved',
  'Equipment Ordered',
  'Equipment Received',
  'Equipment Issued',
] as const;

export function BeneficiaryDetailsModal({
  beneficiary,
  settings,
  language,
  onClose,
}: BeneficiaryDetailsModalProps) {
  const [history, setHistory] = useState<ApplicationHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    if (!beneficiary) return;
    setLoadingHistory(true);
    fetchBeneficiaryHistory(beneficiary.id)
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, [beneficiary?.id]);

  if (!beneficiary) return null;

  const currentIdx = TIMELINE_STEPS.indexOf(
    beneficiary.status as (typeof TIMELINE_STEPS)[number]
  );

  const handleDownloadPdf = async () => {
    await downloadPdfReport(
      {
        reportType: 'individual',
        language,
        settings,
        beneficiaries: [beneficiary],
        equipmentTypes: [],
        transactions: [],
        selectedBeneficiary: beneficiary,
        selectedHistory: history,
      },
      `${beneficiary.serialNo}_${beneficiary.applicantName.replace(/\s+/g, '_')}.pdf`
    );
  };

  const handlePrint = async () => {
    await printPdfReport({
      reportType: 'individual',
      language,
      settings,
      beneficiaries: [beneficiary],
      equipmentTypes: [],
      transactions: [],
      selectedBeneficiary: beneficiary,
      selectedHistory: history,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <p className="text-xs font-mono-tabular text-blue-700 font-semibold">
              {beneficiary.serialNo}
            </p>
            <h3 className="text-lg font-semibold text-slate-900">
              {beneficiary.applicantName}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Details
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              PDF Dossier
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200/60"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Visual Progress Timeline */}
          {beneficiary.status !== 'Rejected' && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Application Progress</p>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {TIMELINE_STEPS.map((step, idx) => {
                  const completed = currentIdx >= idx;
                  return (
                    <div
                      key={step}
                      className={`p-2.5 rounded-lg border text-xs ${
                        completed
                          ? 'bg-blue-50 border-blue-200 text-blue-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-medium">
                        {completed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">{step}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Core Data Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-slate-100 pt-4">
            <div>
              <span className="text-xs text-slate-500 block">GN Division</span>
              <span className="font-medium text-slate-900">{beneficiary.gnDivisionName}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Equipment Requested</span>
              <span className="font-medium text-slate-900">{beneficiary.equipmentName}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Telephone No (TP)</span>
              <span className="font-mono-tabular font-medium text-slate-900">{beneficiary.tpNo}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">NIC Number</span>
              <span className="font-mono-tabular font-medium text-slate-900">
                {beneficiary.nicNo || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Current Status</span>
              <StatusIndicator status={beneficiary.status} />
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Pending Duration</span>
              <span className="font-mono-tabular font-medium text-slate-900">
                {getPendingDays(beneficiary)} days
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-xs text-slate-500 block">Address</span>
              <span className="text-slate-800">{beneficiary.address || '—'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Disability Category</span>
              <span className="text-slate-800">{beneficiary.disabilityCategory || '—'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Remarks</span>
              <span className="text-slate-800">{beneficiary.remarks || '—'}</span>
            </div>
          </div>

          {/* Tracked Dates */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div>
              <span className="text-slate-500 block">Applied Date</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {beneficiary.appliedDate || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Approval Date</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {beneficiary.approvalDate || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Order Date</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {beneficiary.orderDate || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Received Date</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {beneficiary.receivedDate || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Issued Date</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {beneficiary.issuedDate || '—'}
              </span>
            </div>
          </div>

          {/* Signature */}
          <div className="border-t border-slate-100 pt-4">
            <span className="text-xs text-slate-500 block mb-1.5">
              Signature ({beneficiary.signatureStatus})
            </span>
            {beneficiary.signatureDataUrl ? (
              <img
                src={beneficiary.signatureDataUrl}
                alt="Beneficiary Signature"
                referrerPolicy="no-referrer"
                className="h-16 border border-slate-200 rounded bg-white p-1"
              />
            ) : (
              <p className="text-xs text-slate-500">No digital signature image recorded.</p>
            )}
          </div>

          {/* Audit History */}
          <div className="border-t border-slate-100 pt-4 space-y-2">
            <h4 className="text-xs font-semibold text-slate-600">Application Milestone History</h4>
            {loadingHistory ? (
              <p className="text-xs text-slate-500">Loading history...</p>
            ) : history.length === 0 ? (
              <p className="text-xs text-slate-500">No detailed history entries recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-4 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{item.status}</span>
                      <p className="text-slate-600 mt-0.5">{item.note}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono-tabular text-slate-700 block">
                        {item.eventDate || '—'}
                      </span>
                      <span className="text-slate-500">{item.updatedByName}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
