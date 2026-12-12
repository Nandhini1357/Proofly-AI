import { jsPDF } from 'jspdf';
import type { ProductPassportPayload, UserProfile } from '../types/proofly.ts';
import { formatCurrency } from './warranty.ts';

export function exportProductPassportPdf(
  passport: ProductPassportPayload,
  user: UserProfile,
): void {
  const { product, documents, repairs, maintenance, timeline } = passport;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 48;
    }
  };

  // Header band
  doc.setFillColor(11, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('PROOFLY DIGITAL PRODUCT PASSPORT', margin, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 226, 213);
  doc.text(
    `Generated ${new Date().toISOString().slice(0, 10)}  |  Owner: ${user.displayName} (${user.email})`,
    margin,
    58,
  );
  if (product.isDemo) {
    doc.setTextColor(253, 224, 71);
    doc.text('DEMONSTRATION RECORD', pageWidth - margin - 135, 38);
  }

  y = 114;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`${product.brand} ${product.name}`, margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Category: ${product.category.toUpperCase()}  |  Condition: ${product.condition.toUpperCase()}  |  Warranty: ${product.warranty.label} (${product.warranty.remainingText})`,
    margin,
    y,
  );
  y += 22;

  const drawSectionTitle = (title: string) => {
    ensureSpace(36);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(13, 148, 136);
    doc.text(title, margin, y);
    y += 16;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
  };

  drawSectionTitle('1. Purchase & Identification Summary');
  const fields: [string, string][] = [
    ['Model Number', product.modelNumber || 'Not provided'],
    ['Serial Number', product.serialNumber || 'Not provided'],
    ['Purchase Date', product.purchaseDate || 'Not provided'],
    ['Purchase Price', formatCurrency(product.purchasePrice, user.currency)],
    ['Seller / Retailer', product.sellerName || 'Not provided'],
    ['Invoice Number', product.invoiceNumber || 'Not provided'],
    [
      'Warranty Duration',
      product.warrantyDurationMonths ? `${product.warrantyDurationMonths} months` : 'Not specified',
    ],
    ['Warranty Expiry', product.warranty.expiryDate || 'Unknown'],
    [
      'Estimated Asset Value',
      `${formatCurrency(product.estimatedCurrentValue, user.currency)} (Depreciation Estimate)`,
    ],
  ];

  for (const [label, value] of fields) {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(value), margin + 150, y);
    y += 16;
  }

  drawSectionTitle(`2. Stored Documents & Certificates (${documents.length})`);
  if (documents.length === 0) {
    doc.text('No invoices or warranty certificates uploaded yet.', margin, y);
    y += 16;
  } else {
    for (const d of documents) {
      ensureSpace(18);
      doc.text(
        `- [${d.docType.toUpperCase()}] ${d.fileName} (${Math.max(1, Math.round(d.fileSize / 1024))} KB)`,
        margin,
        y,
      );
      y += 15;
    }
  }

  drawSectionTitle(`3. Repair History & Expenses (${repairs.length})`);
  if (repairs.length === 0) {
    doc.text('No repair records logged for this product.', margin, y);
    y += 16;
  } else {
    for (const r of repairs) {
      ensureSpace(28);
      doc.setFont('helvetica', 'bold');
      doc.text(
        `${r.repairDate} — ${r.issueTitle} (${r.coveredByWarranty ? 'Warranty Covered' : formatCurrency(r.cost, user.currency)})`,
        margin,
        y,
      );
      y += 13;
      doc.setFont('helvetica', 'normal');
      if (r.description) {
        const lines = doc.splitTextToSize(r.description, pageWidth - margin * 2 - 12);
        doc.text(lines, margin + 10, y);
        y += lines.length * 13;
      }
      y += 4;
    }
  }

  drawSectionTitle(`4. Maintenance Log (${maintenance.length})`);
  if (maintenance.length === 0) {
    doc.text('No maintenance records scheduled or completed.', margin, y);
    y += 16;
  } else {
    for (const m of maintenance) {
      ensureSpace(22);
      doc.text(
        `- ${m.scheduledDate} [${m.status.toUpperCase()}] ${m.title} — ${formatCurrency(m.cost, user.currency)}`,
        margin,
        y,
      );
      y += 15;
    }
  }

  drawSectionTitle('5. Ownership Timeline');
  for (const item of timeline) {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.text(`${item.date}  |  ${item.title}`, margin, y);
    y += 13;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(item.subtitle, margin + 12, y);
    doc.setTextColor(15, 23, 42);
    y += 16;
  }

  const fileSlug = `${product.brand}-${product.name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  doc.save(`proofly-passport-${fileSlug || product.id}.pdf`);
}
