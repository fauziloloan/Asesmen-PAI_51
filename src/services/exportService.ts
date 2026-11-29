import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { SCHOOL_CONFIG } from '../constants';
import type { ExamResult, Question } from '../types';
import {
  buildBlueprintSummary,
  computeItemAnalysis,
  formatIndonesianDate,
} from './analysisService';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function drawSchoolHeader(
  doc: jsPDF,
  pageWidth: number,
  marginX: number,
  startY = 14,
): number {
  let y = startY;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('PEMERINTAH KABUPATEN JEMBRANA', pageWidth / 2, y, { align: 'center' });
  y += 4.5;
  doc.text('DINAS PENDIDIKAN KEPEMUDAAN DAN OLAHRAGA', pageWidth / 2, y, { align: 'center' });
  y += 5.5;
  doc.setFontSize(13);
  doc.text(SCHOOL_CONFIG.SEKOLAH, pageWidth / 2, y, { align: 'center' });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(SCHOOL_CONFIG.ALAMAT_SEKOLAH, pageWidth / 2, y, { align: 'center' });
  y += 2.5;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.2);
  doc.line(marginX, y + 0.8, pageWidth - marginX, y + 0.8);
  return y + 6;
}

export function downloadStudentResultPdf(result: ExamResult): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 30;
  const passed = result.status === 'Lulus' || result.nilai >= SCHOOL_CONFIG.KKTP;

  let y = drawSchoolHeader(doc, pageWidth, 15, 15);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LAPORAN HASIL TES SUMATIF PESERTA DIDIK', pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Mata Pelajaran: ${result.mataPelajaran || SCHOOL_CONFIG.MATA_PELAJARAN} • Kelas ${result.kelas || SCHOOL_CONFIG.KELAS}`,
    pageWidth / 2,
    y,
    { align: 'center' },
  );
  y += 8;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, y, contentWidth, 34, 2, 2, 'FD');
  doc.setFontSize(9.5);

  const infoRows: [string, string][] = [
    ['Nama Peserta Didik', result.nama || '-'],
    [
      'Nomor Absen / Kelas',
      `${result.noAbsen || '-'} / Kelas ${result.kelas || SCHOOL_CONFIG.KELAS}`,
    ],
    ['Tanggal Lahir', result.tglLahir || '-'],
    ['Waktu Pengerjaan', result.timestamp || '-'],
  ];

  infoRows.forEach(([label, val], idx) => {
    const rowY = y + 7 + idx * 7;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(label, 20, rowY);
    doc.text(':', 63, rowY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(val, 67, rowY);
  });

  y += 42;

  doc.setDrawColor(passed ? 16 : 217, passed ? 185 : 119, passed ? 129 : 6);
  doc.setFillColor(passed ? 236 : 255, passed ? 253 : 251, passed ? 245 : 235);
  doc.roundedRect(15, y, contentWidth, 38, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text('NILAI AKHIR TES SUMATIF', 23, y + 10);

  doc.setFontSize(28);
  doc.setTextColor(passed ? 4 : 180, passed ? 120 : 83, passed ? 87 : 9);
  doc.text(String(result.nilai ?? 0), 23, y + 25);

  doc.setFontSize(10);
  doc.text(
    passed ? 'LULUS (MENCAPAI KKTP)' : 'BELUM LULUS (PERLU REMEDIAL)',
    60,
    y + 18,
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Jawaban Benar: ${result.benar}   |   Jawaban Salah: ${result.salah}   |   KKTP: ${SCHOOL_CONFIG.KKTP}`,
    60,
    y + 26,
  );

  y += 48;

  if (result.submissionReason === 'violation_limit' || (result.violationsCount ?? 0) > 0) {
    doc.setDrawColor(252, 165, 165);
    doc.setFillColor(254, 242, 242);
    doc.roundedRect(15, y, contentWidth, 16, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(185, 28, 28);
    const note =
      result.submissionReason === 'violation_limit'
        ? `Catatan Sistem: Ujian dihentikan otomatis karena batas pelanggaran berpindah tab (${result.violationsCount}x).`
        : `Catatan Integritas: Tercatat ${result.violationsCount}x peringatan keluar halaman/tab selama ujian.`;
    doc.text(note, 20, y + 9.5);
    y += 22;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Catatan Guru Mata Pelajaran:', 15, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const feedback = passed
    ? 'Capaian kompetensi sangat memuaskan. Tingkatkan terus semangat belajar, ketelitian, dan pengamalan akhlak mulia dalam kehidupan sehari-hari.'
    : 'Perlu bimbingan dan pengulangan materi terutama pada pemahaman ayat Al-Qur’an, penerapan fikih, serta penalaran akidah, akhlak, dan sejarah Islam.';
  doc.text(feedback, 15, y, { maxWidth: contentWidth });
  y += 22;

  const signY = Math.max(y, 210);
  const rightColX = pageWidth - 15 - 58;
  const dateStr = formatIndonesianDate();

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text('Mengetahui,', 20, signY);
  doc.text('Orang Tua / Wali Siswa,', 20, signY + 5);
  doc.text(`${SCHOOL_CONFIG.KOTA}, ${dateStr}`, rightColX, signY);
  doc.text('Guru Mata Pelajaran,', rightColX, signY + 5);

  const lineY = signY + 26;
  doc.line(20, lineY, 66, lineY);
  doc.setFont('helvetica', 'bold');
  doc.text(SCHOOL_CONFIG.GURU, rightColX, lineY - 1);
  doc.line(rightColX, lineY, rightColX + 52, lineY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text(
    `${SCHOOL_CONFIG.LABEL_NIP_GURU}. ${SCHOOL_CONFIG.NIP_GURU}`,
    rightColX,
    lineY + 4.5,
  );

  const safeName = (result.nama || 'Siswa').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Hasil_Tes_Sumatif_${safeName}_Absen_${result.noAbsen || '0'}.pdf`);
}

export async function downloadQuestionPaperPdf(questions: Question[]): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - 30;

  let y = drawSchoolHeader(doc, pageWidth, 15, 14);

  const ensurePageSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 16;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${SCHOOL_CONFIG.SEKOLAH} | Naskah Soal Tes Sumatif ${SCHOOL_CONFIG.MATA_PELAJARAN} Kelas ${SCHOOL_CONFIG.KELAS}`,
        15,
        y - 5,
      );
      doc.setTextColor(15, 23, 42);
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('NASKAH SOAL TES SUMATIF AKHIR SEMESTER', pageWidth / 2, y, { align: 'center' });
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Mata Pelajaran : ${SCHOOL_CONFIG.MATA_PELAJARAN}`, 15, y);
  doc.text(`Kelas / Fase    : Kelas ${SCHOOL_CONFIG.KELAS} / Fase C`, 118, y);
  y += 4.5;
  doc.text(`Materi Pokok   : ${SCHOOL_CONFIG.MATERI}`, 15, y);
  doc.text('Alokasi Waktu  : 60 Menit', 118, y);
  y += 4.5;
  doc.text(`Kriteria KKTP  : ${SCHOOL_CONFIG.KKTP}`, 15, y);
  doc.text(`Jumlah Soal    : ${questions.length} Butir`, 118, y);
  y += 6;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(15, y, contentWidth, 12, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Petunjuk Umum:', 18, y + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    '1. Tulislah identitas pada lembar jawaban. 2. Kerjakan soal dengan teliti dan jujur. 3. Periksa kembali jawaban sebelum dikumpulkan.',
    18,
    y + 9,
    { maxWidth: contentWidth - 6 },
  );
  y += 17;

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    ensurePageSpace(26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);

    let typeLabel = 'Pilihan Ganda';
    if (q.type === 'pgk') typeLabel = 'Pilihan Ganda Kompleks (>1 jawaban benar)';
    if (q.type === 'pgk_kategori') typeLabel = 'PGK Kategori (Benar / Salah)';

    doc.setTextColor(15, 118, 110);
    doc.text(`Soal No. ${i + 1} · ${q.elemen} [${typeLabel}]`, 15, y);
    doc.setTextColor(15, 23, 42);
    y += 5;

    if (q.imageUrl) {
      const dataUrl = await loadImageAsDataUrl(q.imageUrl);
      if (dataUrl) {
        ensurePageSpace(54);
        try {
          doc.addImage(dataUrl, 'JPEG', 17, y, 64, 48);
          y += 50;
        } catch {
          // Ignore image embedding failures
        }
      }
      if (q.imageCaption) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        const capLines = doc.splitTextToSize(q.imageCaption, contentWidth - 4);
        doc.text(capLines, 17, y);
        y += capLines.length * 3.5 + 2;
        doc.setTextColor(15, 23, 42);
      }
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const questionLines = doc.splitTextToSize(q.text, contentWidth);
    ensurePageSpace(questionLines.length * 4.5 + 14);
    doc.text(questionLines, 15, y);
    y += questionLines.length * 4.5 + 2;

    if (q.options && q.options.length > 0) {
      q.options.forEach((opt) => {
        ensurePageSpace(8);
        const optLines = doc.splitTextToSize(`${opt.id}. ${opt.text}`, contentWidth - 6);
        doc.text(optLines, 19, y);
        y += optLines.length * 4.2 + 1;
      });
      y += 3;
    }

    if (q.statements && q.statements.length > 0) {
      q.statements.forEach((stmt, idx) => {
        ensurePageSpace(9);
        const stmtLines = doc.splitTextToSize(
          `Pernyataan ${idx + 1}: ${stmt.text}   [  ] Benar   [  ] Salah`,
          contentWidth - 6,
        );
        doc.text(stmtLines, 19, y);
        y += stmtLines.length * 4.4 + 1.5;
      });
      y += 3;
    }
  }

  doc.save(
    `Naskah_Soal_PAI_BP_Kelas_${SCHOOL_CONFIG.KELAS}_${SCHOOL_CONFIG.SEKOLAH.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
  );
}

export function downloadBlueprintPdf(questions: Question[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - 24;
  const summary = buildBlueprintSummary(questions);

  let y = drawSchoolHeader(doc, pageWidth, 12, 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MATRIKS KISI-KISI PENULISAN SOAL TES SUMATIF', pageWidth / 2, y, {
    align: 'center',
  });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Kurikulum Merdeka • Mata Pelajaran: ${SCHOOL_CONFIG.MATA_PELAJARAN} • Fase C / Kelas ${SCHOOL_CONFIG.KELAS}`,
    pageWidth / 2,
    y,
    { align: 'center' },
  );
  y += 6;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(12, y, contentWidth, 9, 1.5, 1.5, 'FD');

  const l1Count = summary.levelDistribution.find((l) => l.level === 'L1')?.count || 0;
  const l2Count = summary.levelDistribution.find((l) => l.level === 'L2')?.count || 0;
  const l3Count = summary.levelDistribution.find((l) => l.level === 'L3')?.count || 0;

  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Total Soal: ${questions.length} Butir   |   Distribusi Kognitif: L1 (${l1Count}) · L2 (${l2Count}) · L3 (${l3Count})   |   Elemen: ${summary.elemenDistribution.map((e) => `${e.elemen} (${e.count})`).join(', ')}`,
    16,
    y + 5.8,
  );
  y += 13;

  const columns: { title: string; width: number; align: 'left' | 'center' }[] = [
    { title: 'No', width: 9, align: 'center' },
    { title: 'Elemen / CP', width: 34, align: 'left' },
    { title: 'Tujuan Pembelajaran', width: 65, align: 'left' },
    { title: 'Materi Pokok', width: 38, align: 'left' },
    { title: 'Indikator Soal', width: 81, align: 'left' },
    { title: 'Level', width: 14, align: 'center' },
    { title: 'Kesukaran', width: 18, align: 'center' },
    { title: 'Bentuk', width: 14, align: 'center' },
  ];

  const drawHeaderRow = (headerY: number) => {
    doc.setFillColor(15, 118, 110);
    doc.rect(12, headerY, contentWidth, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    let colX = 12;
    columns.forEach((col) => {
      const textX = col.align === 'center' ? colX + col.width / 2 : colX + 1.5;
      doc.text(col.title, textX, headerY + 4.7, { align: col.align });
      colX += col.width;
    });
    doc.setTextColor(15, 23, 42);
  };

  drawHeaderRow(y);
  y += 7;

  summary.blueprints.forEach((row, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    const tpLines = doc.splitTextToSize(row.tujuanPembelajaran, columns[2].width - 3);
    const matLines = doc.splitTextToSize(row.materiPokok, columns[3].width - 3);
    const indLines = doc.splitTextToSize(row.indikatorSoal, columns[4].width - 3);
    const elLines = doc.splitTextToSize(row.elemen, columns[1].width - 3);
    const maxLines = Math.max(
      tpLines.length,
      matLines.length,
      indLines.length,
      elLines.length,
      1,
    );
    const rowHeight = Math.max(6.5, maxLines * 3.4 + 3);

    if (y + rowHeight > pageHeight - 16) {
      doc.addPage();
      y = 14;
      drawHeaderRow(y);
      y += 7;
    }

    const isEven = idx % 2 === 0;
    doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
    doc.rect(12, y, contentWidth, rowHeight, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(12, y, contentWidth, rowHeight, 'S');

    let colX = 12;
    const drawCell = (text: string | string[], colIdx: number, bold = false) => {
      const col = columns[colIdx];
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      const textX = col.align === 'center' ? colX + col.width / 2 : colX + 1.5;
      doc.text(text, textX, y + 4, { align: col.align });
      colX += col.width;
    };

    drawCell(String(row.noSoal), 0, true);
    drawCell(elLines, 1);
    drawCell(tpLines, 2);
    drawCell(matLines, 3);
    drawCell(indLines, 4);
    drawCell(row.levelKognitif, 5, true);
    drawCell(row.difficulty, 6);
    drawCell(row.bentukSoal.includes('PGK') ? 'PGK' : 'PG', 7);

    y += rowHeight;
  });

  if (y + 34 > pageHeight - 10) {
    doc.addPage();
    y = 16;
  } else {
    y += 8;
  }

  const dateStr = formatIndonesianDate();
  const rightX = pageWidth - 12 - 65;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Mengetahui,', 24, y);
  doc.text('Kepala Sekolah,', 24, y + 4.5);
  doc.text(`${SCHOOL_CONFIG.KOTA}, ${dateStr}`, rightX, y);
  doc.text('Guru Mata Pelajaran,', rightX, y + 4.5);

  const lineY = y + 21;
  doc.setFont('helvetica', 'bold');
  doc.text(SCHOOL_CONFIG.KEPALA_SEKOLAH, 24, lineY);
  doc.line(24, lineY + 1, 76, lineY + 1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NIP. ${SCHOOL_CONFIG.NIP_KEPALA_SEKOLAH}`, 24, lineY + 5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(SCHOOL_CONFIG.GURU, rightX, lineY);
  doc.line(rightX, lineY + 1, rightX + 52, lineY + 1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `${SCHOOL_CONFIG.LABEL_NIP_GURU}. ${SCHOOL_CONFIG.NIP_GURU}`,
    rightX,
    lineY + 5,
  );

  doc.save(`Kisi_Kisi_PAI_BP_Kelas_${SCHOOL_CONFIG.KELAS}.pdf`);
}

export function downloadResultsRecapPdf(results: ExamResult[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - 24;

  const total = results.length;
  const passed = results.filter(
    (r) => r.status === 'Lulus' || r.nilai >= SCHOOL_CONFIG.KKTP,
  ).length;
  const failed = total - passed;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
  const avg =
    total > 0
      ? (results.reduce((sum, r) => sum + (r.nilai || 0), 0) / total).toFixed(1)
      : '0';
  const maxScore = total > 0 ? Math.max(...results.map((r) => r.nilai || 0)) : 0;
  const minScore = total > 0 ? Math.min(...results.map((r) => r.nilai || 0)) : 0;

  let y = drawSchoolHeader(doc, pageWidth, 12, 14);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('DAFTAR REKAPITULASI NILAI HASIL TES SUMATIF', pageWidth / 2, y, {
    align: 'center',
  });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Mata Pelajaran: ${SCHOOL_CONFIG.MATA_PELAJARAN} • Materi: ${SCHOOL_CONFIG.MATERI} • Kelas ${SCHOOL_CONFIG.KELAS} • KKTP: ${SCHOOL_CONFIG.KKTP}`,
    pageWidth / 2,
    y,
    { align: 'center' },
  );
  y += 6;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(12, y, contentWidth, 14, 1.5, 1.5, 'FD');

  const kpis = [
    { label: 'Total Peserta', val: `${total} Siswa` },
    { label: 'Jumlah Lulus', val: `${passed} Siswa (${passRate}%)` },
    { label: 'Belum Lulus', val: `${failed} Siswa` },
    { label: 'Rata-rata Nilai', val: avg },
    { label: 'Tertinggi / Terendah', val: `${maxScore} / ${minScore}` },
  ];

  const kpiW = contentWidth / kpis.length;
  kpis.forEach((kpi, idx) => {
    const cx = 12 + idx * kpiW + kpiW / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, cx, y + 5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text(kpi.val, cx, y + 10.5, { align: 'center' });
  });

  doc.setTextColor(0, 0, 0);
  y += 18;

  const columns: {
    key: string;
    title: string;
    width: number;
    align: 'left' | 'center';
  }[] = [
    { key: 'no', title: 'No', width: 9, align: 'center' },
    { key: 'noAbsen', title: 'Absen', width: 13, align: 'center' },
    { key: 'nama', title: 'Nama Siswa', width: 56, align: 'left' },
    { key: 'kelas', title: 'Kelas', width: 12, align: 'center' },
    { key: 'benar', title: 'Benar', width: 13, align: 'center' },
    { key: 'salah', title: 'Salah', width: 13, align: 'center' },
    { key: 'nilai', title: 'Nilai', width: 14, align: 'center' },
    { key: 'status', title: 'Keterangan', width: 24, align: 'center' },
    { key: 'timestamp', title: 'Waktu Submit', width: 32, align: 'center' },
  ];

  const drawHeader = (headerY: number) => {
    doc.setFillColor(15, 118, 110);
    doc.rect(12, headerY, contentWidth, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    let colX = 12;
    columns.forEach((col) => {
      const tx = col.align === 'center' ? colX + col.width / 2 : colX + 2;
      doc.text(col.title, tx, headerY + 4.8, { align: col.align });
      colX += col.width;
    });
    doc.setTextColor(0, 0, 0);
  };

  drawHeader(y);
  y += 7;

  if (results.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 100);
    doc.text('Belum ada data nilai siswa yang tersimpan.', pageWidth / 2, y + 8, {
      align: 'center',
    });
    y += 16;
  } else {
    results.forEach((res, idx) => {
      if (y + 6.5 > pageHeight - 38) {
        doc.addPage();
        y = 15;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text('Lanjutan Rekapitulasi Nilai Siswa:', 12, y - 2);
        drawHeader(y);
        y += 7;
      }

      const isEven = idx % 2 === 0;
      doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
      doc.rect(12, y, contentWidth, 6.5, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.rect(12, y, contentWidth, 6.5, 'S');

      const rowPassed = res.status === 'Lulus' || res.nilai >= SCHOOL_CONFIG.KKTP;
      let colX = 12;

      columns.forEach((col) => {
        let cellText = '';
        if (col.key === 'no') cellText = String(idx + 1);
        else if (col.key === 'noAbsen') cellText = String(res.noAbsen || '-');
        else if (col.key === 'nama') cellText = res.nama || '-';
        else if (col.key === 'kelas') cellText = res.kelas || SCHOOL_CONFIG.KELAS;
        else if (col.key === 'benar') cellText = String(res.benar ?? 0);
        else if (col.key === 'salah') cellText = String(res.salah ?? 0);
        else if (col.key === 'nilai') cellText = String(res.nilai ?? 0);
        else if (col.key === 'status') {
          cellText =
            res.submissionReason === 'violation_limit'
              ? 'Auto-Submit'
              : (res.violationsCount ?? 0) > 0
                ? rowPassed
                  ? `Lulus (!${res.violationsCount}x)`
                  : `Remedial (!${res.violationsCount}x)`
                : rowPassed
                  ? 'Lulus'
                  : 'Remedial';
        } else if (col.key === 'timestamp') {
          cellText = (res.timestamp || '-').substring(0, 16);
        }

        doc.setFont('helvetica', col.key === 'nilai' ? 'bold' : 'normal');
        doc.setFontSize(7.8);

        if (col.key === 'status') {
          if (res.submissionReason === 'violation_limit') {
            doc.setTextColor(220, 38, 38);
          } else {
            doc.setTextColor(rowPassed ? 22 : 185, rowPassed ? 101 : 28, rowPassed ? 52 : 28);
          }
        } else if (col.key === 'nilai') {
          doc.setTextColor(rowPassed ? 15 : 185, rowPassed ? 23 : 28, rowPassed ? 42 : 28);
        } else {
          doc.setTextColor(30, 41, 59);
        }

        const tx = col.align === 'center' ? colX + col.width / 2 : colX + 2;
        if (col.key === 'nama') {
          const fitted = doc.splitTextToSize(cellText, col.width - 3)[0] || cellText;
          doc.text(fitted, tx, y + 4.5);
        } else {
          doc.text(cellText, tx, y + 4.5, { align: col.align });
        }
        colX += col.width;
      });

      doc.setTextColor(0, 0, 0);
      y += 6.5;
    });
  }

  if (y + 38 > pageHeight - 16) {
    doc.addPage();
    y = 18;
  } else {
    y += 8;
  }

  const dateStr = formatIndonesianDate();
  const rightX = pageWidth - 12 - 55;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Mengetahui,', 20, y);
  doc.text('Kepala Sekolah,', 20, y + 4.5);
  doc.text(`${SCHOOL_CONFIG.KOTA}, ${dateStr}`, rightX, y);
  doc.text('Guru Mata Pelajaran,', rightX, y + 4.5);

  const lineY = y + 23;
  doc.setFont('helvetica', 'bold');
  doc.text(SCHOOL_CONFIG.KEPALA_SEKOLAH, 20, lineY);
  doc.line(20, lineY + 1, 70, lineY + 1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NIP. ${SCHOOL_CONFIG.NIP_KEPALA_SEKOLAH}`, 20, lineY + 5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(SCHOOL_CONFIG.GURU, rightX, lineY);
  doc.line(rightX, lineY + 1, rightX + 50, lineY + 1);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`${SCHOOL_CONFIG.LABEL_NIP_GURU}. ${SCHOOL_CONFIG.NIP_GURU}`, rightX, lineY + 5);

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Dokumen Rekapitulasi Nilai Resmi • ${SCHOOL_CONFIG.SEKOLAH} • Dicetak otomatis sistem`,
      12,
      pageHeight - 6,
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - 12, pageHeight - 6, {
      align: 'right',
    });
  }

  doc.save(`Rekap_Nilai_Tes_Sumatif_PAI_BP_Kelas_${SCHOOL_CONFIG.KELAS}.pdf`);
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet';
}

function createAutoWidthSheet(
  rows: (string | number)[][],
  minWidth = 10,
  maxWidth = 44,
): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const colCount = rows[0]?.length || 0;
  const cols: { wch: number }[] = [];

  for (let c = 0; c < colCount; c++) {
    let w = minWidth;
    for (let r = 0; r < rows.length; r++) {
      const val = rows[r]?.[c];
      const len = String(val ?? '').length + 2;
      if (len > w) w = len;
    }
    cols.push({ wch: Math.min(w, maxWidth) });
  }

  ws['!cols'] = cols;
  if (rows.length > 1 && colCount > 0) {
    ws['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: rows.length - 1, c: colCount - 1 },
      }),
    };
  }
  return ws;
}

function formatIntegrityFields(result: ExamResult) {
  const statusSubmit =
    result.submissionReason === 'violation_limit'
      ? 'Auto-Submit (Batas Pelanggaran 3x)'
      : result.submissionReason === 'time_up'
        ? 'Auto-Submit (Waktu Habis)'
        : 'Submit Normal';

  const catatan =
    result.terminationNote ||
    (result.violationsCount && result.violationsCount > 0
      ? `${result.violationsCount}x peringatan pindah tab`
      : 'Bersih');

  const logHistory =
    result.violationLogs && result.violationLogs.length > 0
      ? result.violationLogs.map((v) => `${v.timestamp} (${v.reason})`).join('; ')
      : '-';

  return { statusSubmit, catatan, logHistory };
}

export function downloadResultsExcel(results: ExamResult[]): void {
  const wb = XLSX.utils.book_new();

  const header = [
    'No',
    'Timestamp',
    'Nama Siswa',
    'Mata Pelajaran',
    'Kelas',
    'Nomor Absen',
    'Tanggal Lahir',
    'Benar',
    'Salah',
    'Nilai',
    'Status',
    'Durasi Pengerjaan',
    'Jumlah Pelanggaran',
    'Status Pengerjaan',
    'Catatan Integritas',
  ];

  const rows = results.map((res, idx) => {
    const passed = res.status === 'Lulus' || (res.nilai ?? 0) >= SCHOOL_CONFIG.KKTP;
    const { statusSubmit, catatan } = formatIntegrityFields(res);
    return [
      idx + 1,
      res.timestamp || '-',
      res.nama || '-',
      res.mataPelajaran || SCHOOL_CONFIG.MATA_PELAJARAN,
      res.kelas || SCHOOL_CONFIG.KELAS,
      res.noAbsen || '-',
      res.tglLahir || '-',
      Number(res.benar ?? 0),
      Number(res.salah ?? 0),
      Number(res.nilai ?? 0),
      passed ? 'Lulus' : 'Belum Lulus',
      res.durasiPengerjaan || '-',
      Number(res.violationsCount ?? 0),
      statusSubmit,
      catatan,
    ];
  });

  XLSX.utils.book_append_sheet(
    wb,
    createAutoWidthSheet([header, ...rows]),
    sanitizeSheetName('Rekap Nilai'),
  );

  const total = results.length;
  const passed = results.filter(
    (r) => r.status === 'Lulus' || (r.nilai ?? 0) >= SCHOOL_CONFIG.KKTP,
  ).length;
  const failed = total - passed;
  const avg =
    total > 0
      ? Math.round((results.reduce((s, r) => s + (r.nilai ?? 0), 0) / total) * 10) / 10
      : 0;
  const sorted = [...results].sort((a, b) => (b.nilai ?? 0) - (a.nilai ?? 0));
  const maxScore = sorted[0]?.nilai ?? 0;
  const minScore = sorted[sorted.length - 1]?.nilai ?? 0;

  const summaryRows: (string | number)[][] = [
    ['Ringkasan Statistik Asesmen', 'Keterangan'],
    ['Sekolah', SCHOOL_CONFIG.SEKOLAH],
    ['Mata Pelajaran', SCHOOL_CONFIG.MATA_PELAJARAN],
    ['Kelas / Fase', `Kelas ${SCHOOL_CONFIG.KELAS} / Fase C`],
    ['KKTP', SCHOOL_CONFIG.KKTP],
    ['Total Peserta', total],
    ['Jumlah Lulus', passed],
    ['Perlu Remedial', failed],
    ['Rata-Rata Nilai', avg],
    ['Nilai Tertinggi', maxScore],
    ['Nilai Terendah', minScore],
  ];

  XLSX.utils.book_append_sheet(
    wb,
    createAutoWidthSheet(summaryRows, 20, 50),
    sanitizeSheetName('Ringkasan Statistik'),
  );

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    `Rekap_Nilai_PAI_BP_Kelas_${SCHOOL_CONFIG.KELAS}_${dateTag}.xlsx`,
  );
}

export function downloadItemAnalysisExcel(
  results: ExamResult[],
  questions: Question[],
): void {
  const wb = XLSX.utils.book_new();
  const analysis = computeItemAnalysis(questions, results);

  const matrixHeader = [
    'No',
    'Absen',
    'Nama Siswa',
    'Kelas',
    ...questions.map((_, idx) => `S${idx + 1}`),
    'Benar',
    'Nilai',
    'Status',
    'Durasi',
    'Pelanggaran',
    'Timestamp',
  ];

  const matrixRows = results.map((res, idx) => {
    const passed = res.status === 'Lulus' || (res.nilai ?? 0) >= SCHOOL_CONFIG.KKTP;
    const itemScores = questions.map((q) => {
      const resp = res.itemResponses?.[q.id];
      return resp ? Number(resp.score ?? 0) : '-';
    });
    return [
      idx + 1,
      res.noAbsen || '-',
      res.nama || '-',
      res.kelas || SCHOOL_CONFIG.KELAS,
      ...itemScores,
      Number(res.benar ?? 0),
      Number(res.nilai ?? 0),
      passed ? 'Lulus' : 'Belum Lulus',
      res.durasiPengerjaan || '-',
      Number(res.violationsCount ?? 0),
      res.timestamp || '-',
    ];
  });

  const footerCorrect = [
    '',
    '',
    'Jumlah Benar per Soal',
    '',
    ...analysis.map((a) => a.correctCount),
    '',
    '',
    '',
    '',
    '',
    '',
  ];
  const footerPct = [
    '',
    '',
    'Ketercapaian (%)',
    '',
    ...analysis.map((a) => a.persentaseKetercapaian),
    '',
    '',
    '',
    '',
    '',
    '',
  ];
  const footerDiff = [
    '',
    '',
    'Kesukaran Empiris',
    '',
    ...analysis.map((a) => a.klasifikasiKesukaran),
    '',
    '',
    '',
    '',
    '',
    '',
  ];
  const footerDisc = [
    '',
    '',
    'Daya Pembeda (D)',
    '',
    ...analysis.map((a) => a.dayaPembeda),
    '',
    '',
    '',
    '',
    '',
    '',
  ];

  XLSX.utils.book_append_sheet(
    wb,
    createAutoWidthSheet(
      [matrixHeader, ...matrixRows, footerCorrect, footerPct, footerDiff, footerDisc],
      6,
      32,
    ),
    sanitizeSheetName('Matriks Jawaban'),
  );

  const statsHeader = [
    'No Soal',
    'Elemen',
    'Topik / Materi Pokok',
    'Level Kognitif',
    'Kunci Jawaban',
    'Jumlah Benar',
    'Jumlah Salah',
    'Ketercapaian (%)',
    'Indeks Kesukaran (P)',
    'Klasifikasi Kesukaran',
    'Daya Pembeda (D)',
    'Interpretasi',
    'Rekomendasi',
  ];

  const statsRows = analysis.map((a) => [
    a.questionNumber,
    a.elemen,
    a.topic,
    a.levelKognitif,
    a.correctAnswerDisplay,
    a.correctCount,
    a.incorrectCount,
    a.persentaseKetercapaian,
    a.indeksKesukaran,
    a.klasifikasiKesukaran,
    a.dayaPembeda,
    a.interpretasiDayaPembeda,
    a.rekomendasi,
  ]);

  XLSX.utils.book_append_sheet(
    wb,
    createAutoWidthSheet([statsHeader, ...statsRows], 10, 42),
    sanitizeSheetName('Statistik Butir Soal'),
  );

  const integrityHeader = [
    'No',
    'Absen',
    'Nama Siswa',
    'Kelas',
    'Mata Pelajaran',
    'Benar',
    'Salah',
    'Nilai',
    'Status',
    'Pelanggaran',
    'Status Pengerjaan',
    'Catatan Integritas',
    'Riwayat Waktu Pelanggaran',
    'Timestamp',
  ];

  const integrityRows = results.map((res, idx) => {
    const passed = res.status === 'Lulus' || (res.nilai ?? 0) >= SCHOOL_CONFIG.KKTP;
    const { statusSubmit, catatan, logHistory } = formatIntegrityFields(res);
    return [
      idx + 1,
      res.noAbsen || '-',
      res.nama || '-',
      res.kelas || SCHOOL_CONFIG.KELAS,
      res.mataPelajaran || SCHOOL_CONFIG.MATA_PELAJARAN,
      Number(res.benar ?? 0),
      Number(res.salah ?? 0),
      Number(res.nilai ?? 0),
      passed ? 'Lulus' : 'Belum Lulus',
      Number(res.violationsCount ?? 0),
      statusSubmit,
      catatan,
      logHistory,
      res.timestamp || '-',
    ];
  });

  XLSX.utils.book_append_sheet(
    wb,
    createAutoWidthSheet([integrityHeader, ...integrityRows], 10, 48),
    sanitizeSheetName('Rekap Nilai & Integritas'),
  );

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    `Matriks_Analisis_Butir_Soal_Kelas_${SCHOOL_CONFIG.KELAS}_${dateTag}.xlsx`,
  );
}
