import React, { useEffect, useState } from 'react';
import { Save, Database, BookOpen } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  seedStandardCatalogData,
  updateSystemSettings,
} from '../services/firestoreService';
import { extractFriendlyError } from '../firebase/errorHandler';
import type { Language } from '../types';
import type { Translations } from '../i18n/translations';

export function SettingsView({
  t,
  language,
  onChangeLanguage,
  onOpenGuide,
  onNotify,
}: {
  t: Translations;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onOpenGuide: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { settings, isAdmin } = useFirebase();

  const [officeNameEn, setOfficeNameEn] = useState(settings.officeNameEn);
  const [officeNameTa, setOfficeNameTa] = useState(settings.officeNameTa);
  const [districtEn, setDistrictEn] = useState(settings.districtEn);
  const [districtTa, setDistrictTa] = useState(settings.districtTa);
  const [longPendingDaysThreshold, setLongPendingDaysThreshold] = useState(
    settings.longPendingDaysThreshold
  );
  const [serialPrefix, setSerialPrefix] = useState(settings.serialPrefix);
  const [nextSerialNumber, setNextSerialNumber] = useState(settings.nextSerialNumber);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setOfficeNameEn(settings.officeNameEn);
    setOfficeNameTa(settings.officeNameTa);
    setDistrictEn(settings.districtEn);
    setDistrictTa(settings.districtTa);
    setLongPendingDaysThreshold(settings.longPendingDaysThreshold);
    setSerialPrefix(settings.serialPrefix);
    setNextSerialNumber(settings.nextSerialNumber);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSystemSettings({
        officeNameEn,
        officeNameTa,
        districtEn,
        districtTa,
        longPendingDaysThreshold,
        serialPrefix,
        nextSerialNumber,
      });
      onNotify('success', 'Divisional Secretariat settings updated.');
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await seedStandardCatalogData();
      onNotify(
        'success',
        `Added ${res.divisionsAdded} GN Divisions and ${res.equipmentAdded} standard equipment items.`
      );
    } catch (err) {
      onNotify('error', extractFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{t.nav.settings}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure Divisional Secretariat headers for PDF reports, serial numbering, language, and alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-4 h-4" />
          {t.helpGuide}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <h2 className="text-sm font-semibold text-slate-900">
            Divisional Secretariat Office Profile & Numbering
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Office Name (English — Printed on PDF Header)
              </label>
              <input
                type="text"
                required
                disabled={!isAdmin}
                maxLength={200}
                value={officeNameEn}
                onChange={(e) => setOfficeNameEn(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Office Name (Tamil — Printed on PDF Header)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={200}
                value={officeNameTa}
                onChange={(e) => setOfficeNameTa(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                District (English)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={120}
                value={districtEn}
                onChange={(e) => setDistrictEn(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                District (Tamil)
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                maxLength={120}
                value={districtTa}
                onChange={(e) => setDistrictTa(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Long-Pending Alert Threshold (Days)
              </label>
              <input
                type="number"
                min={1}
                max={3650}
                disabled={!isAdmin}
                value={longPendingDaysThreshold}
                onChange={(e) => setLongPendingDaysThreshold(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Serial Prefix
                </label>
                <input
                  type="text"
                  maxLength={20}
                  disabled={!isAdmin}
                  value={serialPrefix}
                  onChange={(e) => setSerialPrefix(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Next Serial #
                </label>
                <input
                  type="number"
                  min={1}
                  disabled={!isAdmin}
                  value={nextSerialNumber}
                  onChange={(e) => setNextSerialNumber(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>
            </div>
          </div>

          {isAdmin ? (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Office Settings'}
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Only Administrators may modify office configuration settings.
            </p>
          )}
        </form>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Interface Language</h2>
            <p className="text-xs text-slate-500">
              Switch application navigation and labels between English and Tamil (தமிழ்).
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                className={`py-2 px-3 text-sm font-medium rounded-lg border ${
                  language === 'en'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('ta')}
                className={`py-2 px-3 text-sm font-medium rounded-lg border ${
                  language === 'ta'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                தமிழ் (Tamil)
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Reference Catalog Helper</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Import all 36 Manthai West Divisional Secretariat GN Divisions (MN/01–MN/36 with Tamil names &amp; GN officer details) and standard assistive equipment categories.
            </p>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 disabled:opacity-50"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Syncing...' : 'Sync 36 Manthai West GN Divisions & Equipment'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
