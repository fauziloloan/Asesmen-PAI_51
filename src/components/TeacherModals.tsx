import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Layers,
  Lock,
  Save,
  X,
} from 'lucide-react';
import { GAS_SCRIPT_TEMPLATE, SCHOOL_CONFIG } from '../constants';
import type {
  CognitiveLevel,
  DifficultyLevel,
  Question,
  QuestionOption,
  StatementItem,
} from '../types';

interface TeacherAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function TeacherAuthModal({
  isOpen,
  onClose,
  onSuccess,
}: TeacherAuthModalProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password === SCHOOL_CONFIG.ADMIN_PASSWORD) {
      setErrorMsg('');
      setPassword('');
      onSuccess();
    } else {
      setErrorMsg(
        'Kata sandi salah. Pastikan memasukkan kata sandi panel guru yang benar.',
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 relative">
        <button
          type="button"
          id="btn-close-auth-modal"
          onClick={onClose}
          aria-label="Tutup modal autentikasi"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Autentikasi Panel Guru</h3>
            <p className="text-xs text-slate-500">
              Masukkan kata sandi guru untuk mengelola rekap nilai dan bank soal.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="input-teacher-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Kata Sandi Guru
            </label>
            <div className="relative">
              <input
                id="input-teacher-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Masukkan kata sandi..."
                autoFocus
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 pr-11 min-h-[44px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1.5 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Akses khusus Dewan Guru / Administrator {SCHOOL_CONFIG.SEKOLAH}.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              id="btn-cancel-auth"
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer min-h-[42px]"
            >
              Batal
            </button>
            <button
              id="btn-submit-auth"
              type="submit"
              className="px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer min-h-[42px]"
            >
              Masuk Dashboard
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface GasGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GasGuideModal({ isOpen, onClose }: GasGuideModalProps) {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'arsitektur' | 'panduan'>('arsitektur');

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(GAS_SCRIPT_TEMPLATE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-xl border border-slate-200 max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                Integrasi 1 Spreadsheet untuk Banyak Mapel
              </h3>
              <p className="text-xs text-slate-500">
                Arsitektur Google Apps Script untuk merekap nilai lintas mata pelajaran
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 pt-3 gap-5 text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('arsitektur')}
            className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'arsitektur'
                ? 'border-emerald-700 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>Arsitektur Multi-Mapel</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('panduan')}
            className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'panduan'
                ? 'border-emerald-700 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Code2 className="w-4 h-4" aria-hidden="true" />
            <span>Panduan Pasang &amp; Skrip Lengkap</span>
          </button>
        </div>

        <div className="overflow-y-auto py-4 space-y-5 flex-1">
          {activeTab === 'arsitektur' ? (
            <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                <p className="font-bold mb-1">Auto Tab-Routing per Mata Pelajaran</p>
                <p className="text-xs text-emerald-900 leading-relaxed">
                  Satu file Google Spreadsheet dapat menampung banyak aplikasi asesmen
                  sekaligus. Skrip otomatis membuat dan mengarahkan baris nilai ke tab
                  lembar kerja berdasarkan nama mata pelajaran yang dikirim.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <p className="font-bold text-slate-900 mb-1">
                    Tab: PENDIDIKAN_AGAMA_ISLAM_BP
                  </p>
                  <p className="text-xs text-slate-600">
                    Menerima seluruh nilai siswa dari aplikasi Asesmen PAI &amp; BP
                    secara otomatis beserta kolom lengkap.
                  </p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <p className="font-bold text-slate-900 mb-1">
                    Dukungan Mapel Lainnya
                  </p>
                  <p className="text-xs text-slate-600">
                    Mendukung Matematika, IPAS, Bahasa Indonesia, Pendidikan Pancasila,
                    dan mapel lainnya dalam satu URL Web App.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-slate-700">
                <li>
                  Buka Google Spreadsheet baru, lalu klik menu{' '}
                  <strong>Ekstensi &rarr; Apps Script</strong>.
                </li>
                <li>
                  Hapus seluruh kode bawaan, lalu tempel skrip lengkap di bawah ini dan
                  simpan.
                </li>
                <li>
                  Klik <strong>Terapkan (Deploy) &rarr; Deployment baru</strong>, pilih
                  jenis <strong>Aplikasi web</strong>, setel akses menjadi{' '}
                  <strong>Siapa saja (Anyone)</strong>.
                </li>
                <li>
                  Salin URL Web App (<code className="font-mono">/exec</code>) dan simpan
                  pada tab Pengaturan di Panel Guru.
                </li>
              </ol>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 text-white hover:bg-slate-700 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Tersalin' : 'Salin Skrip'}</span>
                </button>
                <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-80 leading-relaxed">
                  {GAS_SCRIPT_TEMPLATE}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface QuestionEditorModalProps {
  question: Question | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: Question) => void;
}

export function QuestionEditorModal({
  question,
  isOpen,
  onClose,
  onSave,
}: QuestionEditorModalProps) {
  const [elemen, setElemen] = useState('');
  const [topic, setTopic] = useState('');
  const [levelKognitif, setLevelKognitif] = useState<CognitiveLevel>('L1');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Mudah');
  const [tujuanPembelajaran, setTujuanPembelajaran] = useState('');
  const [indikatorSoal, setIndikatorSoal] = useState('');
  const [text, setText] = useState('');
  const [explanation, setExplanation] = useState('');
  const [options, setOptions] = useState<QuestionOption[]>([]);
  const [pgCorrect, setPgCorrect] = useState('A');
  const [pgkCorrect, setPgkCorrect] = useState<string[]>([]);
  const [statements, setStatements] = useState<StatementItem[]>([]);

  useEffect(() => {
    if (question) {
      setElemen(question.elemen);
      setTopic(question.topic);
      setLevelKognitif(question.levelKognitif);
      setDifficulty(question.difficulty);
      setTujuanPembelajaran(question.tujuanPembelajaran);
      setIndikatorSoal(question.indikatorSoal);
      setText(question.text);
      setExplanation(question.explanation);
      setOptions(question.options ? JSON.parse(JSON.stringify(question.options)) : []);
      setPgCorrect(
        typeof question.correctAnswer === 'string' ? question.correctAnswer : 'A',
      );
      setPgkCorrect(
        Array.isArray(question.correctAnswer) ? [...question.correctAnswer] : [],
      );
      setStatements(
        question.statements ? JSON.parse(JSON.stringify(question.statements)) : [],
      );
    }
  }, [question]);

  if (!isOpen || !question) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      ...question,
      elemen: elemen.trim(),
      topic: topic.trim(),
      levelKognitif,
      difficulty,
      tujuanPembelajaran: tujuanPembelajaran.trim(),
      indikatorSoal: indikatorSoal.trim(),
      text: text.trim(),
      explanation: explanation.trim(),
      options: question.type === 'pg' || question.type === 'pgk' ? options : undefined,
      statements: question.type === 'pgk_kategori' ? statements : undefined,
      correctAnswer:
        question.type === 'pg'
          ? pgCorrect
          : question.type === 'pgk'
            ? pgkCorrect
            : undefined,
    });
    onClose();
  };

  const togglePgkAnswer = (id: string) => {
    setPgkCorrect((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-slate-200 shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              Sunting Butir Soal #{question.id}
            </h3>
            <p className="text-xs text-slate-500">
              Perubahan disimpan ke penyimpanan lokal browser guru.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor soal"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto py-4 space-y-4 pr-1 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Elemen / CP
              </label>
              <input
                type="text"
                value={elemen}
                onChange={(e) => setElemen(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Topik / Materi Pokok
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Level Kognitif
              </label>
              <select
                value={levelKognitif}
                onChange={(e) => setLevelKognitif(e.target.value as CognitiveLevel)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              >
                <option value="L1">L1 (LOTS)</option>
                <option value="L2">L2 (MOTS)</option>
                <option value="L3">L3 (HOTS)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tingkat Kesukaran
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              >
                <option value="Mudah">Mudah</option>
                <option value="Sedang">Sedang</option>
                <option value="Sukar">Sukar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tujuan Pembelajaran
            </label>
            <input
              type="text"
              value={tujuanPembelajaran}
              onChange={(e) => setTujuanPembelajaran(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Indikator Soal
            </label>
            <textarea
              rows={2}
              value={indikatorSoal}
              onChange={(e) => setIndikatorSoal(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Teks Pertanyaan
            </label>
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
            />
          </div>

          {(question.type === 'pg' || question.type === 'pgk') && options.length > 0 && (
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Pilihan Jawaban &amp; Kunci
              </span>
              {options.map((opt, idx) => {
                const isAnswer =
                  question.type === 'pg'
                    ? pgCorrect === opt.id
                    : pgkCorrect.includes(opt.id);
                return (
                  <div key={opt.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        question.type === 'pg'
                          ? setPgCorrect(opt.id)
                          : togglePgkAnswer(opt.id)
                      }
                      className={`w-9 h-9 rounded-lg text-xs font-bold shrink-0 border cursor-pointer ${
                        isAnswer
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      {opt.id}
                    </button>
                    <input
                      type="text"
                      value={opt.text}
                      onChange={(e) => {
                        const updated = [...options];
                        updated[idx] = { ...opt, text: e.target.value };
                        setOptions(updated);
                      }}
                      className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {question.type === 'pgk_kategori' && statements.length > 0 && (
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Pernyataan Benar / Salah
              </span>
              {statements.map((stmt, idx) => (
                <div key={stmt.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={stmt.text}
                    onChange={(e) => {
                      const updated = [...statements];
                      updated[idx] = { ...stmt, text: e.target.value };
                      setStatements(updated);
                    }}
                    className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                  <select
                    value={stmt.correctAnswer ? 'true' : 'false'}
                    onChange={(e) => {
                      const updated = [...statements];
                      updated[idx] = {
                        ...stmt,
                        correctAnswer: e.target.value === 'true',
                      };
                      setStatements(updated);
                    }}
                    className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="true">Benar</option>
                    <option value="false">Salah</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pembahasan
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
