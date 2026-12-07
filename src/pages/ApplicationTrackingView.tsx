import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Save,
  XCircle,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  fetchBeneficiaryHistory,
  updateApplicationStatus,
} from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { getPendingDays, isLongPending, todayIso } from '../utils/dateAndValidation';
import {
  APPLICATION_STATUSES,
  type ApplicationHistoryEntry,
  type ApplicationStatus,
  type Beneficiary,
} from '../types';
import type { Translations } from '../i18n/translations';
import { StatusIndicator } from '../components/StatusIndicator';

const WORKFLOW_STEPS: ApplicationStatus[] = [
  'Applied',
  'Under Review',
  'Approved',
  'Equipment Ordered',
  'Equipment Received',
  'Equipment Issued',
];

export function ApplicationTrackingView({
  t,
  onNotify,
}: {
  t: Translations;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { beneficiaries, settings, isAdmin } = useFirebase();

  const [queryText, setQueryText] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [history, setHistory] = useState<ApplicationHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Editable status & dates
  const [status, setStatus] = useState<ApplicationStatus>('Applied');
  const [appliedDate, setAppliedDate] = useState('');
  const [approvalDate, setApprovalDate] = useState('');
  const [orderDate, setOrderDate] = useState('');
  const [receivedDate, setReceivedDate] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredList = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return beneficiaries.filter(
      (b) =>
        !q ||
        b.applicantName.toLowerCase().includes(q) ||
        b.serialNo.toLowerCase().includes(q) ||
        b.tpNo.includes(q)
    );
  }, [beneficiaries, queryText]);

  const selected: Beneficiary | null = useMemo(() => {
    if (selectedId) {
      return beneficiaries.find((b) => b.id === selectedId) || null;
    }
    return filteredList[0] || null;
  }, [beneficiaries, filteredList, selectedId]);

  useEffect(() => {
    if (!selected) return;
    setStatus(selected.status);
    setAppliedDate(selected.appliedDate || '');
    setApprovalDate(selected.approvalDate || '');
    setOrderDate(selected.orderDate || '');
    setReceivedDate(selected.receivedDate || '');
    setIssuedDate(selected.issuedDate || '');
    setNote('');

    setLoadingHistory(true);
    fetchBeneficiaryHistory(selected.id)
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false));
  }, [selected?.id, selected?.status, selected?.updatedAt]);

  const handleStatusChange = (next: ApplicationStatus) => {
    setStatus(next);
    const today = todayIso();
    if (next === 'Approved' && !approvalDate) setApprovalDate(today);
    if (next === 'Equipment Ordered' && !orderDate) setOrderDate(today);
    if (next === 'Equipment Received' && !receivedDate) setReceivedDate(today);
    if (next === 'Equipment Issued' && !issuedDate) setIssuedDate(today);
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;

    if (approvalDate && approvalDate < appliedDate) {
      onNotify('error', 'Approval Date cannot be earlier than Application Date.');
      return;
    }
    if (orderDate && orderDate < appliedDate) {
      onNotify('error', 'Order Date cannot be earlier than Application Date.');
      return;
    }
    if (receivedDate && receivedDate < appliedDate) {
      onNotify('error', 'Received Date cannot be earlier than Application Date.');
      return;
    }
    if (issuedDate && receivedDate && issuedDate < receivedDate) {
      onNotify('error', 'Issued Date cannot be earlier than Received Date.');
      return;
    }

    setSaving(true);
    try {
      await updateApplicationStatus(
        selected,
        status,
        { appliedDate, approvalDate, orderDate, receivedDate, issuedDate },
        note
      );
      const updatedHist = await fetchBeneficiaryHistory(selected.id);
      setHistory(updatedHist);
      setNote('');
      onNotify('success', `Updated application workflow for ${selected.serialNo}.`);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const stepIndex = selected ? WORKFLOW_STEPS.indexOf(selected.status) : -1;
  const isTerminalForOfficer = Boolean(selected?.status === 'Equipment Issued' && !isAdmin);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{t.nav.tracking}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Monitor every milestone date, inspect complete history, and update application statuses.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Applicant Selector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-3 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Find applicant by Name, S.No, TP..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="max-h-[560px] overflow-y-auto divide-y divide-slate-100">
            {filteredList.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">{t.common.noRecords}</p>
            ) : (
              filteredList.map((b) => {
                const active = selected?.id === b.id;
                const overdue = isLongPending(b, settings.longPendingDaysThreshold);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedId(b.id)}
                    className={`w-full text-left p-3.5 transition-colors ${
                      active ? 'bg-blue-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-semibold text-blue-700">
                        {b.serialNo}
                      </span>
                      {overdue && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                          <AlertTriangle className="w-3 h-3" />
                          {getPendingDays(b)}d
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-0.5 truncate">
                      {b.applicantName}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1 text-xs text-slate-500">
                      <span className="truncate">{b.equipmentName}</span>
                      <StatusIndicator status={b.status} />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Tracking Details & Workflow Update */}
        <div className="lg:col-span-8 space-y-6">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Select an application from the list to inspect and update its tracking workflow.
            </div>
          ) : (
            <>
              {/* Visual Timeline Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-semibold text-blue-700">
                        {selected.serialNo}
                      </span>
                      <span>·</span>
                      <span>{selected.gnDivisionName}</span>
                      <span>·</span>
                      <span>{selected.equipmentName}</span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 mt-1">
                      {selected.applicantName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <StatusIndicator status={selected.status} label={t.statuses[selected.status]} />
                    {isLongPending(selected, settings.longPendingDaysThreshold) && (
                      <p className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 mt-1 block">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Long Pending ({getPendingDays(selected)} days)
                      </p>
                    )}
                  </div>
                </div>

                {selected.status === 'Rejected' ? (
                  <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>This application was marked as Rejected.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    {WORKFLOW_STEPS.map((step, idx) => {
                      const done = stepIndex >= idx;
                      const dateMap: Record<string, string> = {
                        Applied: selected.appliedDate,
                        'Under Review': '',
                        Approved: selected.approvalDate,
                        'Equipment Ordered': selected.orderDate,
                        'Equipment Received': selected.receivedDate,
                        'Equipment Issued': selected.issuedDate,
                      };
                      return (
                        <div
                          key={step}
                          className={`p-3 rounded-lg border ${
                            done
                              ? 'bg-blue-50 border-blue-200 text-blue-900'
                              : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            {done ? (
                              <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                            ) : (
                              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span className="leading-tight">{step}</span>
                          </div>
                          <p className="font-mono-tabular text-[11px] mt-1.5 opacity-80">
                            {dateMap[step] || (done ? 'Recorded' : 'Pending')}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Status & Date Update Form */}
                <form onSubmit={handleSaveTracking} className="space-y-4 pt-4 border-t border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Update Application Status
                      </label>
                      <select
                        value={status}
                        disabled={isTerminalForOfficer}
                        onChange={(e) => handleStatusChange(e.target.value as ApplicationStatus)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
                      >
                        {APPLICATION_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {t.statuses[s]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t.fields.appliedDate}
                      </label>
                      <input
                        type="date"
                        required
                        disabled={isTerminalForOfficer}
                        value={appliedDate}
                        onChange={(e) => setAppliedDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t.fields.approvalDate}
                      </label>
                      <input
                        type="date"
                        disabled={isTerminalForOfficer}
                        value={approvalDate}
                        onChange={(e) => setApprovalDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t.fields.orderDate}
                      </label>
                      <input
                        type="date"
                        disabled={isTerminalForOfficer}
                        value={orderDate}
                        onChange={(e) => setOrderDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t.fields.receivedDate}
                      </label>
                      <input
                        type="date"
                        disabled={isTerminalForOfficer}
                        value={receivedDate}
                        onChange={(e) => setReceivedDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t.fields.issuedDate}
                      </label>
                      <input
                        type="date"
                        disabled={isTerminalForOfficer}
                        value={issuedDate}
                        onChange={(e) => setIssuedDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tracking Update Remarks / Notes
                    </label>
                    <input
                      type="text"
                      maxLength={400}
                      disabled={isTerminalForOfficer}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g., Approved by Divisional Welfare Committee on..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    {isTerminalForOfficer ? (
                      <p className="text-xs text-slate-500">
                        Issued records are locked for Officers. Only Administrators may amend terminal states.
                      </p>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={saving || isTerminalForOfficer}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Updating...' : 'Save Status Update'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Complete History Table */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Complete Application History</h3>
                {loadingHistory ? (
                  <p className="text-sm text-slate-500">Loading history...</p>
                ) : history.length === 0 ? (
                  <p className="text-sm text-slate-500">No milestone log entries recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                      >
                        <div>
                          <StatusIndicator status={h.status} label={t.statuses[h.status]} />
                          <p className="text-xs text-slate-700 mt-1">{h.note}</p>
                        </div>
                        <div className="text-xs text-slate-500 sm:text-right shrink-0">
                          <span className="font-mono-tabular font-medium text-slate-700 block">
                            {h.eventDate || '—'}
                          </span>
                          <span>{h.updatedByName}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
