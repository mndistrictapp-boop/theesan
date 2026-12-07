import { useMemo, useState } from 'react';
import {
  Search,
  Eye,
  Edit3,
  Trash2,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { deleteBeneficiary } from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { APPLICATION_STATUSES, type Beneficiary } from '../types';
import type { Translations } from '../i18n/translations';
import { StatusIndicator } from '../components/StatusIndicator';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface AllRecordsViewProps {
  t: Translations;
  onEdit: (b: Beneficiary) => void;
  onViewDetails: (b: Beneficiary) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function AllRecordsView({
  t,
  onEdit,
  onViewDetails,
  onNotify,
}: AllRecordsViewProps) {
  const { beneficiaries, gnDivisions, equipmentTypes, isAdmin, dataLoading } = useFirebase();

  const [searchTerm, setSearchTerm] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'name-asc' | 'name-desc'>(
    'date-desc'
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [deleteTarget, setDeleteTarget] = useState<Beneficiary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = beneficiaries.filter((b) => {
      if (q) {
        const hitName = b.applicantName.toLowerCase().includes(q);
        const hitTp = b.tpNo.toLowerCase().includes(q);
        const hitSerial = b.serialNo.toLowerCase().includes(q);
        if (!hitName && !hitTp && !hitSerial) return false;
      }
      if (divisionFilter && b.gnDivisionId !== divisionFilter) return false;
      if (equipmentFilter && b.equipmentId !== equipmentFilter) return false;
      if (statusFilter && b.status !== statusFilter) return false;
      if (dateFrom && b.appliedDate < dateFrom) return false;
      if (dateTo && b.appliedDate > dateTo) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date-desc') return b.appliedDate.localeCompare(a.appliedDate) || b.serialNumber - a.serialNumber;
      if (sortBy === 'date-asc') return a.appliedDate.localeCompare(b.appliedDate) || a.serialNumber - b.serialNumber;
      if (sortBy === 'name-asc') return a.applicantName.localeCompare(b.applicantName);
      return b.applicantName.localeCompare(a.applicantName);
    });
  }, [
    beneficiaries,
    searchTerm,
    divisionFilter,
    equipmentFilter,
    statusFilter,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const resetAll = () => {
    setSearchTerm('');
    setDivisionFilter('');
    setEquipmentFilter('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBeneficiary(deleteTarget);
      onNotify('success', `Deleted ${deleteTarget.serialNo} (${deleteTarget.applicantName}).`);
      setDeleteTarget(null);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.records}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Official Social Services register with live search, multi-column filtering, and pagination.
          </p>
        </div>
        <span className="text-xs font-mono-tabular font-medium text-slate-600">
          {filtered.length} of {beneficiaries.length} records
        </span>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search Name, TP No, or S.No..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <select
            value={divisionFilter}
            onChange={(e) => {
              setDivisionFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            onChange={(e) => {
              setEquipmentFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Equipment Types</option>
            {equipmentTypes.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.nameEn}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.statuses[s]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span>From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md"
            />
            <span>To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-300 rounded-md"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              <option value="date-desc">Date (Newest First)</option>
              <option value="date-asc">Date (Oldest First)</option>
              <option value="name-asc">Name (A → Z)</option>
              <option value="name-desc">Name (Z → A)</option>
            </select>

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.common.resetFilters}
            </button>
          </div>
        </div>
      </div>

      {/* Exact 11-Column Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.sNo}</th>
                <th className="py-3 px-3 whitespace-nowrap">Name</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.gnDivision}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.equipmentName}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.appliedDate}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.tpNo}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.receivedDate}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.issuedDate}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.signature}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t.fields.status}</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataLoading ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-500">
                    {t.common.loading}
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-500">
                    {t.common.noRecords}
                  </td>
                </tr>
              ) : (
                paginated.map((b) => (
                  <tr key={b.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono-tabular text-xs font-semibold text-blue-700 whitespace-nowrap">
                      {b.serialNo}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 min-w-[150px]">
                      {b.applicantName}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                      {b.gnDivisionName}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      {b.equipmentName}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                      {b.appliedDate}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {b.tpNo}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                      {b.receivedDate || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                      {b.issuedDate || '—'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {b.signatureDataUrl ? (
                        <img
                          src={b.signatureDataUrl}
                          alt="Signature"
                          referrerPolicy="no-referrer"
                          className="h-6 w-16 object-contain border border-slate-200 rounded bg-white"
                        />
                      ) : (
                        <span className="text-xs text-slate-500">{b.signatureStatus}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusIndicator status={b.status} label={t.statuses[b.status]} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewDetails(b)}
                          title={t.common.viewDetails}
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(b)}
                          title={t.common.edit}
                          className="p-1.5 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(b)}
                            title={t.common.delete}
                            className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 bg-white border border-slate-300 rounded"
            >
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-tabular">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 bg-white border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 bg-white border border-slate-300 rounded disabled:opacity-40 hover:bg-slate-100"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Beneficiary Record"
        message={`Permanently delete ${deleteTarget?.serialNo} (${deleteTarget?.applicantName})?`}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
