import { X, BookOpen } from 'lucide-react';

export function HelpGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  const sections = [
    {
      title: '1. Beneficiary Registration & Serial Numbers',
      body: 'Use Beneficiary Registration to log new assistive equipment applications. Unique serial numbers (e.g. SS-2026-0001) are allocated automatically. You can add new GN Divisions or Equipment Types directly from the dropdowns, and capture or upload a beneficiary signature.',
    },
    {
      title: '2. Application Tracking & Pending Alerts',
      body: 'Track every application across all 7 stages (Applied → Under Review → Approved → Equipment Ordered → Equipment Received → Equipment Issued). Applications pending beyond the configured threshold (default 60 days) are automatically flagged in the Dashboard and Pending Applications page.',
    },
    {
      title: '3. Equipment Stock & Distribution Control',
      body: 'Register stock deliveries under Equipment Received and confirm beneficiary handovers under Equipment Issued. The system prevents issuing equipment when available stock is zero and updates both stock balances and application status atomically.',
    },
    {
      title: '4. Official A4 Landscape PDF Reports (English & Tamil)',
      body: 'Open PDF Reports to generate government-register A4 Landscape PDFs with embedded Noto Sans Tamil Unicode support, repeated headers, page numbers, and authorized officer signature blocks. Both direct PDF download and print are supported.',
    },
    {
      title: '5. Excel Export, Import & Backup',
      body: 'Export filtered register tables to Excel (.xlsx), bulk-import historical sheets, and download complete JSON backups from Backup & Restore. Administrators can manage officer roles and audit logs under User Management.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-semibold text-slate-900">
              Social Services Officer User Guide
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {sections.map((s) => (
            <div key={s.title} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
              <h4 className="text-sm font-semibold text-slate-900">{s.title}</h4>
              <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
        <div className="flex justify-end px-6 py-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
}
