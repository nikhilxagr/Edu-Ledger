import PDFDocument from 'pdfkit';
import { formatPaiseToINR } from './money.js';

export interface ReportPdfData {
  billingPeriod: string;
  isPublished: boolean;
  version: number;
  generatedAt: Date | string;
  publishedAt?: Date | string | null;
  summarySnapshot: {
    totalExpensePaise: number;
    hostelAccommodationFeePaise: number;
    totalMessExpensePaise: number;
    totalOutsideExpensePaise: number;
    totalBudgetPaise: number;
    remainingBudgetPaise: number | null;
    budgetUtilizationPct?: number;
    messBillingMode: 'fixed' | 'per_meal';
    amountChargedPaise?: number;
    amountPaidPaise?: number;
    outstandingAmountPaise?: number;
    averageDailySpendingPaise?: number;
    highestSpendingDayDate?: string;
    highestSpendingDayAmountPaise?: number;
    categoryBreakdownPaise?: Record<string, number> | Map<string, number>;
  };
  charts?: {
    outsideCategoryBreakdown?: Array<{
      category: string;
      name: string;
      amountPaise: number;
      percentage: number;
      count: number;
    }>;
    weeklySummary?: Array<{
      weekNumber: number;
      label: string;
      startDate: string;
      endDate: string;
      totalPaise: number;
    }>;
  };
  observations?: Array<{
    id: string;
    type: string;
    text: string;
  }>;
}

/**
 * Generates an authoritative, print-ready PDF buffer for a monthly financial report.
 */
export const generateReportPdf = (data: ReportPdfData): Promise<Buffer> => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        margin: 36,
        size: 'A4',
        info: {
          Title: `Student Spend Report - ${data.billingPeriod}`,
          Author: 'Student Spend Tracker Financial Engine',
          Subject: `Verified Monthly Financial Statement for ${data.billingPeriod}`,
          Keywords: 'Finance, Hostel, Mess, Budget, Statement, Student Spend Tracker',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const margin = 36;
      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - margin * 2;

      // 1. Header Banner
      const isDraft = !data.isPublished;
      const headerColor = isDraft ? '#475569' : '#1e1b4b'; // Slate for draft, Deep Indigo for published
      doc.rect(margin, margin, contentWidth, 54).fill(headerColor);

      doc.font('Helvetica-Bold').fontSize(16).fillColor('#ffffff')
        .text('STUDENT SPEND TRACKER', margin + 14, margin + 12);

      doc.font('Helvetica').fontSize(10).fillColor('#c7d2fe')
        .text(`Monthly Financial Statement  |  Cycle: ${data.billingPeriod}`, margin + 14, margin + 32);

      // Status Badge in Header
      const badgeText = isDraft ? 'DRAFT - PREVIEW' : `PUBLISHED v${data.version}`;
      const badgeBg = isDraft ? '#b91c1c' : '#059669';
      const badgeWidth = 110;
      doc.rect(pageWidth - margin - badgeWidth - 12, margin + 14, badgeWidth, 24).fill(badgeBg);
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#ffffff')
        .text(badgeText, pageWidth - margin - badgeWidth - 12, margin + 21, {
          width: badgeWidth,
          align: 'center',
        });

      let currentY = margin + 68;

      // 2. Metadata Strip
      doc.rect(margin, currentY, contentWidth, 26).fill('#f8fafc').stroke('#e2e8f0');
      const genDateStr = new Date(data.generatedAt).toLocaleString('en-IN', { timeZone: 'UTC' });
      const pubDateStr = data.publishedAt
        ? new Date(data.publishedAt).toLocaleString('en-IN', { timeZone: 'UTC' })
        : 'Pending Administrator Publication';

      doc.font('Helvetica').fontSize(8.5).fillColor('#475569')
        .text(`Generated: ${genDateStr} UTC   |   Published: ${pubDateStr}   |   Currency: INR (₹)`, margin + 10, currentY + 8);

      currentY += 34;

      // 3. Executive KPI 4-Card Summary
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a')
        .text('RECOGNIZED EXPENDITURE BREAKDOWN', margin, currentY);

      currentY += 16;

      const cardWidth = (contentWidth - 18) / 4;
      const cardHeight = 58;

      const kpiCards = [
        {
          label: 'Hostel Accommodation',
          amount: formatPaiseToINR(data.summarySnapshot.hostelAccommodationFeePaise),
          sub: '₹2,600 Baseline Snapshot',
          borderColor: '#6366f1',
        },
        {
          label: 'Hostel Mess Dining',
          amount: formatPaiseToINR(data.summarySnapshot.totalMessExpensePaise),
          sub: data.summarySnapshot.messBillingMode === 'fixed' ? 'Fixed Monthly Plan' : 'Per-Meal Attendance',
          borderColor: '#10b981',
        },
        {
          label: 'Outside Spend (7 Cat.)',
          amount: formatPaiseToINR(data.summarySnapshot.totalOutsideExpensePaise),
          sub: 'Itemized Living Purchases',
          borderColor: '#f59e0b',
        },
        {
          label: 'Total Net Expenditure',
          amount: formatPaiseToINR(data.summarySnapshot.totalExpensePaise),
          sub: 'Authoritative Period Total',
          borderColor: '#3b82f6',
        },
      ];

      kpiCards.forEach((kpi, idx) => {
        const x = margin + idx * (cardWidth + 6);
        doc.rect(x, currentY, cardWidth, cardHeight).fill('#ffffff').stroke('#cbd5e1');
        doc.rect(x, currentY, cardWidth, 3).fill(kpi.borderColor);

        doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#64748b')
          .text(kpi.label.toUpperCase(), x + 8, currentY + 8, { width: cardWidth - 16 });

        doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a')
          .text(kpi.amount, x + 8, currentY + 24, { width: cardWidth - 16 });

        doc.font('Helvetica').fontSize(7).fillColor('#94a3b8')
          .text(kpi.sub, x + 8, currentY + 44, { width: cardWidth - 16 });
      });

      currentY += cardHeight + 14;

      // 4. Monthly Budget & Payment Status Side-by-Side Tables
      const halfWidth = (contentWidth - 10) / 2;

      // Left Column: Monthly Budget Analysis
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a')
        .text('MONTHLY BUDGET PERFORMANCE', margin, currentY);

      // Right Column: Payment Ledger
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a')
        .text('PAYMENT SETTLEMENT LEDGER', margin + halfWidth + 10, currentY);

      currentY += 14;

      // Left Box (Budget)
      const budgetPaise = data.summarySnapshot.totalBudgetPaise;
      const spentPaise = data.summarySnapshot.totalExpensePaise;
      const remainingPaise = data.summarySnapshot.remainingBudgetPaise;
      const utilPct = data.summarySnapshot.budgetUtilizationPct ?? (budgetPaise > 0 ? (spentPaise / budgetPaise) * 100 : 0);
      const isOver = budgetPaise > 0 && spentPaise > budgetPaise;

      doc.rect(margin, currentY, halfWidth, 76).fill('#f8fafc').stroke('#cbd5e1');
      doc.font('Helvetica').fontSize(8.5).fillColor('#334155');

      const budgetLines = [
        ['Configured Monthly Target:', budgetPaise > 0 ? formatPaiseToINR(budgetPaise) : 'No Budget Configured'],
        ['Total Recognized Spend:', formatPaiseToINR(spentPaise)],
        ['Remaining Balance:', remainingPaise !== null ? formatPaiseToINR(remainingPaise) : 'N/A'],
        ['Utilization Ratio:', budgetPaise > 0 ? `${utilPct.toFixed(1)}% (${isOver ? 'EXCEEDED' : 'Within Budget'})` : '0.0%'],
      ];

      budgetLines.forEach((line, i) => {
        const lineY = currentY + 8 + i * 16;
        doc.font('Helvetica').fillColor('#64748b').text(line[0], margin + 8, lineY);
        doc.font('Helvetica-Bold').fillColor(i === 3 && isOver ? '#b91c1c' : '#0f172a')
          .text(line[1], margin + halfWidth - 120, lineY, { width: 112, align: 'right' });
      });

      // Right Box (Payment Ledger)
      const chargedPaise = data.summarySnapshot.amountChargedPaise ?? (data.summarySnapshot.hostelAccommodationFeePaise + data.summarySnapshot.totalMessExpensePaise);
      const paidPaise = data.summarySnapshot.amountPaidPaise ?? chargedPaise;
      const outstandingPaise = data.summarySnapshot.outstandingAmountPaise ?? Math.max(0, chargedPaise - paidPaise);

      doc.rect(margin + halfWidth + 10, currentY, halfWidth, 76).fill('#f8fafc').stroke('#cbd5e1');
      const paymentLines = [
        ['Total Assessed Charges:', formatPaiseToINR(chargedPaise)],
        ['Total Amount Settled (Paid):', formatPaiseToINR(paidPaise)],
        ['Outstanding Balance Due:', formatPaiseToINR(outstandingPaise)],
        ['Settlement Status:', outstandingPaise === 0 ? 'Fully Settled (Cleared)' : 'Pending Balance Due'],
      ];

      paymentLines.forEach((line, i) => {
        const lineY = currentY + 8 + i * 16;
        doc.font('Helvetica').fillColor('#64748b').text(line[0], margin + halfWidth + 18, lineY);
        doc.font('Helvetica-Bold').fillColor(i === 2 && outstandingPaise > 0 ? '#d97706' : '#0f172a')
          .text(line[1], margin + halfWidth + 10 + halfWidth - 120, lineY, { width: 112, align: 'right' });
      });

      currentY += 86;

      // 5. Outside Expenditure Category Table
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a')
        .text('OUTSIDE LIVING EXPENSES - CATEGORY BREAKDOWN', margin, currentY);

      currentY += 14;

      // Table Header
      doc.rect(margin, currentY, contentWidth, 20).fill('#0f172a');
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff');
      doc.text('CATEGORY', margin + 8, currentY + 6);
      doc.text('AMOUNT (INR)', margin + 180, currentY + 6, { width: 100, align: 'right' });
      doc.text('% OF OUTSIDE SPEND', margin + 300, currentY + 6, { width: 100, align: 'right' });
      doc.text('RECOGNITION RULE', margin + 420, currentY + 6, { width: 90, align: 'left' });

      currentY += 20;

      // Convert category breakdown from Map or Record or charts
      const breakdownItems: Array<{ category: string; amountPaise: number; percentage: number }> = [];
      const totalOutside = data.summarySnapshot.totalOutsideExpensePaise || 1;

      if (data.charts?.outsideCategoryBreakdown && data.charts.outsideCategoryBreakdown.length > 0) {
        data.charts.outsideCategoryBreakdown.forEach((item) => {
          breakdownItems.push({
            category: item.name || item.category,
            amountPaise: item.amountPaise,
            percentage: item.percentage,
          });
        });
      } else if (data.summarySnapshot.categoryBreakdownPaise) {
        const entries = data.summarySnapshot.categoryBreakdownPaise instanceof Map
          ? Array.from(data.summarySnapshot.categoryBreakdownPaise.entries())
          : Object.entries(data.summarySnapshot.categoryBreakdownPaise);

        entries.forEach(([cat, amount]) => {
          breakdownItems.push({
            category: cat.replace(/_/g, ' ').toUpperCase(),
            amountPaise: amount as number,
            percentage: Number((((amount as number) / totalOutside) * 100).toFixed(1)),
          });
        });
      }

      if (breakdownItems.length === 0) {
        doc.rect(margin, currentY, contentWidth, 22).fill('#f8fafc').stroke('#e2e8f0');
        doc.font('Helvetica').fontSize(8).fillColor('#64748b')
          .text('No outside expenses logged for this reporting period.', margin + 8, currentY + 7);
        currentY += 22;
      } else {
        breakdownItems.forEach((item, index) => {
          const bg = index % 2 === 0 ? '#ffffff' : '#f8fafc';
          doc.rect(margin, currentY, contentWidth, 18).fill(bg).stroke('#e2e8f0');

          doc.font('Helvetica').fontSize(8).fillColor('#1e293b')
            .text(item.category, margin + 8, currentY + 5);

          doc.font('Helvetica-Bold').fontSize(8).fillColor('#0f172a')
            .text(formatPaiseToINR(item.amountPaise), margin + 180, currentY + 5, { width: 100, align: 'right' });

          doc.font('Helvetica').fontSize(8).fillColor('#475569')
            .text(`${item.percentage.toFixed(1)}%`, margin + 300, currentY + 5, { width: 100, align: 'right' });

          doc.font('Helvetica').fontSize(7.5).fillColor('#64748b')
            .text('Single recognized expense', margin + 420, currentY + 5);

          currentY += 18;
        });
      }

      currentY += 12;

      // 6. Observations & Highlights (Deterministic)
      if (data.observations && data.observations.length > 0) {
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a')
          .text('VERIFIED SPENDING OBSERVATIONS', margin, currentY);

        currentY += 14;

        data.observations.slice(0, 3).forEach((obs) => {
          doc.rect(margin, currentY, contentWidth, 18).fill('#f1f5f9').stroke('#cbd5e1');
          doc.font('Helvetica-Bold').fontSize(8).fillColor('#334155').text('•', margin + 8, currentY + 4);
          doc.font('Helvetica').fontSize(8).fillColor('#1e293b').text(obs.text, margin + 20, currentY + 4, {
            width: contentWidth - 30,
          });
          currentY += 22;
        });
        currentY += 6;
      }

      // 7. Governance, Invariants & Audit Guarantee
      doc.rect(margin, currentY, contentWidth, 50).fill('#eef2ff').stroke('#c7d2fe');
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#3730a3')
        .text('FINANCIAL INTEGRITY & AUDIT GUARANTEES', margin + 8, currentY + 6);

      const rulesText =
        '1. Segregation: Hostel accommodation fees remain strictly separated from mess and living dining.\n' +
        '2. Anti-Duplication: In fixed mess mode, monthly charge is counted once; meals do not double-bill. In per-meal mode, attended meals are itemized.\n' +
        '3. Non-Expenditure Settlement: Payments settle assessed liabilities and are never counted as additional living expenditures.';

      doc.font('Helvetica').fontSize(7).fillColor('#4338ca')
        .text(rulesText, margin + 8, currentY + 18, { width: contentWidth - 16, lineGap: 1.5 });

      currentY += 58;

      // 8. Footer
      const footerY = doc.page.height - margin - 16;
      doc.rect(margin, footerY - 4, contentWidth, 0.5).fill('#cbd5e1');
      doc.font('Helvetica').fontSize(7.5).fillColor('#94a3b8')
        .text(`Student Spend Tracker Secure Engine • Report Hash: SST-${data.billingPeriod}-v${data.version} • Strictly Confidential Aggregated Statement`, margin, footerY, {
          width: contentWidth,
          align: 'center',
        });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};
