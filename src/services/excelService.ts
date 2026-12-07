import * as XLSX from 'xlsx';
import type { Beneficiary, EquipmentType, ApplicationStatus } from '../types';
import { APPLICATION_STATUSES } from '../types';
import { todayIso } from '../utils/dateAndValidation';

export function exportBeneficiariesToExcel(
  beneficiaries: Beneficiary[],
  filename = `Beneficiaries_Register_${todayIso()}.xlsx`
): void {
  const rows = beneficiaries.map((b) => ({
    'S.No': b.serialNo,
    'Applicant Name': b.applicantName,
    'GN Division': b.gnDivisionName,
    'Equipment Name': b.equipmentName,
    'Applied Date': b.appliedDate,
    'TP No': b.tpNo,
    'NIC Number': b.nicNo || '',
    Address: b.address || '',
    'Disability Category': b.disabilityCategory || '',
    'Approval Date': b.approvalDate || '',
    'Equipment Order Date': b.orderDate || '',
    'Received Date': b.receivedDate || '',
    'Issued Date': b.issuedDate || '',
    'Signature Status': b.signatureStatus,
    'Application Status': b.status,
    Remarks: b.remarks || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 26 },
    { wch: 24 },
    { wch: 24 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 30 },
    { wch: 22 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 20 },
    { wch: 30 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Beneficiaries');
  XLSX.writeFile(workbook, filename);
}

export function exportEquipmentStockToExcel(
  equipmentTypes: EquipmentType[],
  filename = `Equipment_Stock_${todayIso()}.xlsx`
): void {
  const rows = equipmentTypes.map((eq, idx) => ({
    '#': idx + 1,
    'Equipment Name (EN)': eq.nameEn,
    'Equipment Name (TA)': eq.nameTa,
    Category: eq.category,
    'Total Received': eq.totalReceived,
    'Total Issued': eq.totalIssued,
    'Available Stock': eq.availableStock,
    Remarks: eq.remarks || '',
  }));
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Equipment Stock');
  XLSX.writeFile(workbook, filename);
}

export interface ParsedImportRow {
  applicantName: string;
  gnDivisionName: string;
  equipmentName: string;
  appliedDate: string;
  tpNo: string;
  nicNo: string;
  address: string;
  disabilityCategory: string;
  receivedDate: string;
  issuedDate: string;
  status: ApplicationStatus;
  remarks: string;
}

function normalizeDateCell(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10);
  }
  return '';
}

export async function parseExcelImportFile(file: File): Promise<ParsedImportRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('The uploaded workbook contains no sheets.');

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  return rawRows
    .map((row) => {
      const getCol = (...keys: string[]) => {
        for (const k of keys) {
          const foundKey = Object.keys(row).find(
            (rk) => rk.trim().toLowerCase() === k.toLowerCase()
          );
          if (foundKey && row[foundKey] !== undefined && row[foundKey] !== '') {
            return String(row[foundKey]).trim();
          }
        }
        return '';
      };

      const rawStatus = getCol('Application Status', 'Status');
      const matchedStatus = APPLICATION_STATUSES.find(
        (s) => s.toLowerCase() === rawStatus.toLowerCase()
      ) || 'Applied';

      return {
        applicantName: getCol('Applicant Name', 'Name', 'Beneficiary Name'),
        gnDivisionName: getCol('GN Division', 'Division', 'GN'),
        equipmentName: getCol('Equipment Name', 'Equipment', 'Item'),
        appliedDate: normalizeDateCell(getCol('Applied Date', 'Application Date')) || todayIso(),
        tpNo: getCol('TP No', 'Telephone', 'Phone', 'Contact') || '0000000000',
        nicNo: getCol('NIC Number', 'NIC', 'NIC No'),
        address: getCol('Address'),
        disabilityCategory: getCol('Disability Category', 'Disability'),
        receivedDate: normalizeDateCell(getCol('Received Date')),
        issuedDate: normalizeDateCell(getCol('Issued Date')),
        status: matchedStatus,
        remarks: getCol('Remarks', 'Notes'),
      };
    })
    .filter((r) => r.applicantName && r.gnDivisionName && r.equipmentName);
}
