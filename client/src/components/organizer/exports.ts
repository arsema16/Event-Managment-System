import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

/** Generic table export used by the organizer Attendees + Sales pages (reportExport.ts is for the admin revenue report). */
export function exportTable(kind: "xlsx" | "pdf", opts: { title: string; subtitle?: string; head: string[]; rows: (string | number)[][]; filename: string }) {
  if (kind === "xlsx") {
    const ws = XLSX.utils.aoa_to_sheet([[opts.title], opts.subtitle ? [opts.subtitle] : [], [], opts.head, ...opts.rows]);
    ws["!cols"] = opts.head.map(() => ({ wch: 22 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Export");
    XLSX.writeFile(wb, `${opts.filename}.xlsx`);
    return;
  }
  const doc = new jsPDF();
  doc.setFillColor(79, 70, 229); doc.rect(0, 0, 220, 26, "F");
  doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont("helvetica", "bold"); doc.text(`MELA - ${opts.title}`, 14, 16);
  doc.setTextColor(60, 60, 60); doc.setFontSize(9); doc.setFont("helvetica", "normal");
  doc.text([opts.subtitle || "", `Generated: ${new Date().toLocaleString()}`].filter(Boolean).join("   |   "), 14, 33);
  autoTable(doc, { startY: 38, head: [opts.head], body: opts.rows.map((r) => r.map(String)), styles: { fontSize: 9, cellPadding: 3 }, headStyles: { fillColor: [79, 70, 229] }, alternateRowStyles: { fillColor: [245, 246, 255] } });
  doc.save(`${opts.filename}.pdf`);
}
