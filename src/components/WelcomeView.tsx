import { type FormEvent, useState } from 'react';
import { AlertCircle, ArrowRight, ShieldAlert } from 'lucide-react';
import { MONTHS_ID, SCHOOL_CONFIG } from '../constants';
import type { StudentIdentity } from '../types';

interface WelcomeViewProps {
  onStartExam: (identity: StudentIdentity) => void;
  initialIdentity?: StudentIdentity;
  strictSecurityMode: boolean;
  totalQuestions: number;
}

export function WelcomeView({
  onStartExam,
  initialIdentity,
  strictSecurityMode,
  totalQuestions,
}: WelcomeViewProps) {
  const [nama, setNama] = useState(initialIdentity?.nama || '');
  const [noAbsen, setNoAbsen] = useState(initialIdentity?.noAbsen || '');
  const [hari, setHari] = useState(initialIdentity?.tglLahir?.hari || '');
  const [bulan, setBulan] = useState(initialIdentity?.tglLahir?.bulan || '');
  const [tahun, setTahun] = useState(initialIdentity?.tglLahir?.tahun || '');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nama.trim();
    const cleanAbsen = noAbsen.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Mohon masukkan nama lengkap siswa dengan benar.');
      return;
    }
    if (!cleanAbsen || Number.isNaN(Number(cleanAbsen)) || Number(cleanAbsen) < 1) {
      setErrorMsg('Mohon masukkan nomor absen yang valid (minimal 1).');
      return;
    }
    if (!hari || !bulan || !tahun) {
      setErrorMsg('Mohon lengkapi tanggal, bulan, dan tahun lahir siswa.');
      return;
    }

    setErrorMsg('');
    onStartExam({
      nama: cleanName,
      noAbsen: cleanAbsen,
      tglLahir: { hari, bulan, tahun },
    });
  };

  const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
  const years = Array.from({ length: 12 }, (_, i) => String(2018 - i));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>{SCHOOL_CONFIG.SEKOLAH}</span>
              <span aria-hidden="true">·</span>
              <span>Kelas {SCHOOL_CONFIG.KELAS} (Fase C)</span>
              <span aria-hidden="true">·</span>
              <span>Kurikulum Merdeka</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight text-balance">
              Tes Sumatif Pendidikan Agama Islam &amp; Budi Pekerti
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Asesmen daring resmi untuk mengukur capaian kompetensi pada lima lingkup
              materi: Al-Qur&apos;an (Surah Al-Ma&apos;un), Aqidah (Asmaul Husna:
              Al-Ba&apos;is, Al-Qawiyyu, Al-Muhyi, Al-Mumit, Al-Qayyum), Akhlak (Berdoa
              &amp; Bertawakal kepada Allah), Fikih (Puasa Wajib &amp; Sunah), serta
              Sejarah Kebudayaan Islam (Kepemimpinan Nabi Muhammad saw. di Madinah).
            </p>

            <div className="pt-2 space-y-3 border-t border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">Petunjuk Pengerjaan Ujian</h2>
              <ol className="space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed list-decimal list-inside">
                <li>
                  Pastikan nama lengkap, nomor absen, dan tanggal lahir diisi sesuai daftar
                  hadir kelas.
                </li>
                <li>
                  Soal tersaji berurutan mulai dari tingkat mudah, sedang, hingga penalaran
                  mendalam dengan ilustrasi pendukung.
                </li>
                <li>
                  Periksa kembali seluruh nomor pada panel navigasi sebelum menekan tombol
                  kumpulkan.
                </li>
              </ol>
            </div>
          </div>

          {strictSecurityMode && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
              <ShieldAlert
                className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-xs sm:text-sm text-amber-950 space-y-1">
                <p className="font-bold">Mode Pengawasan Integritas Aktif</p>
                <p className="text-amber-900 leading-relaxed">
                  Layar penuh akan diaktifkan saat ujian dimulai. Dilarang berpindah tab
                  atau keluar halaman. Sistem otomatis mengumpulkan jawaban jika pelanggaran
                  mencapai {SCHOOL_CONFIG.MAX_VIOLATIONS} kali.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="pb-5 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">Identitas Peserta Didik</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Data ini tercatat langsung pada laporan nilai guru.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start gap-2.5"
              >
                <AlertCircle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            <form
              id="student-identity-form"
              onSubmit={handleSubmit}
              className="mt-6 space-y-5"
            >
              <div>
                <label
                  htmlFor="input-nama"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nama Lengkap Siswa
                </label>
                <input
                  id="input-nama"
                  type="text"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Ahmad Fauzan"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 min-h-[44px]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="input-absen"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nomor Absen
                </label>
                <input
                  id="input-absen"
                  type="number"
                  min={1}
                  max={60}
                  value={noAbsen}
                  onChange={(e) => setNoAbsen(e.target.value)}
                  placeholder="Contoh: 12"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 tabular-nums min-h-[44px]"
                  required
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tanggal Lahir
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  <select
                    aria-label="Tanggal lahir"
                    value={hari}
                    onChange={(e) => setHari(e.target.value)}
                    className="px-2.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 min-h-[44px]"
                    required
                  >
                    <option value="">Tgl</option>
                    {days.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Bulan lahir"
                    value={bulan}
                    onChange={(e) => setBulan(e.target.value)}
                    className="px-2.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 min-h-[44px]"
                    required
                  >
                    <option value="">Bulan</option>
                    {MONTHS_ID.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Tahun lahir"
                    value={tahun}
                    onChange={(e) => setTahun(e.target.value)}
                    className="px-2.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 tabular-nums min-h-[44px]"
                    required
                  >
                    <option value="">Tahun</option>
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3">
                <button
                  id="btn-start-exam"
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer min-h-[48px]"
                >
                  <span>Mulai Tes Sumatif</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>

          <p className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
            Guru Pengampu:{' '}
            <span className="font-semibold text-slate-700">{SCHOOL_CONFIG.GURU}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <span className="text-xs font-medium text-slate-500 block">
            Jumlah Instrumen
          </span>
          <span className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
            {totalQuestions} Butir Soal
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <span className="text-xs font-medium text-slate-500 block">Alokasi Waktu</span>
          <span className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-1 block">
            60 Menit
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <span className="text-xs font-medium text-slate-500 block">
            Standar Ketuntasan
          </span>
          <span className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums mt-1 block">
            KKTP {SCHOOL_CONFIG.KKTP}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
          <span className="text-xs font-medium text-slate-500 block">Lingkup Materi</span>
          <span className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 block truncate">
            5 Elemen PAI
          </span>
        </div>
      </div>
    </section>
  );
}
