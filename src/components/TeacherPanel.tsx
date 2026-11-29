import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Code2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { SCHOOL_CONFIG, STORAGE_KEYS } from '../constants';
import {
  buildBlueprintSummary,
  computeItemAnalysis,
  formatCorrectAnswer,
} from '../services/analysisService';
import {
  downloadBlueprintPdf,
  downloadItemAnalysisExcel,
  downloadQuestionPaperPdf,
  downloadResultsExcel,
  downloadResultsRecapPdf,
  downloadStudentResultPdf,
} from '../services/exportService';
import {
  clearAllResults,
  deleteExamResult,
  fetchAllResults,
  getGasUrl,
  setGasUrl,
} from '../services/storageService';
import type { ExamResult, Question } from '../types';
import { GasGuideModal, QuestionEditorModal } from './TeacherModals';

interface TeacherPanelProps {
  questions: Question[];
  onUpdateQuestion: (updated: Question) => void;
  onResetDefaultQuestions: () => void;
  allowReview: boolean;
  onToggleAllowReview: (enabled: boolean) => void;
  strictSecurityMode: boolean;
  onToggleStrictSecurityMode: (enabled: boolean) => void;
}

type TeacherTab = 'rekap' | 'kisikisi' | 'banksoal' | 'analisis' | 'pengaturan';
type SortField = 'timestamp' | 'nilai' | 'noAbsen' | 'nama';

export function TeacherPanel({
  questions,
  onUpdateQuestion,
  onResetDefaultQuestions,
  allowReview,
  onToggleAllowReview,
  strictSecurityMode,
  onToggleStrictSecurityMode,
}: TeacherPanelProps) {
  const [activeTab, setActiveTab] = useState<TeacherTab>('rekap');
  const [results, setResults] = useState<ExamResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBackgroundSyncing, setIsBackgroundSyncing] = useState(false);
  const [syncWarning, setSyncWarning] = useState('');
  const [toast, setToast] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const [liveSyncEnabled, setLiveSyncEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LIVE_SYNC);
      return saved === null || saved === 'true';
    } catch {
      return true;
    }
  });
  const [lastSyncTime, setLastSyncTime] = useState('');

  // Rekap filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMapel, setFilterMapel] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');
  const [sortBy, setSortBy] = useState<SortField>('timestamp');
  const [sortAsc, setSortAsc] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // Modals in Rekap
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExamResult | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [clearAllConfirmText, setClearAllConfirmText] = useState('');
  const [isClearingAll, setIsClearingAll] = useState(false);

  // Kisi-kisi filters
  const [kisiSearch, setKisiSearch] = useState('');
  const [kisiElemen, setKisiElemen] = useState('Semua');
  const [kisiLevel, setKisiLevel] = useState('Semua');

  // Bank Soal filters & modals
  const [bankSearch, setBankSearch] = useState('');
  const [bankElemen, setBankElemen] = useState('Semua');
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [showResetQuestionsModal, setShowResetQuestionsModal] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Settings
  const [gasUrlInput, setGasUrlInput] = useState(() => getGasUrl());
  const [showGasGuideModal, setShowGasGuideModal] = useState(false);

  const showToast = useCallback(
    (type: 'success' | 'info' | 'error', message: string) => {
      setToast({ type, message });
      window.setTimeout(() => setToast(null), 4500);
    },
    [],
  );

  const loadResults = useCallback(async (silent = false) => {
    if (silent) {
      setIsBackgroundSyncing(true);
    } else {
      setIsLoading(true);
    }
    try {
      const { results: fetched, source } = await fetchAllResults();
      setResults(fetched);
      setLastSyncTime(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
      setSyncWarning(
        source === 'local'
          ? 'Menampilkan data penyimpanan lokal. Pastikan URL Google Apps Script aktif untuk sinkronisasi lintas perangkat.'
          : '',
      );
    } catch {
      setSyncWarning('Gagal menyinkronkan data dengan Google Spreadsheet.');
    } finally {
      setIsLoading(false);
      setIsBackgroundSyncing(false);
    }
  }, []);

  useEffect(() => {
    void loadResults(false);
  }, [loadResults]);

  useEffect(() => {
    const handleNewSubmission = () => void loadResults(true);
    window.addEventListener('sd2_exam_submitted', handleNewSubmission);

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(STORAGE_KEYS.SYNC_CHANNEL);
      channel.onmessage = () => void loadResults(true);
    }

    const interval = liveSyncEnabled
      ? window.setInterval(() => void loadResults(true), 20000)
      : undefined;

    return () => {
      window.removeEventListener('sd2_exam_submitted', handleNewSubmission);
      if (channel) channel.close();
      if (interval) window.clearInterval(interval);
    };
  }, [liveSyncEnabled, loadResults]);

  const mapelOptions = useMemo(() => {
    const set = new Set<string>();
    results.forEach((r) => set.add(r.mataPelajaran || SCHOOL_CONFIG.MATA_PELAJARAN));
    return Array.from(set);
  }, [results]);

  const kpiStats = useMemo(() => {
    const total = results.length;
    const passed = results.filter(
      (r) => r.status === 'Lulus' || r.nilai >= SCHOOL_CONFIG.KKTP,
    ).length;
    return {
      total,
      passed,
      remedial: total - passed,
      avg:
        total > 0
          ? (results.reduce((s, r) => s + (r.nilai || 0), 0) / total).toFixed(1)
          : '0',
    };
  }, [results]);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = results.filter((r) => {
      const mapel = r.mataPelajaran || SCHOOL_CONFIG.MATA_PELAJARAN;
      const status =
        r.status === 'Lulus' || r.nilai >= SCHOOL_CONFIG.KKTP ? 'Lulus' : 'Belum Lulus';
      if (filterMapel !== 'Semua' && mapel !== filterMapel) return false;
      if (filterStatus !== 'Semua' && status !== filterStatus) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        String(r.noAbsen).toLowerCase().includes(q)
      );
    });

    return filtered.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'nilai') {
        cmp = (a.nilai || 0) - (b.nilai || 0);
      } else if (sortBy === 'noAbsen') {
        cmp = (Number(a.noAbsen) || 0) - (Number(b.noAbsen) || 0);
      } else if (sortBy === 'nama') {
        cmp = a.nama.localeCompare(b.nama);
      } else {
        cmp = (a.timestamp || '').localeCompare(b.timestamp || '');
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [results, searchQuery, filterMapel, filterStatus, sortBy, sortAsc]);

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const paginatedResults = filteredResults.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterMapel, filterStatus]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(field === 'nama' || field === 'noAbsen');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteExamResult(
        deleteTarget.timestamp,
        deleteTarget.nama,
        deleteTarget.mataPelajaran,
      );
      setResults((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast('success', `Data siswa ${deleteTarget.nama} berhasil dihapus.`);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmClearAll = async () => {
    if (clearAllConfirmText.trim().toUpperCase() !== 'HAPUS') return;
    setIsClearingAll(true);
    try {
      const res = await clearAllResults(
        filterMapel === 'Semua' ? SCHOOL_CONFIG.MATA_PELAJARAN : filterMapel,
        filterMapel === 'Semua',
      );
      setShowClearAllModal(false);
      setClearAllConfirmText('');
      showToast('info', res.message);
      await loadResults(true);
    } finally {
      setIsClearingAll(false);
    }
  };

  const blueprintSummary = useMemo(
    () => buildBlueprintSummary(questions),
    [questions],
  );
  const itemAnalysisRows = useMemo(
    () => computeItemAnalysis(questions, results),
    [questions, results],
  );
  const elemenList = useMemo(
    () => Array.from(new Set(questions.map((q) => q.elemen))),
    [questions],
  );

  const filteredBlueprints = useMemo(() => {
    const q = kisiSearch.trim().toLowerCase();
    return blueprintSummary.blueprints.filter((row) => {
      if (kisiElemen !== 'Semua' && row.elemen !== kisiElemen) return false;
      if (kisiLevel !== 'Semua' && row.levelKognitif !== kisiLevel) return false;
      if (!q) return true;
      return (
        row.materiPokok.toLowerCase().includes(q) ||
        row.indikatorSoal.toLowerCase().includes(q) ||
        row.tujuanPembelajaran.toLowerCase().includes(q)
      );
    });
  }, [blueprintSummary, kisiSearch, kisiElemen, kisiLevel]);

  const filteredBankQuestions = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return questions.filter((item) => {
      if (bankElemen !== 'Semua' && item.elemen !== bankElemen) return false;
      if (!q) return true;
      return (
        item.text.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        String(item.id).includes(q)
      );
    });
  }, [questions, bankSearch, bankElemen]);

  const handleDownloadQuestionsPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      await downloadQuestionPaperPdf(questions);
      showToast('success', 'Naskah soal PDF berhasil diunduh.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleSaveGasUrl = (e: FormEvent) => {
    e.preventDefault();
    setGasUrl(gasUrlInput);
    showToast('success', 'URL Google Apps Script berhasil diperbarui.');
    void loadResults(true);
  };

  const tabs: { id: TeacherTab; label: string; icon: ReactNode }[] = [
    { id: 'rekap', label: 'Rekap Nilai', icon: <Users className="w-4 h-4" /> },
    { id: 'kisikisi', label: 'Kisi-Kisi Soal', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'banksoal', label: 'Bank Soal & Cetak', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'analisis', label: 'Analisis Butir', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'pengaturan', label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Panel Guru &amp; Manajemen Asesmen
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {SCHOOL_CONFIG.SEKOLAH} · {SCHOOL_CONFIG.MATA_PELAJARAN} · Kelas{' '}
            {SCHOOL_CONFIG.KELAS}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const next = !liveSyncEnabled;
              setLiveSyncEnabled(next);
              try {
                localStorage.setItem(STORAGE_KEYS.LIVE_SYNC, String(next));
              } catch {
                // Ignore storage write error
              }
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
              liveSyncEnabled
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
            }`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isBackgroundSyncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {liveSyncEnabled
                ? `Live Auto-Sync${lastSyncTime ? ` · ${lastSyncTime}` : ''}`
                : 'Auto-Sync Dijeda'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void loadResults(false)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Muat Ulang Data</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-slate-100 border-slate-300 text-slate-800'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="p-1 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {syncWarning && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          <span>{syncWarning}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                active
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'rekap' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
              <span className="text-xs font-medium text-slate-500 block">
                Total Peserta Didik
              </span>
              <span className="text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
                {kpiStats.total}
              </span>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
              <span className="text-xs font-medium text-slate-500 block">
                Tuntas (≥ {SCHOOL_CONFIG.KKTP})
              </span>
              <span className="text-2xl font-bold text-emerald-700 tabular-nums mt-1 block">
                {kpiStats.passed}
              </span>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
              <span className="text-xs font-medium text-slate-500 block">
                Perlu Remedial
              </span>
              <span className="text-2xl font-bold text-amber-700 tabular-nums mt-1 block">
                {kpiStats.remedial}
              </span>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
              <span className="text-xs font-medium text-slate-500 block">
                Rata-Rata Nilai
              </span>
              <span className="text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
                {kpiStats.avg}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama atau nomor absen..."
                  className="flex-1 min-w-[200px] max-w-xs px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[40px]"
                />
                <select
                  aria-label="Filter mata pelajaran"
                  value={filterMapel}
                  onChange={(e) => setFilterMapel(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white min-h-[40px]"
                >
                  <option value="Semua">Semua Mapel</option>
                  {mapelOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter status kelulusan"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white min-h-[40px]"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Lulus">Lulus</option>
                  <option value="Belum Lulus">Belum Lulus</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadResultsRecapPdf(filteredResults)}
                  disabled={filteredResults.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-45 rounded-xl cursor-pointer whitespace-nowrap min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadResultsExcel(filteredResults)}
                  disabled={filteredResults.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 rounded-xl cursor-pointer whitespace-nowrap min-h-[40px]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowClearAllModal(true)}
                  disabled={results.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-45 rounded-xl cursor-pointer whitespace-nowrap min-h-[40px]"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hapus Semua</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3 text-center w-12">No</th>
                    <th
                      onClick={() => handleSort('timestamp')}
                      className="py-3 px-3 cursor-pointer hover:bg-slate-100"
                    >
                      Waktu
                    </th>
                    <th
                      onClick={() => handleSort('nama')}
                      className="py-3 px-3 cursor-pointer hover:bg-slate-100"
                    >
                      Nama Siswa
                    </th>
                    <th className="py-3 px-3">Mata Pelajaran</th>
                    <th
                      onClick={() => handleSort('noAbsen')}
                      className="py-3 px-3 text-center cursor-pointer hover:bg-slate-100"
                    >
                      Absen
                    </th>
                    <th className="py-3 px-3 text-center">Benar</th>
                    <th className="py-3 px-3 text-center">Salah</th>
                    <th
                      onClick={() => handleSort('nilai')}
                      className="py-3 px-3 text-center cursor-pointer hover:bg-slate-100"
                    >
                      Nilai
                    </th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">Integritas</th>
                    <th className="py-3 px-3 text-center w-28">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {isLoading ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-500">
                        Memuat data hasil tes...
                      </td>
                    </tr>
                  ) : paginatedResults.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-500">
                        {results.length === 0
                          ? 'Belum ada data nilai peserta didik yang tersimpan.'
                          : 'Tidak ada data yang cocok dengan filter pencarian.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedResults.map((res, idx) => {
                      const passed =
                        res.status === 'Lulus' || res.nilai >= SCHOOL_CONFIG.KKTP;
                      return (
                        <tr key={res.id} className="hover:bg-slate-50">
                          <td className="py-3 px-3 text-center font-mono tabular-nums text-slate-500">
                            {(currentPage - 1) * pageSize + idx + 1}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {res.timestamp}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900">
                            {res.nama}
                          </td>
                          <td className="py-3 px-3 text-slate-600">
                            {res.mataPelajaran || SCHOOL_CONFIG.MATA_PELAJARAN}
                          </td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums">
                            {res.noAbsen}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                            {res.benar}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-rose-700 tabular-nums">
                            {res.salah}
                          </td>
                          <td
                            className={`py-3 px-3 text-center font-extrabold tabular-nums ${
                              passed ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {res.nilai}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {passed ? (
                              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Lulus
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                                <AlertTriangle
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                Remedial
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {res.submissionReason === 'violation_limit' ? (
                              <span className="inline-flex items-center gap-1 font-bold text-red-700">
                                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                                Auto-Submit (3x)
                              </span>
                            ) : (res.violationsCount ?? 0) > 0 ? (
                              <span className="text-amber-700 font-semibold tabular-nums">
                                {res.violationsCount}x Peringatan
                              </span>
                            ) : (
                              <span className="text-slate-500">Bersih</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedResult(res)}
                                title="Lihat detail hasil"
                                className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg cursor-pointer"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(res)}
                                title="Hapus data siswa"
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                <span className="tabular-nums">
                  Halaman {currentPage} dari {totalPages} ({filteredResults.length} data)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'kisikisi' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Matriks Kisi-Kisi Penulisan Soal
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Pemetaan Capaian Pembelajaran, Tujuan Pembelajaran, Indikator Soal, dan
                Level Kognitif ({questions.length} butir).
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadBlueprintPdf(questions)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap min-h-[42px]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Unduh PDF Kisi-Kisi Resmi</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-700">Distribusi Elemen / CP</h3>
              <div className="space-y-2.5">
                {blueprintSummary.elemenDistribution.map((item) => (
                  <div key={item.elemen} className="text-xs">
                    <div className="flex justify-between text-slate-700 mb-1">
                      <span className="truncate pr-2">{item.elemen}</span>
                      <span className="font-bold tabular-nums">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-700">
                Distribusi Level Kognitif
              </h3>
              <div className="space-y-2.5">
                {blueprintSummary.levelDistribution.map((item) => (
                  <div key={item.level} className="text-xs">
                    <div className="flex justify-between text-slate-700 mb-1">
                      <span>{item.label}</span>
                      <span className="font-bold tabular-nums">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-700">Tingkat Kesukaran</h3>
              <div className="space-y-2.5">
                {blueprintSummary.difficultyDistribution.map((item) => (
                  <div key={item.difficulty} className="text-xs">
                    <div className="flex justify-between text-slate-700 mb-1">
                      <span>{item.difficulty}</span>
                      <span className="font-bold tabular-nums">
                        {item.count} ({item.percentage}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-700"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={kisiSearch}
                onChange={(e) => setKisiSearch(e.target.value)}
                placeholder="Cari materi atau indikator..."
                className="flex-1 min-w-[200px] max-w-xs px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[40px]"
              />
              <select
                aria-label="Filter elemen kisi-kisi"
                value={kisiElemen}
                onChange={(e) => setKisiElemen(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white min-h-[40px]"
              >
                <option value="Semua">Semua Elemen</option>
                {elemenList.map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter level kognitif"
                value={kisiLevel}
                onChange={(e) => setKisiLevel(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white min-h-[40px]"
              >
                <option value="Semua">Semua Level</option>
                <option value="L1">L1 (LOTS)</option>
                <option value="L2">L2 (MOTS)</option>
                <option value="L3">L3 (HOTS)</option>
              </select>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3 text-center w-12">No</th>
                    <th className="py-3 px-3">Elemen / CP</th>
                    <th className="py-3 px-3">Tujuan Pembelajaran</th>
                    <th className="py-3 px-3">Materi Pokok</th>
                    <th className="py-3 px-3">Indikator Soal</th>
                    <th className="py-3 px-3 text-center">Level</th>
                    <th className="py-3 px-3 text-center">Kesukaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredBlueprints.map((row) => (
                    <tr key={row.noSoal} className="hover:bg-slate-50">
                      <td className="py-3 px-3 text-center font-mono font-bold tabular-nums">
                        {row.noSoal}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900">
                        {row.elemen}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {row.tujuanPembelajaran}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-800">
                        {row.materiPokok}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{row.indikatorSoal}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold">
                        {row.levelKognitif}
                      </td>
                      <td className="py-3 px-3 text-center">{row.difficulty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'banksoal' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Manajemen Bank Soal ({questions.length} Butir)
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Sunting redaksi soal, kunci jawaban, atau cetak naskah soal lengkap
                beserta ilustrasi dalam format PDF.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleDownloadQuestionsPdf()}
                disabled={isDownloadingPdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isDownloadingPdf ? 'Menyiapkan PDF...' : 'Cetak Naskah Soal (PDF)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowResetQuestionsModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reset Soal Default</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Cari teks soal, topik, atau nomor..."
                className="flex-1 min-w-[200px] max-w-xs px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[40px]"
              />
              <select
                aria-label="Filter elemen bank soal"
                value={bankElemen}
                onChange={(e) => setBankElemen(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white min-h-[40px]"
              >
                <option value="Semua">Semua Elemen</option>
                {elemenList.map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-slate-200">
              {filteredBankQuestions.map((q) => (
                <div
                  key={q.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-slate-900 tabular-nums">
                        Soal #{q.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{q.elemen}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.topic}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">
                        {q.levelKognitif} / {q.difficulty}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{q.text}</p>
                    <p className="text-xs text-emerald-700 font-semibold">
                      Kunci: {formatCorrectAnswer(q)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingQuestion(q)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl shrink-0 cursor-pointer self-start"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Soal</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'analisis' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Analisis Butir Soal (Teori Tes Klasik)
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Menghitung Indeks Kesukaran Empiris (P) dan Daya Pembeda (D) berdasarkan
                data respons peserta didik.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadItemAnalysisExcel(results, questions)}
              disabled={results.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-45 min-h-[42px]"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>Unduh Matriks Analisis (.xlsx)</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3 text-center w-12">No</th>
                    <th className="py-3 px-3">Elemen &amp; Materi</th>
                    <th className="py-3 px-3 text-center">Kunci</th>
                    <th className="py-3 px-3 text-center">Benar</th>
                    <th className="py-3 px-3 text-center">Salah</th>
                    <th className="py-3 px-3 text-center">Ketercapaian</th>
                    <th className="py-3 px-3 text-center">Kesukaran (P)</th>
                    <th className="py-3 px-3 text-center">Daya Pembeda (D)</th>
                    <th className="py-3 px-3">Rekomendasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {itemAnalysisRows.map((row) => (
                    <tr key={row.questionId} className="hover:bg-slate-50">
                      <td className="py-3 px-3 text-center font-mono font-bold tabular-nums">
                        {row.questionNumber}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-900 block">
                          {row.topic}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {row.elemen} · {row.levelKognitif}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold">
                        {row.correctAnswerDisplay}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                        {row.correctCount}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-rose-700 tabular-nums">
                        {row.incorrectCount}
                      </td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums">
                        {row.persentaseKetercapaian}%
                      </td>
                      <td className="py-3 px-3 text-center tabular-nums">
                        <span className="font-mono font-bold">{row.indeksKesukaran}</span>
                        <span className="text-[11px] text-slate-500 block">
                          {row.klasifikasiKesukaran}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center tabular-nums">
                        <span className="font-mono font-bold">{row.dayaPembeda}</span>
                        <span className="text-[11px] text-slate-500 block">
                          {row.interpretasiDayaPembeda}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{row.rekomendasi}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'pengaturan' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Pengaturan Pelaksanaan Ujian
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Atur keamanan ujian dan akses pembahasan setelah siswa selesai
                mengerjakan.
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Izinkan Siswa Melihat Pembahasan &amp; Kunci
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Jika diaktifkan, halaman laporan hasil tes siswa menampilkan kunci
                    jawaban dan pembahasan lengkap.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowReview}
                  onClick={() => onToggleAllowReview(!allowReview)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    allowReview ? 'bg-emerald-700' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      allowReview ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-start justify-between gap-4 pt-4 border-t border-slate-100">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Mode Pengawasan Ketat (Anti-Pindah Tab)
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Mengaktifkan layar penuh dan memantau perpindahan tab browser dengan
                    batas 3 kali pelanggaran sebelum auto-submit.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={strictSecurityMode}
                  onClick={() => onToggleStrictSecurityMode(!strictSecurityMode)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    strictSecurityMode ? 'bg-emerald-700' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      strictSecurityMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Sinkronisasi Google Spreadsheet
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Hubungkan aplikasi dengan URL Web App Google Apps Script sekolah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGasGuideModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl cursor-pointer whitespace-nowrap"
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Panduan &amp; Skrip GAS</span>
              </button>
            </div>

            <form
              onSubmit={handleSaveGasUrl}
              className="space-y-4 pt-2 border-t border-slate-100"
            >
              <div>
                <label
                  htmlFor="input-gas-url"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  URL Google Apps Script Web App (/exec)
                </label>
                <input
                  id="input-gas-url"
                  type="url"
                  value={gasUrlInput}
                  onChange={(e) => setGasUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3.5 py-2.5 text-xs font-mono rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGasUrlInput(SCHOOL_CONFIG.GOOGLE_APPS_SCRIPT_URL);
                    setGasUrl('');
                    showToast(
                      'info',
                      'URL Spreadsheet dikembalikan ke konfigurasi bawaan sekolah.',
                    );
                  }}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  Gunakan URL Bawaan Sekolah
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan URL</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Detail Hasil Peserta Didik
              </h3>
              <button
                type="button"
                onClick={() => setSelectedResult(null)}
                aria-label="Tutup detail hasil"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Nama Siswa</span>
                <span className="font-bold text-slate-900">{selectedResult.nama}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Nomor Absen / Kelas</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {selectedResult.noAbsen} / Kelas {selectedResult.kelas}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Tanggal Lahir</span>
                <span className="font-medium text-slate-800">
                  {selectedResult.tglLahir || '-'}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Waktu Pengerjaan</span>
                <span className="font-medium text-slate-800 tabular-nums">
                  {selectedResult.timestamp}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Benar / Salah / Nilai</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {selectedResult.benar} Benar · {selectedResult.salah} Salah · Nilai{' '}
                  {selectedResult.nilai}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => downloadStudentResultPdf(selectedResult)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Lembar Hasil (PDF)</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedResult(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h4 className="text-base font-bold text-slate-900">
              Hapus Data Nilai Siswa?
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Data atas nama <strong>{deleteTarget.nama}</strong> (Absen{' '}
              {deleteTarget.noAbsen}) akan dihapus dari daftar lokal dan Google
              Spreadsheet.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Data'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showClearAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h4 className="text-base font-bold text-slate-900">
              Konfirmasi Hapus Semua Data
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Tindakan ini akan menghapus seluruh rekapan nilai siswa pada filter aktif (
              {filterMapel}). Ketik <strong className="text-red-600">HAPUS</strong> untuk
              melanjutkan.
            </p>
            <input
              type="text"
              value={clearAllConfirmText}
              onChange={(e) => setClearAllConfirmText(e.target.value)}
              placeholder="Ketik HAPUS..."
              className="w-full px-3 py-2 text-xs sm:text-sm font-bold uppercase rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isClearingAll}
                onClick={() => {
                  setShowClearAllModal(false);
                  setClearAllConfirmText('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  isClearingAll ||
                  clearAllConfirmText.trim().toUpperCase() !== 'HAPUS'
                }
                onClick={() => void handleConfirmClearAll()}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer disabled:opacity-40"
              >
                {isClearingAll ? 'Menghapus...' : `Hapus Semua (${results.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {showResetQuestionsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h4 className="text-base font-bold text-slate-900">
              Kembalikan Soal ke Pengaturan Awal?
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Seluruh perubahan yang pernah Anda lakukan pada Bank Soal akan
              dikembalikan ke 50 soal standar bawaan.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetQuestionsModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDefaultQuestions();
                  setShowResetQuestionsModal(false);
                  showToast('success', 'Bank soal berhasil dikembalikan ke default.');
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Ya, Reset Soal
              </button>
            </div>
          </div>
        </div>
      )}

      <QuestionEditorModal
        question={editingQuestion}
        isOpen={Boolean(editingQuestion)}
        onClose={() => setEditingQuestion(null)}
        onSave={(updated) => {
          onUpdateQuestion(updated);
          showToast('success', `Soal #${updated.id} berhasil diperbarui.`);
        }}
      />

      <GasGuideModal
        isOpen={showGasGuideModal}
        onClose={() => setShowGasGuideModal(false)}
      />
    </section>
  );
}
