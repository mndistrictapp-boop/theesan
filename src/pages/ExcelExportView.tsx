import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, Upload, CheckCircle2 } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  exportBeneficiariesToExcel,
  exportEquipmentStockToExcel,
  parseExcelImportFile,
  type ParsedImportRow,
} from '../services/excelService';
import {
  createEquipmentType,
  createGNDivision,
  registerBeneficiary,
} from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { APPLICATION_STATUSES } from '../types';
import type { Translations } from '../i18n/translations';

export function ExcelExportView({
  t,
  onNotify,
}: {
  t: Translations;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { beneficiaries, gnDivisions, equipmentTypes, settings } = useFirebase();

  const [divisionId, setDivisionId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [previewRows, setPreviewRows] = useState<ParsedImportRow[]>([]);
  const [importing, setImporting] = useState(false);

  const exportSubset = useMemo(() => {
    return beneficiaries.filter((b) => {
      if (divisionId && b.gnDivisionId !== divisionId) return false;
      if (statusFilter && b.status !== statusFilter) return false;
      return true;
    });
  }, [beneficiaries, divisionId, statusFilter]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseExcelImportFile(file);
      if (parsed.length === 0) {
        onNotify(
          'error',
          'No valid rows found. Ensure columns include Applicant Name, GN Division, and Equipment Name.'
        );
      } else {
        setPreviewRows(parsed);
        onNotify('info', `Parsed ${parsed.length} rows ready for import.`);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to read Excel file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (previewRows.length === 0) return;
    setImporting(true);
    try {
      const divCache = new Map(gnDivisions.map((d) => [d.nameEn.toLowerCase(), d]));
      const eqCache = new Map(equipmentTypes.map((e) => [e.nameEn.toLowerCase(), e]));

      let importedCount = 0;
      let nextSeq = settings.nextSerialNumber || 1;

      for (const row of previewRows) {
        let div = divCache.get(row.gnDivisionName.toLowerCase());
        if (!div) {
          const newId = await createGNDivision({
            nameEn: row.gnDivisionName,
            nameTa: '',
            code: '',
            gnOfficerName: '',
          });
          div = {
            id: newId,
            nameEn: row.gnDivisionName,
            nameTa: '',
            code: '',
            gnOfficerName: '',
            createdBy: '',
          };
          divCache.set(row.gnDivisionName.toLowerCase(), div);
        }

        let eq = eqCache.get(row.equipmentName.toLowerCase());
        if (!eq) {
          const newId = await createEquipmentType({
            nameEn: row.equipmentName,
            nameTa: '',
            category: 'Mobility Aid',
          });
          eq = {
            id: newId,
            nameEn: row.equipmentName,
            nameTa: '',
            category: 'Mobility Aid',
            totalReceived: 0,
            totalIssued: 0,
            availableStock: 0,
            remarks: '',
            createdBy: '',
          };
          eqCache.set(row.equipmentName.toLowerCase(), eq);
        }

        await registerBeneficiary(
          {
            applicantName: row.applicantName,
            gnDivisionId: div.id,
            gnDivisionName: div.nameEn,
            equipmentId: eq.id,
            equipmentName: eq.nameEn,
            appliedDate: row.appliedDate,
            tpNo: row.tpNo,
            nicNo: row.nicNo,
            address: row.address,
            disabilityCategory: row.disabilityCategory,
            remarks: row.remarks,
            status: row.status,
            approvalDate: '',
            orderDate: '',
            receivedDate: row.receivedDate,
            issuedDate: row.issuedDate,
            signatureStatus: row.issuedDate ? 'Signed' : 'Pending',
            signatureDataUrl: '',
          },
          { ...settings, nextSerialNumber: nextSeq }
        );
        nextSeq++;
        importedCount++;
      }

      onNotify('success', `Successfully imported ${importedCount} beneficiary records.`);
      setPreviewRows([]);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{t.nav.excel}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Export register data or equipment stock to Excel (.xlsx) and bulk-import spreadsheets.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Export Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
            <h2 className="text-base font-semibold text-slate-900">Export to Excel (.xlsx)</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Filter by GN Division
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Filter by Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">All Statuses</option>
                {APPLICATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t.statuses[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={exportSubset.length === 0}
              onClick={() => {
                exportBeneficiariesToExcel(exportSubset);
                onNotify('success', `Exported ${exportSubset.length} beneficiary records to Excel.`);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export Beneficiaries ({exportSubset.length})
            </button>

            <button
              type="button"
              disabled={equipmentTypes.length === 0}
              onClick={() => {
                exportEquipmentStockToExcel(equipmentTypes);
                onNotify('success', 'Exported equipment stock ledger to Excel.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export Stock Ledger ({equipmentTypes.length})
            </button>
          </div>
        </div>

        {/* Import Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">Import from Excel / CSV</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Upload an <code>.xlsx</code> or <code>.csv</code> spreadsheet containing columns:{' '}
            <strong>Applicant Name</strong>, <strong>GN Division</strong>,{' '}
            <strong>Equipment Name</strong>, <strong>Applied Date</strong>, and{' '}
            <strong>TP No</strong>. Missing GN Divisions or Equipment Types are created automatically.
          </p>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer">
            <Upload className="w-4 h-4" />
            Select Excel / CSV File
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Import Preview */}
      {previewRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">
              Import Preview ({previewRows.length} rows ready)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewRows([])}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                {importing ? 'Importing to Firestore...' : `Import ${previewRows.length} Records`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-3">Applicant Name</th>
                  <th className="py-2 px-3">GN Division</th>
                  <th className="py-2 px-3">Equipment</th>
                  <th className="py-2 px-3">Applied Date</th>
                  <th className="py-2 px-3">TP No</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((r, i) => (
                  <tr key={i}>
                    <td className="py-2 px-3 font-medium">{r.applicantName}</td>
                    <td className="py-2 px-3">{r.gnDivisionName}</td>
                    <td className="py-2 px-3">{r.equipmentName}</td>
                    <td className="py-2 px-3 font-mono-tabular">{r.appliedDate}</td>
                    <td className="py-2 px-3 font-mono-tabular">{r.tpNo}</td>
                    <td className="py-2 px-3">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
