import React, { useMemo, useState } from 'react';
import { PackageOpen, FileDown, AlertCircle } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { recordEquipmentIssued } from '../services/firestoreService';
import { downloadPdfReport } from '../services/pdfReportService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { todayIso } from '../utils/dateAndValidation';
import type { Language, SignatureStatus } from '../types';
import type { Translations } from '../i18n/translations';
import { SignaturePadControl } from '../components/SignaturePadModal';

export function EquipmentIssuedView({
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
  const [issuedDate, setIssuedDate] = useState(todayIso());
  const [quantity, setQuantity] = useState(1);
  const [signatureConfirmed, setSignatureConfirmed] = useState(false);
  const [sigStatus, setSigStatus] = useState<SignatureStatus>('Signed');
  const [sigDataUrl, setSigDataUrl] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const issuableApplicants = useMemo(() => {
    return beneficiaries.filter(
      (b) => b.status !== 'Equipment Issued' && b.status !== 'Rejected'
    );
  }, [beneficiaries]);

  const selectedBeneficiary = useMemo(
    () => beneficiaries.find((b) => b.id === beneficiaryId) || null,
    [beneficiaries, beneficiaryId]
  );

  const selectedEquipment = useMemo(
    () =>
      selectedBeneficiary
        ? equipmentTypes.find((e) => e.id === selectedBeneficiary.equipmentId) || null
        : null,
    [equipmentTypes, selectedBeneficiary]
  );

  const issuedHistory = useMemo(
    () => transactions.filter((tx) => tx.type === 'issued'),
    [transactions]
  );

  const insufficientStock = Boolean(
    selectedEquipment && selectedEquipment.availableStock < quantity
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBeneficiary || !selectedEquipment) {
      onNotify('error', 'Please select a beneficiary awaiting equipment distribution.');
      return;
    }
    if (selectedEquipment.availableStock < quantity) {
      onNotify(
        'error',
        `Cannot issue ${quantity} × ${selectedEquipment.nameEn}. Available stock is ${selectedEquipment.availableStock}.`
      );
      return;
    }
    if (!signatureConfirmed) {
      onNotify('error', 'Please confirm beneficiary signature before issuing equipment.');
      return;
    }

    setSubmitting(true);
    try {
      await recordEquipmentIssued({
        equipmentId: selectedEquipment.id,
        equipmentName: selectedEquipment.nameEn,
        beneficiary: selectedBeneficiary,
        issuedDate,
        quantity,
        signatureConfirmed: true,
        signatureDataUrl: sigDataUrl,
        remarks,
      });
      onNotify(
        'success',
        `Issued ${selectedEquipment.nameEn} to ${selectedBeneficiary.applicantName}. Stock and status updated.`
      );
      setBeneficiaryId('');
      setQuantity(1);
      setSignatureConfirmed(false);
      setSigDataUrl('');
      setRemarks('');
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadIssuedPdf = async () => {
    const issuedApps = beneficiaries.filter(
      (b) => b.status === 'Equipment Issued' || Boolean(b.issuedDate)
    );
    await downloadPdfReport({
      reportType: 'issued',
      language,
      settings,
      beneficiaries: issuedApps,
      equipmentTypes,
      transactions,
      filterLabel: `${issuedApps.length} Issued Records`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.issued}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Distribute assistive equipment to beneficiaries with stock validation and signature confirmation.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadIssuedPdf}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <FileDown className="w-4 h-4" />
          Download Issued List PDF
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-slate-900">Confirm Equipment Handover</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.fields.applicantName} *
            </label>
            <select
              required
              value={beneficiaryId}
              onChange={(e) => setBeneficiaryId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="">-- Select Applicant --</option>
              {issuableApplicants.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.serialNo} · {b.applicantName} ({b.equipmentName})
                </option>
              ))}
            </select>
          </div>

          {selectedBeneficiary && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">GN Division:</span>
                <span className="font-medium text-slate-900">
                  {selectedBeneficiary.gnDivisionName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Equipment:</span>
                <span className="font-medium text-slate-900">
                  {selectedBeneficiary.equipmentName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Available Stock:</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    insufficientStock ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {selectedEquipment?.availableStock ?? 0} units
                </span>
              </div>
            </div>
          )}

          {insufficientStock && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Insufficient stock available. Please record stock delivery under Equipment Received before issuing.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.fields.issuedDate} *
              </label>
              <input
                type="date"
                required
                value={issuedDate}
                onChange={(e) => setIssuedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantity Issued *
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

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={signatureConfirmed}
                onChange={(e) => setSignatureConfirmed(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700"
              />
              Beneficiary / Authorized Guardian Signature Confirmed *
            </label>
            <SignaturePadControl
              signatureStatus={sigStatus}
              signatureDataUrl={sigDataUrl}
              onChange={(st, url) => {
                setSigStatus(st);
                setSigDataUrl(url);
                if (url) setSignatureConfirmed(true);
              }}
              onError={(msg) => onNotify('error', msg)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.fields.remarks}
            </label>
            <input
              type="text"
              maxLength={500}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Handover notes or witness details"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || insufficientStock || !selectedBeneficiary}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50"
          >
            <PackageOpen className="w-4 h-4" />
            {submitting ? 'Confirming Handover...' : 'Confirm Equipment Issued'}
          </button>
        </form>

        {/* Permanent Issue Ledger */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Equipment Issue Ledger ({issuedHistory.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Issued Date</th>
                  <th className="py-2.5 px-4">Applicant Name</th>
                  <th className="py-2.5 px-4">GN Division</th>
                  <th className="py-2.5 px-4">Equipment</th>
                  <th className="py-2.5 px-4 text-right">Qty</th>
                  <th className="py-2.5 px-4">Signature</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issuedHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No equipment distribution transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  issuedHistory.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono-tabular text-xs">
                        {tx.transactionDate}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{tx.applicantName}</td>
                      <td className="py-2.5 px-4 text-slate-600">{tx.gnDivisionName}</td>
                      <td className="py-2.5 px-4 text-slate-700">{tx.equipmentName}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-emerald-700">
                        -{tx.quantity}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-emerald-700 font-medium">
                        {tx.signatureConfirmed ? 'Confirmed' : 'Pending'}
                      </td>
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
