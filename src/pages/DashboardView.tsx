import { useMemo, useState } from 'react';
import {
  Users,
  ClipboardList,
  Clock,
  CheckCircle2,
  PackageCheck,
  PackageOpen,
  Hourglass,
  AlertTriangle,
  ArrowRight,
  Database,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { seedStandardCatalogData } from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import { getPendingDays, isLongPending, isPendingStatus } from '../utils/dateAndValidation';
import { APPLICATION_STATUSES, type Beneficiary, type NavSection } from '../types';
import type { Translations } from '../i18n/translations';
import { StatusIndicator } from '../components/StatusIndicator';

interface DashboardViewProps {
  t: Translations;
  onNavigate: (section: NavSection) => void;
  onViewBeneficiary: (b: Beneficiary) => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export function DashboardView({
  t,
  onNavigate,
  onViewBeneficiary,
  onNotify,
}: DashboardViewProps) {
  const {
    beneficiaries,
    equipmentTypes,
    gnDivisions,
    settings,
    dataLoading,
  } = useFirebase();

  const [seeding, setSeeding] = useState(false);
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  const stats = useMemo(() => {
    // Unique registered beneficiaries by NIC (if present) or normalized Name+TP
    const uniquePeople = new Set(
      beneficiaries.map((b) =>
        b.nicNo.trim()
          ? `NIC:${b.nicNo.trim().toUpperCase()}`
          : `NT:${b.applicantName.trim().toLowerCase()}|${b.tpNo.replace(/\D/g, '')}`
      )
    );

    const totalApplications = beneficiaries.length;
    const pendingApplications = beneficiaries.filter((b) => isPendingStatus(b.status)).length;
    const approvedApplications = beneficiaries.filter((b) =>
      ['Approved', 'Equipment Ordered', 'Equipment Received', 'Equipment Issued'].includes(b.status)
    ).length;

    const equipmentReceivedApps = beneficiaries.filter(
      (b) => b.status === 'Equipment Received' || b.status === 'Equipment Issued' || Boolean(b.receivedDate)
    ).length;
    const totalStockReceived = equipmentTypes.reduce((acc, e) => acc + (e.totalReceived || 0), 0);
    const equipmentReceivedCount = Math.max(equipmentReceivedApps, totalStockReceived);

    const equipmentIssuedApps = beneficiaries.filter(
      (b) => b.status === 'Equipment Issued' || Boolean(b.issuedDate)
    ).length;
    const totalStockIssued = equipmentTypes.reduce((acc, e) => acc + (e.totalIssued || 0), 0);
    const equipmentIssuedCount = Math.max(equipmentIssuedApps, totalStockIssued);

    const notYetIssuedCount = beneficiaries.filter(
      (b) => b.status !== 'Equipment Issued' && b.status !== 'Rejected'
    ).length;

    return {
      totalBeneficiaries: uniquePeople.size,
      totalApplications,
      pendingApplications,
      approvedApplications,
      equipmentReceived: equipmentReceivedCount,
      equipmentIssued: equipmentIssuedCount,
      equipmentNotYetIssued: notYetIssuedCount,
    };
  }, [beneficiaries, equipmentTypes]);

  const byDivisionData = useMemo(() => {
    const counts = new Map<string, number>();
    beneficiaries.forEach((b) => {
      counts.set(b.gnDivisionName, (counts.get(b.gnDivisionName) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [beneficiaries]);

  const byEquipmentData = useMemo(() => {
    const counts = new Map<string, number>();
    beneficiaries.forEach((b) => {
      counts.set(b.equipmentName, (counts.get(b.equipmentName) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
  }, [beneficiaries]);

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { applied: number; received: number; issued: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      map.set(key, { applied: 0, received: 0, issued: 0 });
    }
    beneficiaries.forEach((b) => {
      const am = b.appliedDate?.slice(0, 7);
      if (am && map.has(am)) map.get(am)!.applied++;
      const rm = b.receivedDate?.slice(0, 7);
      if (rm && map.has(rm)) map.get(rm)!.received++;
      const im = b.issuedDate?.slice(0, 7);
      if (im && map.has(im)) map.get(im)!.issued++;
    });
    return Array.from(map.entries()).map(([month, vals]) => ({
      month,
      label: month.slice(2),
      ...vals,
    }));
  }, [beneficiaries]);

  const statusBreakdown = useMemo(() => {
    return APPLICATION_STATUSES.map((status) => ({
      status,
      count: beneficiaries.filter((b) => b.status === status).length,
    }));
  }, [beneficiaries]);

  const longPendingList = useMemo(() => {
    return beneficiaries
      .filter((b) => isLongPending(b, settings.longPendingDaysThreshold || 60))
      .sort((a, b) => getPendingDays(b) - getPendingDays(a))
      .slice(0, 6);
  }, [beneficiaries, settings.longPendingDaysThreshold]);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const res = await seedStandardCatalogData();
      onNotify(
        'success',
        `Initialized ${res.divisionsAdded} GN Divisions and ${res.equipmentAdded} standard equipment types.`
      );
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  };

  const kpis = [
    {
      label: t.dashboard.totalBeneficiaries,
      value: stats.totalBeneficiaries,
      icon: Users,
      tone: 'text-blue-700 bg-blue-50',
      action: () => onNavigate('records'),
    },
    {
      label: t.dashboard.totalApplications,
      value: stats.totalApplications,
      icon: ClipboardList,
      tone: 'text-slate-700 bg-slate-100',
      action: () => onNavigate('records'),
    },
    {
      label: t.dashboard.pendingApplications,
      value: stats.pendingApplications,
      icon: Clock,
      tone: 'text-amber-700 bg-amber-50',
      action: () => onNavigate('pending'),
    },
    {
      label: t.dashboard.approvedApplications,
      value: stats.approvedApplications,
      icon: CheckCircle2,
      tone: 'text-blue-700 bg-blue-50',
      action: () => onNavigate('tracking'),
    },
    {
      label: t.dashboard.equipmentReceived,
      value: stats.equipmentReceived,
      icon: PackageCheck,
      tone: 'text-sky-700 bg-sky-50',
      action: () => onNavigate('received'),
    },
    {
      label: t.dashboard.equipmentIssued,
      value: stats.equipmentIssued,
      icon: PackageOpen,
      tone: 'text-emerald-700 bg-emerald-50',
      action: () => onNavigate('issued'),
    },
    {
      label: t.dashboard.equipmentNotYetIssued,
      value: stats.equipmentNotYetIssued,
      icon: Hourglass,
      tone: 'text-red-700 bg-red-50',
      action: () => onNavigate('pending'),
    },
  ];

  const maxDivCount = Math.max(1, ...byDivisionData.map((d) => d.count));
  const maxEqCount = Math.max(1, ...byEquipmentData.map((d) => d.count));
  const maxMonthlyVal = Math.max(
    1,
    ...monthlySeries.flatMap((m) => [m.applied, m.received, m.issued])
  );
  const totalStatusCount = Math.max(1, beneficiaries.length);

  return (
    <div className="space-y-6">
      {/* Header & Quick Setup Banner when catalog is empty */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.dashboard.title}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{t.dashboard.subtitle}</p>
        </div>
        <div className="flex items-center gap-2.5">
          {(gnDivisions.length < 36 || equipmentTypes.length === 0) && !dataLoading && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedCatalog}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Syncing...' : 'Load 36 Manthai West GN Divisions & Equipment'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('registration')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.registration}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 7 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.action}
              className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-300 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`p-2 rounded-lg ${kpi.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="text-2xl font-semibold text-slate-900 font-mono-tabular">
                  {dataLoading ? '—' : kpi.value}
                </div>
                <div className="text-xs text-slate-600 mt-1 leading-snug">{kpi.label}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts Row 1: Applications by GN Division & Equipment Types Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              {t.dashboard.charts.byDivision}
            </h2>
            <span className="text-xs text-slate-500 font-mono-tabular">
              {byDivisionData.length} divisions
            </span>
          </div>
          {byDivisionData.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Register beneficiary applications to view GN Division distribution.
            </p>
          ) : (
            <div className="space-y-3">
              {byDivisionData.map((d) => {
                const pct = Math.round((d.count / maxDivCount) * 100);
                return (
                  <div
                    key={d.name}
                    onMouseEnter={() => setHoveredBar(`div-${d.name}`)}
                    onMouseLeave={() => setHoveredBar(null)}
                    className="space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 truncate max-w-[75%]">
                        {d.name}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {d.count}
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded overflow-hidden">
                      <div
                        className={`h-full rounded transition-all duration-200 ${
                          hoveredBar === `div-${d.name}` ? 'bg-blue-800' : 'bg-blue-600'
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              {t.dashboard.charts.equipmentDist}
            </h2>
            <span className="text-xs text-slate-500 font-mono-tabular">
              {byEquipmentData.length} types
            </span>
          </div>
          {byEquipmentData.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No equipment requests logged yet.
            </p>
          ) : (
            <div className="space-y-3">
              {byEquipmentData.map((item) => {
                const pct = Math.round((item.count / maxEqCount) * 100);
                return (
                  <div
                    key={item.name}
                    onMouseEnter={() => setHoveredBar(`eq-${item.name}`)}
                    onMouseLeave={() => setHoveredBar(null)}
                    className="space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 truncate max-w-[75%]">
                        {item.name}
                      </span>
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded overflow-hidden">
                      <div
                        className={`h-full rounded transition-all duration-200 ${
                          hoveredBar === `eq-${item.name}` ? 'bg-sky-700' : 'bg-sky-500'
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2: Monthly Applications, Monthly Distribution, Status Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Applications SVG Column Chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            {t.dashboard.charts.monthlyApps}
          </h2>
          <svg viewBox="0 0 320 150" className="w-full h-40 overflow-visible">
            <line x1="28" y1="120" x2="310" y2="120" stroke="#e2e8f0" strokeWidth="1" />
            {monthlySeries.map((m, idx) => {
              const barH = Math.round((m.applied / maxMonthlyVal) * 95);
              const x = 36 + idx * 46;
              const y = 120 - barH;
              return (
                <g key={m.month}>
                  <rect
                    x={x}
                    y={y}
                    width="24"
                    height={Math.max(2, barH)}
                    rx="3"
                    fill="#1d4ed8"
                  >
                    <title>{`${m.month}: ${m.applied} applications`}</title>
                  </rect>
                  <text
                    x={x + 12}
                    y={y - 5}
                    textAnchor="middle"
                    className="fill-slate-700 text-[10px] font-mono"
                  >
                    {m.applied}
                  </text>
                  <text
                    x={x + 12}
                    y={136}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {m.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Monthly Equipment Distribution (Received vs Issued) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              {t.dashboard.charts.monthlyDist}
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-sky-500 inline-block rounded-xs" />
                Received
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-emerald-600 inline-block rounded-xs" />
                Issued
              </span>
            </div>
          </div>
          <svg viewBox="0 0 320 150" className="w-full h-40 overflow-visible">
            <line x1="28" y1="120" x2="310" y2="120" stroke="#e2e8f0" strokeWidth="1" />
            {monthlySeries.map((m, idx) => {
              const recH = Math.round((m.received / maxMonthlyVal) * 95);
              const issH = Math.round((m.issued / maxMonthlyVal) * 95);
              const x = 34 + idx * 46;
              return (
                <g key={m.month}>
                  <rect
                    x={x}
                    y={120 - recH}
                    width="12"
                    height={Math.max(2, recH)}
                    rx="2"
                    fill="#0ea5e9"
                  >
                    <title>{`${m.month} Received: ${m.received}`}</title>
                  </rect>
                  <rect
                    x={x + 14}
                    y={120 - issH}
                    width="12"
                    height={Math.max(2, issH)}
                    rx="2"
                    fill="#059669"
                  >
                    <title>{`${m.month} Issued: ${m.issued}`}</title>
                  </rect>
                  <text
                    x={x + 13}
                    y={136}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {m.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Application Status Overview */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            {t.dashboard.charts.statusOverview}
          </h2>
          <div className="space-y-2.5">
            {statusBreakdown.map((item) => {
              const pct = Math.round((item.count / totalStatusCount) * 100);
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <StatusIndicator status={item.status} label={t.statuses[item.status]} />
                    <span className="font-mono-tabular text-slate-700 font-medium">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded"
                      style={{ width: `${item.count > 0 ? Math.max(3, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Long Pending Alerts */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              {t.dashboard.longPendingTitle} (&ge; {settings.longPendingDaysThreshold} days)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pending')}
            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            View All Pending
          </button>
        </div>

        {longPendingList.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 text-center">{t.dashboard.longPendingEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">{t.fields.sNo}</th>
                  <th className="py-2.5 px-4">{t.fields.applicantName}</th>
                  <th className="py-2.5 px-4">{t.fields.gnDivision}</th>
                  <th className="py-2.5 px-4">{t.fields.equipmentName}</th>
                  <th className="py-2.5 px-4">{t.fields.appliedDate}</th>
                  <th className="py-2.5 px-4 text-right">{t.fields.daysPending}</th>
                  <th className="py-2.5 px-4">{t.fields.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {longPendingList.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => onViewBeneficiary(b)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono-tabular text-xs text-blue-700 font-medium">
                      {b.serialNo}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{b.applicantName}</td>
                    <td className="py-2.5 px-4 text-slate-600">{b.gnDivisionName}</td>
                    <td className="py-2.5 px-4 text-slate-700">{b.equipmentName}</td>
                    <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                      {b.appliedDate}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tabular text-right font-semibold text-red-700">
                      {getPendingDays(b)} d
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusIndicator status={b.status} label={t.statuses[b.status]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
