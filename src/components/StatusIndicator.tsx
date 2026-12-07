import {
  CheckCircle2,
  Clock,
  FileCheck2,
  PackageCheck,
  ShoppingCart,
  XCircle,
  SearchCheck,
} from 'lucide-react';
import type { ApplicationStatus } from '../types';

export function StatusIndicator({
  status,
  label,
}: {
  status: ApplicationStatus;
  label?: string;
}) {
  const display = label || status;

  switch (status) {
    case 'Applied':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
          <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>{display}</span>
        </span>
      );
    case 'Under Review':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <SearchCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{display}</span>
        </span>
      );
    case 'Approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
          <FileCheck2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{display}</span>
        </span>
      );
    case 'Equipment Ordered':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700">
          <ShoppingCart className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>{display}</span>
        </span>
      );
    case 'Equipment Received':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700">
          <PackageCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span>{display}</span>
        </span>
      );
    case 'Equipment Issued':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{display}</span>
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
          <span>{display}</span>
        </span>
      );
  }
}
