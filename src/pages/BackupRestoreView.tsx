import React, { useState } from 'react';
import { HardDriveDownload, UploadCloud, ShieldAlert } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  restoreFromBackup,
  type BackupArchive,
} from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { todayIso } from '../utils/dateAndValidation';
import type { Translations } from '../i18n/translations';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function BackupRestoreView({
  t,
  onNotify,
}: {
  t: Translations;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const {
    user,
    isAdmin,
    gnDivisions,
    equipmentTypes,
    beneficiaries,
    transactions,
    settings,
  } = useFirebase();

  const [pendingArchive, setPendingArchive] = useState<BackupArchive | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleDownloadBackup = () => {
    const payload: BackupArchive = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      exportedBy: user?.email || 'staff',
      settings,
      gnDivisions,
      equipmentTypes,
      beneficiaries,
      equipmentTransactions: transactions,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SS_Backup_${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'Full database JSON backup downloaded.');
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupArchive;
      if (!parsed || !Array.isArray(parsed.gnDivisions) || !Array.isArray(parsed.equipmentTypes)) {
        throw new Error('Invalid backup archive structure.');
      }
      setPendingArchive(parsed);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to parse backup JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingArchive) return;
    setRestoring(true);
    try {
      const res = await restoreFromBackup(pendingArchive);
      onNotify(
        'success',
        `Restored ${res.divisions} divisions, ${res.equipment} equipment types, ${res.beneficiaries} beneficiaries, and ${res.transactions} transactions.`
      );
      setPendingArchive(null);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{t.nav.backup}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Create portable JSON snapshots of the Divisional Secretariat database and restore records safely.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <HardDriveDownload className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-semibold text-slate-900">Export Database Backup</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Downloads a complete JSON archive containing all GN Divisions, Equipment Stock records, Beneficiary Applications, Transactions, and Office Settings.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div>
              <span className="text-slate-500 block">Divisions</span>
              <strong className="font-mono-tabular text-sm text-slate-900">
                {gnDivisions.length}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Equipment</span>
              <strong className="font-mono-tabular text-sm text-slate-900">
                {equipmentTypes.length}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Beneficiaries</span>
              <strong className="font-mono-tabular text-sm text-slate-900">
                {beneficiaries.length}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Transactions</span>
              <strong className="font-mono-tabular text-sm text-slate-900">
                {transactions.length}
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
          >
            <HardDriveDownload className="w-4 h-4" />
            Download Full JSON Backup
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <UploadCloud className="w-5 h-5 text-amber-700" />
            <h2 className="text-base font-semibold text-slate-900">Restore from Backup</h2>
          </div>

          {!isAdmin ? (
            <div className="flex items-start gap-2.5 p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Only Administrators can restore database backups. Contact your Divisional Secretariat Administrator for recovery operations.
              </span>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-600 leading-relaxed">
                Upload a previously exported <code>.json</code> backup file. Records will be validated and restored into Cloud Firestore with referential integrity checks.
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer">
                <UploadCloud className="w-4 h-4" />
                Select Backup JSON File
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        title="Restore Database Backup"
        message={`Restore ${pendingArchive?.gnDivisions.length || 0} GN Divisions, ${
          pendingArchive?.equipmentTypes.length || 0
        } equipment types, and ${pendingArchive?.beneficiaries?.length || 0} beneficiary records from backup exported on ${pendingArchive?.exportedAt?.slice(
          0,
          10
        )}?`}
        confirmLabel="Restore Now"
        destructive={false}
        loading={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingArchive(null)}
      />
    </div>
  );
}
