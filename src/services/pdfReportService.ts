import jsPDF from 'jspdf';
import autoTable, { type CellHookData } from 'jspdf-autotable';
import type {
  ApplicationHistoryEntry,
  Beneficiary,
  EquipmentTransaction,
  EquipmentType,
  Language,
  SystemSettings,
} from '../types';
import { getPendingDays } from '../utils/dateAndValidation';

export type PdfReportType =
  | 'all'
  | 'division'
  | 'equipment'
  | 'pending'
  | 'approved'
  | 'received'
  | 'issued'
  | 'dateRange'
  | 'individual'
  | 'stock'
  | 'monthly';

export interface PdfReportParams {
  reportType: PdfReportType;
  language: Language;
  settings: SystemSettings;
  beneficiaries: Beneficiary[];
  equipmentTypes: EquipmentType[];
  transactions: EquipmentTransaction[];
  filterLabel?: string;
  selectedBeneficiary?: Beneficiary | null;
  selectedHistory?: ApplicationHistoryEntry[];
  monthFilter?: string; // YYYY-MM
}

const TAMIL_REGEX = /[\u0B80-\u0BFF]/;

let cachedRegularB64: string | null = null;
let cachedBoldB64: string | null = null;
let fontLoadPromise: Promise<void> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function ensureTamilFontsLoaded(): Promise<void> {
  if (cachedRegularB64 && cachedBoldB64) return;
  if (fontLoadPromise) return fontLoadPromise;

  fontLoadPromise = (async () => {
    try {
      const [regRes, boldRes] = await Promise.all([
        fetch('/fonts/NotoSansTamil-Regular.ttf'),
        fetch('/fonts/NotoSansTamil-Bold.ttf'),
      ]);
      if (regRes.ok) {
        const regBuf = await regRes.arrayBuffer();
        cachedRegularB64 = arrayBufferToBase64(regBuf);
        if (typeof FontFace !== 'undefined') {
          try {
            const ff = new FontFace('Noto Sans Tamil', regBuf, { weight: '400' });
            await ff.load();
            document.fonts.add(ff);
          } catch {
            // Browser already has Google Font or fallback
          }
        }
      }
      if (boldRes.ok) {
        const boldBuf = await boldRes.arrayBuffer();
        cachedBoldB64 = arrayBufferToBase64(boldBuf);
        if (typeof FontFace !== 'undefined') {
          try {
            const ffBold = new FontFace('Noto Sans Tamil', boldBuf, { weight: '700' });
            await ffBold.load();
            document.fonts.add(ffBold);
          } catch {
            // ignore
          }
        }
      }
    } catch (err) {
      console.warn('Could not load local NotoSansTamil TTF fonts:', err);
    }
  })();

  return fontLoadPromise;
}

function registerTamilFontInDoc(doc: jsPDF): void {
  if (cachedRegularB64) {
    doc.addFileToVFS('NotoSansTamil-Regular.ttf', cachedRegularB64);
    doc.addFont('NotoSansTamil-Regular.ttf', 'NotoSansTamil', 'normal');
  }
  if (cachedBoldB64) {
    doc.addFileToVFS('NotoSansTamil-Bold.ttf', cachedBoldB64);
    doc.addFont('NotoSansTamil-Bold.ttf', 'NotoSansTamil', 'bold');
  }
}

// High-DPI Canvas2D shaper for Tamil / mixed Unicode text so Tamil vowel signs (ெ, ே, ை, கு, ஸ்ரீ) render accurately
function renderShapedTextPng(
  text: string,
  options: {
    fontSizePt: number;
    bold?: boolean;
    color?: string;
    maxWidthMm?: number;
    align?: 'left' | 'center' | 'right';
  }
): { dataUrl: string; widthMm: number; heightMm: number } | null {
  if (typeof document === 'undefined' || !text.trim()) return null;
  const dpiScale = 4; // ~288 DPI crispness
  const pxPerMm = 3.7795275591;
  const fontSizePx = options.fontSizePt * 1.3333 * dpiScale;
  const maxWidthPx = options.maxWidthMm ? options.maxWidthMm * pxPerMm * dpiScale : 2000;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const weight = options.bold ? '700' : '400';
  const fontStr = `${weight} ${fontSizePx}px "Noto Sans Tamil", "Plus Jakarta Sans", sans-serif`;
  ctx.font = fontStr;

  // Word wrap if maxWidthMm specified
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidthPx && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeightPx = fontSizePx * 1.35;
  const measuredWidths = lines.map((l) => ctx.measureText(l).width);
  const actualWidthPx = Math.min(maxWidthPx, Math.max(10, ...measuredWidths) + 8);
  const actualHeightPx = Math.max(lineHeightPx, lines.length * lineHeightPx + 4);

  canvas.width = Math.ceil(actualWidthPx);
  canvas.height = Math.ceil(actualHeightPx);

  ctx.font = fontStr;
  ctx.fillStyle = options.color || '#0f172a';
  ctx.textBaseline = 'top';

  lines.forEach((line, idx) => {
    let x = 2;
    const lw = ctx.measureText(line).width;
    if (options.align === 'center') x = Math.max(0, (canvas.width - lw) / 2);
    else if (options.align === 'right') x = Math.max(0, canvas.width - lw - 2);
    ctx.fillText(line, x, 2 + idx * lineHeightPx);
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: canvas.width / (pxPerMm * dpiScale),
    heightMm: canvas.height / (pxPerMm * dpiScale),
  };
}

function drawTextAuto(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  opts: {
    fontSize?: number;
    bold?: boolean;
    color?: string;
    align?: 'left' | 'center' | 'right';
    maxWidthMm?: number;
  } = {}
): void {
  const fontSize = opts.fontSize ?? 10;
  const bold = opts.bold ?? false;
  if (TAMIL_REGEX.test(text)) {
    const img = renderShapedTextPng(text, {
      fontSizePt: fontSize,
      bold,
      color: opts.color || '#0f172a',
      maxWidthMm: opts.maxWidthMm,
      align: opts.align,
    });
    if (img) {
      let drawX = x;
      if (opts.align === 'center') drawX = x - img.widthMm / 2;
      else if (opts.align === 'right') drawX = x - img.widthMm;
      doc.addImage(img.dataUrl, 'PNG', drawX, y - img.heightMm * 0.72, img.widthMm, img.heightMm);
      return;
    }
  }
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(opts.color || '#0f172a');
  doc.text(text, x, y, { align: opts.align || 'left' });
}

function getReportTitle(type: PdfReportType, language: Language): string {
  const titles: Record<PdfReportType, { en: string; ta: string }> = {
    all: {
      en: 'Assistive Equipment Register — All Beneficiary Records',
      ta: 'உதவி உபகரணப் பதிவேடு — அனைத்து பயனாளி பதிவுகளும்',
    },
    division: {
      en: 'GN Division-Wise Beneficiary Equipment Register',
      ta: 'கிராம சேவகர் பிரிவு வாரியான பயனாளி உபகரணப் பதிவேடு',
    },
    equipment: {
      en: 'Equipment-Wise Beneficiary Application Register',
      ta: 'உபகரண வகை வாரியான பயனாளி விண்ணப்பப் பதிவேடு',
    },
    pending: {
      en: 'Pending Assistive Equipment Applications Report',
      ta: 'நிலுவையில் உள்ள உதவி உபகரண விண்ணப்ப அறிக்கை',
    },
    approved: {
      en: 'Approved Assistive Equipment Applications Report',
      ta: 'அங்கீகரிக்கப்பட்ட உதவி உபகரண விண்ணப்ப அறிக்கை',
    },
    received: {
      en: 'Equipment Received Register Report',
      ta: 'பெறப்பட்ட உபகரணப் பதிவேடு அறிக்கை',
    },
    issued: {
      en: 'Equipment Issued & Distribution Register Report',
      ta: 'வழங்கப்பட்ட உபகரண விநியோகப் பதிவேடு அறிக்கை',
    },
    dateRange: {
      en: 'Date Range Beneficiary Equipment Register Report',
      ta: 'திகதி எல்லை பயனாளி உபகரணப் பதிவேடு அறிக்கை',
    },
    individual: {
      en: 'Individual Beneficiary Application & Equipment Dossier',
      ta: 'தனிப்பட்ட பயனாளி விண்ணப்ப மற்றும் உபகரண விவர அறிக்கை',
    },
    stock: {
      en: 'Assistive Equipment Stock & Inventory Balance Report',
      ta: 'உதவி உபகரண கையிருப்பு மற்றும் இருப்பு அறிக்கை',
    },
    monthly: {
      en: 'Monthly Social Services Equipment Summary Report',
      ta: 'மாதாந்த சமூக சேவைகள் உபகரண சுருக்க அறிக்கை',
    },
  };
  return language === 'ta' ? `${titles[type].ta} (${titles[type].en})` : titles[type].en;
}

function addGovernmentHeaderAndFooter(
  doc: jsPDF,
  title: string,
  settings: SystemSettings,
  filterLabel?: string
): void {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm in A4 landscape
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm in A4 landscape
  const generatedStr = new Date().toLocaleString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    // Top Official Header Band
    doc.setDrawColor(30, 64, 175); // Blue 800
    doc.setLineWidth(0.6);
    doc.line(12, 29, pageWidth - 12, 29);

    drawTextAuto(doc, settings.officeNameEn || 'Divisional Secretariat — Social Services Division', pageWidth / 2, 11, {
      fontSize: 12,
      bold: true,
      color: '#1e3a8a',
      align: 'center',
    });

    if (settings.officeNameTa) {
      drawTextAuto(doc, settings.officeNameTa, pageWidth / 2, 16.5, {
        fontSize: 9.5,
        bold: true,
        color: '#334155',
        align: 'center',
      });
    }

    drawTextAuto(doc, title, pageWidth / 2, 22.5, {
      fontSize: 10.5,
      bold: true,
      color: '#0f172a',
      align: 'center',
    });

    drawTextAuto(doc, `Generated: ${generatedStr}`, 12, 27, {
      fontSize: 7.5,
      color: '#475569',
      align: 'left',
    });

    if (filterLabel) {
      drawTextAuto(doc, `Filter: ${filterLabel}`, pageWidth - 12, 27, {
        fontSize: 7.5,
        color: '#475569',
        align: 'right',
        maxWidthMm: 160,
      });
    }

    // Bottom Official Footer
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(12, pageHeight - 13, pageWidth - 12, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor('#64748b');
    doc.text(
      'Disability Assistive Equipment Management System · Official Government Register',
      12,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 12, pageHeight - 8, { align: 'right' });
  }
}

function addAuthorizedSignatureBlock(doc: jsPDF, startY: number): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY + 10;

  if (y > pageHeight - 36) {
    doc.addPage('a4', 'landscape');
    y = 38;
  }

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);

  const cols = [
    { x: 18, label: 'Prepared By (Social Services Officer)', sub: 'Date: _______________' },
    { x: pageWidth / 2 - 35, label: 'Checked By (Administrative Officer)', sub: 'Date: _______________' },
    { x: pageWidth - 88, label: 'Authorized By (Divisional Secretary)', sub: 'Official Stamp & Date' },
  ];

  cols.forEach((c) => {
    doc.line(c.x, y + 12, c.x + 68, y + 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor('#1e293b');
    doc.text(c.label, c.x, y + 16.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor('#64748b');
    doc.text(c.sub, c.x, y + 21);
  });
}

function buildAutoTableHooks(signatureImgMap?: Map<number, string>) {
  return {
    didParseCell(data: CellHookData) {
      const rawText = Array.isArray(data.cell.text) ? data.cell.text.join(' ') : String(data.cell.raw ?? '');
      if (TAMIL_REGEX.test(rawText)) {
        (data.cell as unknown as { __tamilText?: string }).__tamilText = rawText;
        data.cell.text = data.cell.text.map(() => ' ');
      }
    },
    didDrawCell(data: CellHookData) {
      const cellMeta = data.cell as unknown as { __tamilText?: string };
      if (cellMeta.__tamilText) {
        const isHead = data.section === 'head';
        const img = renderShapedTextPng(cellMeta.__tamilText, {
          fontSizePt: isHead ? 8 : 7.8,
          bold: isHead,
          color: isHead ? '#ffffff' : '#0f172a',
          maxWidthMm: Math.max(10, data.cell.width - 3),
          align: data.cell.styles.halign === 'center' ? 'center' : 'left',
        });
        if (img) {
          const drawH = Math.min(data.cell.height - 2, img.heightMm);
          const drawW = Math.min(data.cell.width - 3, img.widthMm);
          const yPos = data.cell.y + Math.max(1.5, (data.cell.height - drawH) / 2);
          docAddImageSafe(data.doc, img.dataUrl, data.cell.x + 1.5, yPos, drawW, drawH);
        }
      }

      // Draw actual miniature signature image in Original Register Signature column if available
      if (
        signatureImgMap &&
        data.section === 'body' &&
        data.column.dataKey === 'signature'
      ) {
        const sigData = signatureImgMap.get(data.row.index);
        if (sigData && sigData.startsWith('data:image/')) {
          try {
            const boxW = Math.min(22, data.cell.width - 4);
            const boxH = Math.min(8, data.cell.height - 2);
            data.doc.addImage(
              sigData,
              sigData.includes('jpeg') ? 'JPEG' : 'PNG',
              data.cell.x + 2,
              data.cell.y + 1,
              boxW,
              boxH
            );
          } catch {
            // Ignore malformed signature image
          }
        }
      }
    },
  };
}

function docAddImageSafe(
  doc: jsPDF,
  dataUrl: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  try {
    doc.addImage(dataUrl, 'PNG', x, y, w, h);
  } catch {
    // skip on invalid image
  }
}

export async function generatePdfDocument(params: PdfReportParams): Promise<jsPDF> {
  await ensureTamilFontsLoaded();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  registerTamilFontInDoc(doc);

  const title = getReportTitle(params.reportType, params.language);
  const startY = 34;

  if (params.reportType === 'individual' && params.selectedBeneficiary) {
    const b = params.selectedBeneficiary;
    const rows = [
      ['Serial No (S.No)', b.serialNo],
      ['Applicant Name', b.applicantName],
      ['GN Division', b.gnDivisionName],
      ['Equipment Requested', b.equipmentName],
      ['Application Status', b.status],
      ['Applied Date', b.appliedDate || '-'],
      ['Approval Date', b.approvalDate || '-'],
      ['Equipment Order Date', b.orderDate || '-'],
      ['Received Date', b.receivedDate || '-'],
      ['Issued Date', b.issuedDate || '-'],
      ['Telephone No (TP)', b.tpNo || '-'],
      ['NIC Number', b.nicNo || '-'],
      ['Address', b.address || '-'],
      ['Disability Category', b.disabilityCategory || '-'],
      ['Signature Status', b.signatureStatus || 'Pending'],
      ['Remarks', b.remarks || '-'],
    ];

    const hooks = buildAutoTableHooks();
    autoTable(doc, {
      startY,
      margin: { left: 12, right: 12, top: 34, bottom: 20 },
      head: [['Field / விபரம்', 'Recorded Value / பதிவு']],
      body: rows,
      theme: 'grid',
      showHead: 'everyPage',
      headStyles: { fillColor: [30, 64, 175], textColor: 255, fontStyle: 'bold', fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 75, fontStyle: 'bold', fillColor: [241, 245, 249] },
        1: { cellWidth: 198 },
      },
      styles: { fontSize: 8.5, cellPadding: 2.5, lineColor: [203, 213, 225], lineWidth: 0.2 },
      ...hooks,
    });

    let afterY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;

    if (b.signatureDataUrl && b.signatureDataUrl.startsWith('data:image/')) {
      if (afterY > 155) {
        doc.addPage('a4', 'landscape');
        afterY = 36;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('Beneficiary Signature on Record:', 12, afterY + 8);
      try {
        doc.rect(12, afterY + 10, 52, 20);
        doc.addImage(
          b.signatureDataUrl,
          b.signatureDataUrl.includes('jpeg') ? 'JPEG' : 'PNG',
          14,
          afterY + 11,
          48,
          18
        );
      } catch {
        // ignore
      }
      afterY += 32;
    }

    if (params.selectedHistory && params.selectedHistory.length > 0) {
      autoTable(doc, {
        startY: afterY + 6,
        margin: { left: 12, right: 12, top: 34, bottom: 20 },
        head: [['Milestone Status', 'Date', 'Officer', 'Notes']],
        body: params.selectedHistory.map((h) => [h.status, h.eventDate || '-', h.updatedByName || '-', h.note || '-']),
        theme: 'grid',
        showHead: 'everyPage',
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
        styles: { fontSize: 8, cellPadding: 2 },
        ...hooks,
      });
      afterY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || afterY + 20;
    }

    addAuthorizedSignatureBlock(doc, afterY);
    addGovernmentHeaderAndFooter(doc, title, params.settings, `${b.serialNo} · ${b.applicantName}`);
    return doc;
  }

  if (params.reportType === 'stock') {
    const hooks = buildAutoTableHooks();
    autoTable(doc, {
      startY,
      margin: { left: 12, right: 12, top: 34, bottom: 20 },
      head: [['#', 'Equipment Name (EN)', 'Tamil Name (TA)', 'Category', 'Total Received', 'Total Issued', 'Available Stock', 'Remarks']],
      body: params.equipmentTypes.map((eq, idx) => [
        String(idx + 1),
        eq.nameEn,
        eq.nameTa || '-',
        eq.category,
        String(eq.totalReceived),
        String(eq.totalIssued),
        String(eq.availableStock),
        eq.remarks || '-',
      ]),
      theme: 'grid',
      showHead: 'everyPage',
      headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2.5, lineColor: [203, 213, 225], lineWidth: 0.2 },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        4: { cellWidth: 26, halign: 'right' },
        5: { cellWidth: 24, halign: 'right' },
        6: { cellWidth: 26, halign: 'right' },
      },
      ...hooks,
    });
    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 100;
    addAuthorizedSignatureBlock(doc, finalY);
    addGovernmentHeaderAndFooter(doc, title, params.settings, params.filterLabel);
    return doc;
  }

  if (params.reportType === 'monthly') {
    const month = params.monthFilter || new Date().toISOString().slice(0, 7);
    const monthApps = params.beneficiaries.filter((b) => b.appliedDate.startsWith(month));
    const monthIssued = params.beneficiaries.filter((b) => b.issuedDate && b.issuedDate.startsWith(month));
    const monthReceived = params.beneficiaries.filter((b) => b.receivedDate && b.receivedDate.startsWith(month));
    const hooks = buildAutoTableHooks();

    autoTable(doc, {
      startY,
      margin: { left: 12, right: 12, top: 34, bottom: 20 },
      head: [['Reporting Month', 'Applications Registered', 'Equipment Received', 'Equipment Issued', 'Cumulative Pending']],
      body: [[
        month,
        String(monthApps.length),
        String(monthReceived.length),
        String(monthIssued.length),
        String(params.beneficiaries.filter((b) => b.status !== 'Equipment Issued' && b.status !== 'Rejected').length),
      ]],
      theme: 'grid',
      headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5 },
      styles: { fontSize: 9, cellPadding: 3, halign: 'center' },
      ...hooks,
    });

    const midY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 60) + 6;
    const signatureImgMap = new Map<number, string>();
    monthApps.forEach((b, idx) => {
      if (b.signatureDataUrl) signatureImgMap.set(idx, b.signatureDataUrl);
    });

    autoTable(doc, {
      startY: midY,
      margin: { left: 12, right: 12, top: 34, bottom: 20 },
      columns: [
        { header: 'S.No', dataKey: 'serialNo' },
        { header: 'Name', dataKey: 'applicantName' },
        { header: 'GN Division', dataKey: 'gnDivisionName' },
        { header: 'Equipment Name', dataKey: 'equipmentName' },
        { header: 'Applied Date', dataKey: 'appliedDate' },
        { header: 'TP No', dataKey: 'tpNo' },
        { header: 'Received Date', dataKey: 'receivedDate' },
        { header: 'Issued Date', dataKey: 'issuedDate' },
        { header: 'Signature', dataKey: 'signature' },
      ],
      body: monthApps.map((b) => ({
        serialNo: b.serialNo,
        applicantName: b.applicantName,
        gnDivisionName: b.gnDivisionName,
        equipmentName: b.equipmentName,
        appliedDate: b.appliedDate,
        tpNo: b.tpNo,
        receivedDate: b.receivedDate || '-',
        issuedDate: b.issuedDate || '-',
        signature: b.signatureDataUrl ? '' : b.signatureStatus,
      })),
      theme: 'grid',
      showHead: 'everyPage',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8 },
      styles: { fontSize: 7.8, cellPadding: 2.2, lineColor: [203, 213, 225], lineWidth: 0.2, minCellHeight: 10 },
      ...buildAutoTableHooks(signatureImgMap),
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;
    addAuthorizedSignatureBlock(doc, finalY);
    addGovernmentHeaderAndFooter(doc, title, params.settings, `Month: ${month}`);
    return doc;
  }

  // Original Register Format — Exact 9 Columns for Register Reports (plus optional Pending Days when 'pending')
  const signatureImgMap = new Map<number, string>();
  params.beneficiaries.forEach((b, idx) => {
    if (b.signatureDataUrl) signatureImgMap.set(idx, b.signatureDataUrl);
  });

  const isPendingReport = params.reportType === 'pending';

  const columns = isPendingReport
    ? [
        { header: 'S.No', dataKey: 'serialNo' },
        { header: 'Name', dataKey: 'applicantName' },
        { header: 'GN Division', dataKey: 'gnDivisionName' },
        { header: 'Equipment Name', dataKey: 'equipmentName' },
        { header: 'Applied Date', dataKey: 'appliedDate' },
        { header: 'TP No', dataKey: 'tpNo' },
        { header: 'Days Pending', dataKey: 'daysPending' },
        { header: 'Current Status', dataKey: 'status' },
        { header: 'Signature', dataKey: 'signature' },
      ]
    : [
        { header: 'S.No', dataKey: 'serialNo' },
        { header: 'Name', dataKey: 'applicantName' },
        { header: 'GN Division', dataKey: 'gnDivisionName' },
        { header: 'Equipment Name', dataKey: 'equipmentName' },
        { header: 'Applied Date', dataKey: 'appliedDate' },
        { header: 'TP No', dataKey: 'tpNo' },
        { header: 'Received Date', dataKey: 'receivedDate' },
        { header: 'Issued Date', dataKey: 'issuedDate' },
        { header: 'Signature', dataKey: 'signature' },
      ];

  const rows = params.beneficiaries.map((b) => ({
    serialNo: b.serialNo,
    applicantName: b.applicantName,
    gnDivisionName: b.gnDivisionName,
    equipmentName: b.equipmentName,
    appliedDate: b.appliedDate,
    tpNo: b.tpNo,
    receivedDate: b.receivedDate || '-',
    issuedDate: b.issuedDate || '-',
    daysPending: `${getPendingDays(b)} d`,
    status: b.status,
    signature: b.signatureDataUrl ? '' : b.signatureStatus === 'Pending' ? '' : b.signatureStatus,
  }));

  autoTable(doc, {
    startY,
    margin: { left: 12, right: 12, top: 34, bottom: 20 },
    columns,
    body: rows,
    theme: 'grid',
    showHead: 'everyPage',
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'left',
    },
    styles: {
      fontSize: 7.8,
      cellPadding: 2.2,
      lineColor: [148, 163, 184],
      lineWidth: 0.2,
      minCellHeight: 10,
      valign: 'middle',
    },
    columnStyles: {
      serialNo: { cellWidth: 25 },
      applicantName: { cellWidth: 44 },
      gnDivisionName: { cellWidth: 36 },
      equipmentName: { cellWidth: 38 },
      appliedDate: { cellWidth: 24 },
      tpNo: { cellWidth: 26 },
      receivedDate: { cellWidth: 24 },
      issuedDate: { cellWidth: 24 },
      daysPending: { cellWidth: 22, halign: 'right' },
      status: { cellWidth: 28 },
      signature: { cellWidth: 32 },
    },
    ...buildAutoTableHooks(signatureImgMap),
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;
  addAuthorizedSignatureBlock(doc, finalY);
  addGovernmentHeaderAndFooter(doc, title, params.settings, params.filterLabel);
  return doc;
}

export async function downloadPdfReport(params: PdfReportParams, filename?: string): Promise<void> {
  const doc = await generatePdfDocument(params);
  const safeName =
    filename ||
    `SS_Report_${params.reportType}_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(safeName);
}

export async function printPdfReport(params: PdfReportParams): Promise<void> {
  const doc = await generatePdfDocument(params);
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = url;
  document.body.appendChild(iframe);
  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        iframe.remove();
      }, 60000);
    }, 300);
  };
}
