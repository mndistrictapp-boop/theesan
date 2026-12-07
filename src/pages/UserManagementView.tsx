import { useState } from 'react';
import { ShieldCheck, ShieldAlert, History } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { updateUserRoleAndStatus } from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import type { UserProfile, UserRole } from '../types';
import type { Translations } from '../i18n/translations';

export function UserManagementView({
  t,
  onNotify,
}: {
  t: Translations;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { isAdmin, usersList, auditLogs, userProfile } = useFirebase();
  const [savingUid, setSavingUid] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900">Administrator Access Required</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          User role assignment and system audit logs are restricted to Divisional Secretariat Administrators.
        </p>
      </div>
    );
  }

  const handleToggleRole = async (u: UserProfile, nextRole: UserRole) => {
    setSavingUid(u.uid);
    try {
      await updateUserRoleAndStatus(u, nextRole, u.active, u.designation, u.division);
      onNotify('success', `Updated ${u.displayName} role to ${nextRole}.`);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSavingUid(null);
    }
  };

  const handleToggleActive = async (u: UserProfile) => {
    if (u.uid === userProfile?.uid) {
      onNotify('error', 'You cannot deactivate your own active administrator account.');
      return;
    }
    setSavingUid(u.uid);
    try {
      await updateUserRoleAndStatus(u, u.role, !u.active, u.designation, u.division);
      onNotify('success', `${!u.active ? 'Activated' : 'Deactivated'} ${u.displayName}.`);
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSavingUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{t.nav.users}</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage staff role permissions (Administrator vs. Officer) and inspect system audit logs.
        </p>
      </div>

      {/* Staff Accounts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Authorized Staff Accounts ({usersList.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Staff Name</th>
                <th className="py-2.5 px-4">Email</th>
                <th className="py-2.5 px-4">Designation</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Access Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usersList.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{u.displayName}</td>
                  <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                    {u.email}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{u.designation}</td>
                  <td className="py-2.5 px-4">
                    <select
                      disabled={savingUid === u.uid || u.uid === userProfile?.uid}
                      value={u.role}
                      onChange={(e) => handleToggleRole(u, e.target.value as UserRole)}
                      className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md disabled:bg-slate-100"
                    >
                      <option value="officer">{t.roleOfficer}</option>
                      <option value="admin">{t.roleAdmin}</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      disabled={savingUid === u.uid || u.uid === userProfile?.uid}
                      onClick={() => handleToggleActive(u)}
                      className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors disabled:opacity-50 ${
                        u.active
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-red-50 text-red-800 border-red-200 hover:bg-red-100'
                      }`}
                    >
                      {u.active ? 'Active' : 'Suspended'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Recent System Audit Logs ({auditLogs.length})
          </h2>
        </div>

        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Summary</th>
                <th className="py-2.5 px-4">Performed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-slate-500">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 px-4 font-mono-tabular font-semibold text-blue-700 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2 px-4 text-slate-800">{log.summary}</td>
                    <td className="py-2 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                      {log.performedByEmail}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
