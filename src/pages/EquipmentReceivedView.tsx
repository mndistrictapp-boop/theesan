import React, { useMemo, useState } from 'react';
import { PackageCheck, FileDown } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { recordEquipmentReceived } from '../services/firestoreService';
import { downloadPdfReport } from '../services/pdfReportService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { todayIso } from '../utils/dateAndValidation';
import type { Language } from '../types';
import type { Translations } from '../i18n/translations';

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
  const [receivedDate, setReceivedDate] = useState(todayIso());
  const [quantity, setQuantity] = useState(1);
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const eligibleApplicants = useMemo(() => {
    return beneficiaries.filter((b) =>
      ['Applied', 'Under Review', 'Approved', 'Equipment Ordered'].includes(b.status)
    );
  }, [beneficiaries]);

  const receivedHistory = useMemo(
    () => transactions.filter((tx) => tx.type === 'received'),
    [transactions]
  );

  const handleSelectApplicant = (id: string) => {
    setBeneficiaryId(id);
    const found = beneficiaries.find((b) => b.id === id);
    if (found) {
      setEquipmentId(found.equipmentId);
      setQuantity(1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const eq = equipmentTypes.find((item) => item.id === equipmentId);
    if (!eq) {
      onNotify('error', 'Please select an equipment type.');
      return;
    }
    const linkedApplicant = beneficiaryId
      ? beneficiaries.find((b) => b.id === beneficiaryId) || null
      : null;

    setSubmitting(true);
    try {
      await recordEquipmentReceived({
        equipmentId: eq.id,
        equipmentName: eq.nameEn,
        beneficiary: linkedApplicant,
        receivedDate,
        quantity,
        remarks,
      });
      onNotify(
        'success',
        `Recorded receipt of ${quantity} × ${eq.nameEn}. Stock balance updated automatically.`
      );
      setBeneficiaryId('');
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
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">-- Central Divisional Stock Delivery --</option>
              {eligibleApplicants.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.serialNo} · {b.applicantName} ({b.equipmentName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.fields.equipmentName} *
            </label>
            <select
              required
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">-- Select Equipment --</option>
              {equipmentTypes.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.nameTa ? `${eq.nameTa} / ` : ''}
                  {eq.nameEn} (Current Stock: {eq.availableStock})
                </option>
              ))}
            </select>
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
