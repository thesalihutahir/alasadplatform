"use client";
// One place for every document export in the admin panel: CSV and branded PDF.

const slug = (s) => String(s || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const today = () => new Date().toISOString().slice(0, 10);

function save(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** headers: string[]; rows: (string|number)[][] */
export function downloadCsv({ title, headers, rows, filename }) {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    // BOM so Excel opens Arabic / accented text correctly
    const text = '\ufeff' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
    save(new Blob([text], { type: 'text/csv;charset=utf-8' }), `${filename || `${slug(title)}-${today()}`}.csv`);
}

/**
 * Branded PDF table. `summary` is an optional list of short lines shown under the title.
 * Arabic text cannot be drawn by the standard PDF fonts, so such cells are replaced by a
 * placeholder ("[Arabic text]"); the CSV export keeps the original text.
 */
export async function downloadPdf({ title, subtitle, summary = [], headers, rows, filename, landscape = false }) {
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
    const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();

    doc.setFillColor(66, 33, 11);
    doc.rect(0, 0, W, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Al-Asad Education Foundation', 14, 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(title, 14, 24);
    if (subtitle) { doc.setFontSize(9); doc.text(subtitle, W - 14, 24, { align: 'right' }); }

    doc.setTextColor(70, 70, 70);
    doc.setFontSize(9);
    let y = 42;
    summary.forEach((line) => { doc.text(line, 14, y); y += 5.5; });
    doc.text(`Generated: ${new Date().toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })} (WAT)`, W - 14, 42, { align: 'right' });

    const safe = (v) => {
        const t = String(v ?? '');
        return /[\u0600-\u06FF]/.test(t) ? '[Arabic text]' : t;
    };
    autoTable(doc, {
        head: [headers],
        body: rows.map((r) => r.map(safe)),
        startY: Math.max(y, 48) + 2,
        theme: 'grid',
        headStyles: { fillColor: [66, 33, 11], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8, cellPadding: 2.5, overflow: 'linebreak' },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        margin: { left: 14, right: 14, bottom: 16 },
    });

    const pages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Al-Asad Education Foundation · ${title}`, 14, H - 8);
        doc.text(`Page ${i} of ${pages}`, W - 14, H - 8, { align: 'right' });
    }
    doc.save(`${filename || `${slug(title)}-${today()}`}.pdf`);
}
