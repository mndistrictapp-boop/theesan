import { FIELD_LIMITS, type Beneficiary, type ApplicationStatus } from '../types';

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function clampStr(val: string | undefined | null, max: number): string {
  if (!val) return '';
  return val.trim().slice(0, max);
}

export function daysBetween(startIso: string, endIso?: string): number {
  if (!startIso || !/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return 0;
  const start = new Date(`${startIso}T00:00:00`);
  const end = endIso && /^\d{4}-\d{2}-\d{2}$/.test(endIso)
    ? new Date(`${endIso}T00:00:00`)
    : new Date(`${todayIso()}T00:00:00`);
  const diffMs = end.getTime() - start.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function isPendingStatus(status: ApplicationStatus): boolean {
  return status !== 'Equipment Issued' && status !== 'Rejected';
}

export function getPendingDays(b: Beneficiary): number {
  if (!isPendingStatus(b.status)) return 0;
  return daysBetween(b.appliedDate);
}

export function isLongPending(b: Beneficiary, thresholdDays: number): boolean {
  return isPendingStatus(b.status) && getPendingDays(b) >= thresholdDays;
}

export interface BeneficiaryValidationInput {
  applicantName: string;
  gnDivisionId: string;
  equipmentId: string;
  appliedDate: string;
  tpNo: string;
  nicNo: string;
  receivedDate: string;
  issuedDate: string;
  approvalDate: string;
  orderDate: string;
  status: ApplicationStatus;
}

export function validateBeneficiaryForm(
  input: BeneficiaryValidationInput,
  existing: Beneficiary[],
  editingId?: string
): string | null {
  const name = input.applicantName.trim();
  if (!name) return 'Applicant Name is required.';
  if (name.length > FIELD_LIMITS.NAME_MAX) {
    return `Applicant Name must be under ${FIELD_LIMITS.NAME_MAX} characters.`;
  }
  if (!input.gnDivisionId) return 'Please select a GN Division.';
  if (!input.equipmentId) return 'Please select an Equipment Name.';
  if (!input.appliedDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.appliedDate)) {
    return 'Applied Date is required in YYYY-MM-DD format.';
  }

  const tp = input.tpNo.trim();
  if (!tp || tp.length < FIELD_LIMITS.TP_MIN) {
    return 'Valid Telephone Number (at least 7 digits) is required.';
  }
  if (!/^[0-9+\-\s()]{7,30}$/.test(tp)) {
    return 'Telephone Number contains invalid characters.';
  }

  const nic = input.nicNo.trim();
  if (nic && !/^([0-9]{9}[vVxX]|[0-9]{12})$/.test(nic)) {
    return 'NIC Number must be 9 digits + V/X (e.g. 851234567V) or 12 digits (e.g. 198512345678).';
  }

  // Chronological date validation
  if (input.approvalDate && input.approvalDate < input.appliedDate) {
    return 'Approval Date cannot be earlier than Applied Date.';
  }
  if (input.orderDate && input.orderDate < input.appliedDate) {
    return 'Equipment Order Date cannot be earlier than Applied Date.';
  }
  if (input.receivedDate && input.receivedDate < input.appliedDate) {
    return 'Received Date cannot be earlier than Applied Date.';
  }
  if (input.issuedDate && input.issuedDate < input.appliedDate) {
    return 'Issued Date cannot be earlier than Applied Date.';
  }
  if (input.issuedDate && input.receivedDate && input.issuedDate < input.receivedDate) {
    return 'Issued Date cannot be earlier than Received Date.';
  }

  // Duplicate check: active (non-rejected) application for same equipment with same NIC or same Name+TP
  const normalizedName = name.toLowerCase();
  const normalizedTp = tp.replace(/\D/g, '');
  const normalizedNic = nic.toUpperCase();

  const duplicate = existing.find((b) => {
    if (editingId && b.id === editingId) return false;
    if (b.status === 'Rejected') return false;
    if (b.equipmentId !== input.equipmentId) return false;

    if (normalizedNic && b.nicNo && b.nicNo.trim().toUpperCase() === normalizedNic) {
      return true;
    }
    const bTp = b.tpNo.replace(/\D/g, '');
    if (b.applicantName.trim().toLowerCase() === normalizedName && bTp === normalizedTp) {
      return true;
    }
    return false;
  });

  if (duplicate) {
    return `Duplicate record detected: "${duplicate.applicantName}" (${duplicate.serialNo}) already has an active application for this equipment.`;
  }

  return null;
}

export async function compressImageFileToDataUrl(file: File, maxBytes = 38000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read signature image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 360;
        const maxH = 140;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > maxBytes) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        }
        if (dataUrl.length > maxBytes) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.45);
        }
        if (dataUrl.length > maxBytes) {
          reject(new Error('Signature image is too large even after compression. Please upload a simpler image.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function compressCanvasSignature(canvas: HTMLCanvasElement, maxBytes = 38000): string {
  const target = document.createElement('canvas');
  target.width = 340;
  target.height = 120;
  const ctx = target.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(canvas, 0, 0, target.width, target.height);
  let url = target.toDataURL('image/png');
  if (url.length > maxBytes) {
    url = target.toDataURL('image/jpeg', 0.75);
  }
  return url;
}
