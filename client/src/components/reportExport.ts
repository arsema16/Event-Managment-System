/**
 * reportExport — reusable export helpers for PDF and Excel.
 * Used by the Admin Revenue Report tab.
 */

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export type ReportRow = {
  title: string;
  date: string;
  location: string;
  price: number;
  tickets: number;
  revenue: number;
  byType: Record<string, number>;
};

export function exportToPDF(rows: ReportRow[], filters: { event?: string; from?: string; to?: string }) {
  const doc = new jsPDF();

  // Header
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 0, 220, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("EventFlow — Revenue Report", 14, 18);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const filterText = [
    filters.event ? `Event: ${filters.event}` : "",
    filters.from  ? `From: ${filters.from}` : "",
    filters.to    ? `To: ${filters.to}` : "",
    `Generated: ${new Date().toLocaleString()}`,
  ].filter(Boolean).join("   |   ");
  doc.text(filterText, 14, 34);

  // Summary
  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0);
  const totalTickets  = rows.reduce((s, r) => s + r.tickets, 0);
  doc.setTextColor(60, 60, 60);
  doc.setFontSize(11);
  doc.text(`Total Revenue: ${totalRevenue.toLocaleString()} ETB   |   Total Tickets Sold: ${totalTickets}   |   Events: ${rows.length}`, 14, 42);

  // Table
  autoTable(doc, {
    startY: 48,
    head: [["Event", "Date", "Location", "Price (ETB)", "Tickets", "Revenue (ETB)", "General", "VIP", "Early Bird"]],
    body: rows.map(r => [
      r.title,
      new Date(r.date).toLocaleDateString(),
      r.location,
      r.price.toLocaleString(),
      r.tickets,
      r.revenue.toLocaleString(),
      r.byType["General Admission"] ?? 0,
      r.byType["VIP"] ?? 0,
      r.byType["Early Bird"] ?? 0,
    ]),
    styles: { fontSize: 9, cellPadding: 4 },
    headStyles: { fillColor: [124, 58, 237], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [245, 243, 255] },
    foot: [[
      "TOTAL", "", "", "",
      totalTickets,
      `${totalRevenue.toLocaleString()} ETB`,
      rows.reduce((s, r) => s + (r.byType["General Admission"] ?? 0), 0),
      rows.reduce((s, r) => s + (r.byType["VIP"] ?? 0), 0),
      rows.reduce((s, r) => s + (r.byType["Early Bird"] ?? 0), 0),
    ]],
    footStyles: { fillColor: [30, 20, 50], textColor: 200, fontStyle: "bold" },
  });

  doc.save(`eventflow-revenue-report-${Date.now()}.pdf`);
}

export function exportToExcel(rows: ReportRow[], filters: { event?: string; from?: string; to?: string }) {
  const data = [
    ["EventFlow — Revenue Report"],
    [`Generated: ${new Date().toLocaleString()}`],
    filters.event ? [`Event filter: ${filters.event}`] : [],
    filters.from  ? [`Date from: ${filters.from}`] : [],
    filters.to    ? [`Date to: ${filters.to}`] : [],
    [],
    ["Event", "Date", "Location", "Price (ETB)", "Tickets Sold", "Revenue (ETB)", "General Admission", "VIP", "Early Bird"],
    ...rows.map(r => [
      r.title,
      new Date(r.date).toLocaleDateString(),
      r.location,
      r.price,
      r.tickets,
      r.revenue,
      r.byType["General Admission"] ?? 0,
      r.byType["VIP"] ?? 0,
      r.byType["Early Bird"] ?? 0,
    ]),
    [],
    [
      "TOTAL", "", "", "",
      rows.reduce((s, r) => s + r.tickets, 0),
      rows.reduce((s, r) => s + r.revenue, 0),
      rows.reduce((s, r) => s + (r.byType["General Admission"] ?? 0), 0),
      rows.reduce((s, r) => s + (r.byType["VIP"] ?? 0), 0),
      rows.reduce((s, r) => s + (r.byType["Early Bird"] ?? 0), 0),
    ],
  ].filter(r => r.length > 0);

  const ws = XLSX.utils.aoa_to_sheet(data);

  // Column widths
  ws["!cols"] = [{ wch: 32 }, { wch: 14 }, { wch: 20 }, { wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 10 }, { wch: 14 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Revenue Report");
  XLSX.writeFile(wb, `eventflow-revenue-report-${Date.now()}.xlsx`);
}
