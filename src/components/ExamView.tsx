import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ImageOff,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { SCHOOL_CONFIG } from '../constants';
import type {
  ExamResult,
  ItemResponse,
  Question,
  StudentIdentity,
  SubmissionReason,
  ViolationLog,
} from '../types';
import { submitExamResult } from '../services/storageService';

interface ExamViewProps {
  student: StudentIdentity;
  questions: Question[];
  strictSecurityMode: boolean;
  onFinishExam: (result: ExamResult) => void;
}

type AnswerValue = string | string[] | Record<string, boolean> | undefined;

function shuffleByDifficulty(questions: Question[]): Question[] {
  const shuffleGroup = (group: Question[]) => {
    const arr = group.map((q) => ({
      ...q,
      originalQuestionId: q.originalQuestionId ?? q.id,
    }));
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const easy = shuffleGroup(questions.filter((q) => q.difficulty === 'Mudah'));
  const medium = shuffleGroup(questions.filter((q) => q.difficulty === 'Sedang'));
  const hard = shuffleGroup(questions.filter((q) => q.difficulty === 'Sukar'));
  const other = shuffleGroup(
    questions.filter(
      (q) =>
        q.difficulty !== 'Mudah' &&
        q.difficulty !== 'Sedang' &&
        q.difficulty !== 'Sukar',
    ),
  );

  return [...easy, ...medium, ...hard, ...other];
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDurationText(seconds: number): string {
  return `${Math.floor(seconds / 60)} menit ${seconds % 60} detik`;
}

export function ExamView({
  student,
  questions,
  strictSecurityMode,
  onFinishExam,
}: ExamViewProps) {
  const orderedQuestions = useMemo(() => shuffleByDifficulty(questions), [questions]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [timeLeft, setTimeLeft] = useState(SCHOOL_CONFIG.EXAM_DURATION_SECONDS);
  const [violationsCount, setViolationsCount] = useState(0);
  const [warningReason, setWarningReason] = useState<string | null>(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autoSubmitNotice, setAutoSubmitNotice] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  const startTimeRef = useRef(Date.now());
  const submittedRef = useRef(false);
  const violationsRef = useRef(0);
  const violationLogsRef = useRef<ViolationLog[]>([]);
  const lastViolationAtRef = useRef(0);
  const answersRef = useRef<Record<number, AnswerValue>>({});
  answersRef.current = answers;

  const currentQuestion = orderedQuestions[currentIndex];
  const totalQuestions = orderedQuestions.length;

  const isQuestionAnswered = useCallback(
    (index: number, answerMap: Record<number, AnswerValue> = answers): boolean => {
      const q = orderedQuestions[index];
      const val = answerMap[index];
      if (!q || val === undefined) return false;

      if (q.type === 'pg') {
        return typeof val === 'string' && val.length > 0;
      }
      if (q.type === 'pgk') {
        return Array.isArray(val) && val.length > 0;
      }
      if (
        q.type === 'pgk_kategori' &&
        typeof val === 'object' &&
        !Array.isArray(val)
      ) {
        return (q.statements || []).every((s) => val[s.id] !== undefined);
      }
      return false;
    },
    [orderedQuestions, answers],
  );

  const answeredCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < totalQuestions; i++) {
      if (isQuestionAnswered(i, answers)) count += 1;
    }
    return count;
  }, [answers, isQuestionAnswered, totalQuestions]);

  const progressPct = Math.round((answeredCount / Math.max(1, totalQuestions)) * 100);

  const gradeExam = useCallback(
    (reason: SubmissionReason, note?: string): ExamResult => {
      let totalPoints = 0;
      let exactCorrectCount = 0;
      const itemResponses: Record<number, ItemResponse> = {};
      const rawAnswers: Record<string, unknown> = {};
      const latestAnswers = answersRef.current;

      orderedQuestions.forEach((q, idx) => {
        const userVal = latestAnswers[idx];
        const baseQ =
          questions.find((orig) => orig.id === q.originalQuestionId) || q;
        rawAnswers[String(baseQ.id)] = userVal ?? null;

        if (q.type === 'pg') {
          const correctOpt = baseQ.options?.find((o) => o.id === baseQ.correctAnswer);
          const isCorrect = Boolean(correctOpt && userVal === correctOpt.text);
          if (isCorrect) {
            totalPoints += 1;
            exactCorrectCount += 1;
          }
          itemResponses[baseQ.id] = {
            questionId: baseQ.id,
            isCorrect,
            score: isCorrect ? 1 : 0,
            maxScore: 1,
            status: isCorrect ? 'benar' : 'salah',
            userAnswerText: typeof userVal === 'string' ? userVal : '-',
          };
        } else if (q.type === 'pgk') {
          const correctIds = Array.isArray(baseQ.correctAnswer)
            ? baseQ.correctAnswer
            : [];
          const correctTexts = (baseQ.options || [])
            .filter((o) => correctIds.includes(o.id))
            .map((o) => o.text);
          const selected = Array.isArray(userVal) ? userVal : [];
          const allExact =
            correctTexts.length === selected.length &&
            correctTexts.every((t) => selected.includes(t));
          const matchedCount = selected.filter((t) => correctTexts.includes(t)).length;

          if (allExact && correctTexts.length > 0) {
            totalPoints += 1;
            exactCorrectCount += 1;
            itemResponses[baseQ.id] = {
              questionId: baseQ.id,
              isCorrect: true,
              score: 1,
              maxScore: 1,
              status: 'benar',
              userAnswerText: selected.join(', '),
            };
          } else if (matchedCount > 0) {
            const partial =
              Math.round((matchedCount / Math.max(1, correctTexts.length)) * 100) /
              100;
            totalPoints += partial;
            itemResponses[baseQ.id] = {
              questionId: baseQ.id,
              isCorrect: false,
              score: partial,
              maxScore: 1,
              status: 'sebagian',
              userAnswerText: selected.join(', '),
            };
          } else {
            itemResponses[baseQ.id] = {
              questionId: baseQ.id,
              isCorrect: false,
              score: 0,
              maxScore: 1,
              status: 'salah',
              userAnswerText: selected.length > 0 ? selected.join(', ') : 'Kosong',
            };
          }
        } else if (q.type === 'pgk_kategori') {
          const stmts = baseQ.statements || [];
          const respObj =
            typeof userVal === 'object' && userVal && !Array.isArray(userVal)
              ? userVal
              : {};
          let matched = 0;
          stmts.forEach((s) => {
            if (respObj[s.id] === s.correctAnswer) matched += 1;
          });

          if (matched === stmts.length && stmts.length > 0) {
            totalPoints += 1;
            exactCorrectCount += 1;
            itemResponses[baseQ.id] = {
              questionId: baseQ.id,
              isCorrect: true,
              score: 1,
              maxScore: 1,
              status: 'benar',
              userAnswerText: 'Semua Benar',
            };
          } else if (matched > 0) {
            const partial =
              Math.round((matched / Math.max(1, stmts.length)) * 100) / 100;
            totalPoints += partial;
            itemResponses[baseQ.id] = {
              questionId: baseQ.id,
              isCorrect: false,
              score: partial,
              maxScore: 1,
              status: 'sebagian',
              userAnswerText: `${matched}/${stmts.length} Pernyataan Benar`,
            };
          } else {
            itemResponses[baseQ.id] = {
              questionId: baseQ.id,
              isCorrect: false,
              score: 0,
              maxScore: 1,
              status: 'salah',
              userAnswerText: 'Salah Semua',
            };
          }
        }
      });

      const finalScore = Math.round((totalPoints / Math.max(1, totalQuestions)) * 100);
      const wrongCount = totalQuestions - exactCorrectCount;
      const status: 'Lulus' | 'Belum Lulus' =
        finalScore >= SCHOOL_CONFIG.KKTP ? 'Lulus' : 'Belum Lulus';
      const elapsedSeconds = Math.max(
        1,
        Math.round((Date.now() - startTimeRef.current) / 1000),
      );
      const birthDateStr = student.tglLahir
        ? `${student.tglLahir.hari} ${student.tglLahir.bulan} ${student.tglLahir.tahun}`
        : '-';

      return {
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleString('id-ID', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        nama: student.nama,
        kelas: SCHOOL_CONFIG.KELAS,
        noAbsen: student.noAbsen,
        tglLahir: birthDateStr,
        benar: exactCorrectCount,
        salah: wrongCount,
        nilai: finalScore,
        status,
        mataPelajaran: SCHOOL_CONFIG.MATA_PELAJARAN,
        sekolah: SCHOOL_CONFIG.SEKOLAH,
        durasiPengerjaan: formatDurationText(elapsedSeconds),
        violationsCount: violationsRef.current,
        submissionReason: reason,
        terminationNote: note,
        violationLogs: [...violationLogsRef.current],
        itemResponses,
        rawAnswers,
      };
    },
    [orderedQuestions, questions, student, totalQuestions],
  );

  const finalizeExam = useCallback(
    async (reason: SubmissionReason, note?: string) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setIsSubmitting(true);
      setShowSubmitConfirm(false);

      if (document.fullscreenElement && document.exitFullscreen) {
        try {
          await document.exitFullscreen();
        } catch {
          // Ignore fullscreen exit failure
        }
      }

      const result = gradeExam(reason, note);
      await submitExamResult(result);
      onFinishExam(result);
    },
    [gradeExam, onFinishExam],
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void finalizeExam('time_up', 'Waktu pengerjaan ujian telah habis.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [finalizeExam]);

  useEffect(() => {
    if (!strictSecurityMode) return;

    (async () => {
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Ignore fullscreen rejection if browser blocks it
      }
    })();

    const recordViolation = (reason: string) => {
      if (submittedRef.current) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 1500) return;
      lastViolationAtRef.current = now;

      const nextCount = violationsRef.current + 1;
      violationsRef.current = nextCount;
      setViolationsCount(nextCount);
      violationLogsRef.current.push({
        timestamp: new Date().toLocaleTimeString('id-ID'),
        reason,
      });

      if (nextCount >= SCHOOL_CONFIG.MAX_VIOLATIONS) {
        setAutoSubmitNotice(
          `Batas pelanggaran tercapai (${nextCount}/${SCHOOL_CONFIG.MAX_VIOLATIONS}). Jawaban dikumpulkan otomatis.`,
        );
        window.setTimeout(() => {
          void finalizeExam(
            'violation_limit',
            `Siswa terdeteksi ${reason} hingga mencapai batas ${SCHOOL_CONFIG.MAX_VIOLATIONS} kali pelanggaran.`,
          );
        }, 1200);
      } else {
        setWarningReason(reason);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        recordViolation('Berpindah tab atau meminimalkan jendela ujian');
      }
    };

    const handleBlur = () => {
      recordViolation('Keluar dari fokus jendela ujian');
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
    };
  }, [strictSecurityMode, finalizeExam]);

  const handleSelectPg = (optionText: string) => {
    setAnswers((prev) => ({ ...prev, [currentIndex]: optionText }));
  };

  const handleTogglePgk = (optionText: string) => {
    setAnswers((prev) => {
      const existing = Array.isArray(prev[currentIndex])
        ? (prev[currentIndex] as string[])
        : [];
      const updated = existing.includes(optionText)
        ? existing.filter((t) => t !== optionText)
        : [...existing, optionText];
      return { ...prev, [currentIndex]: updated };
    });
  };

  const handleSelectStatement = (statementId: string, value: boolean) => {
    setAnswers((prev) => {
      const existing =
        typeof prev[currentIndex] === 'object' &&
        prev[currentIndex] !== null &&
        !Array.isArray(prev[currentIndex])
          ? (prev[currentIndex] as Record<string, boolean>)
          : {};
      return {
        ...prev,
        [currentIndex]: { ...existing, [statementId]: value },
      };
    });
  };

  const isLowTime = timeLeft <= 300;
  const cognitiveLabel =
    currentQuestion.levelKognitif === 'L1'
      ? 'LOTS'
      : currentQuestion.levelKognitif === 'L2'
        ? 'MOTS'
        : 'HOTS';
  const difficultyLabel =
    currentQuestion.difficulty === 'Sukar' ? 'Sulit' : currentQuestion.difficulty;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
            <span className="font-bold text-slate-800">{student.nama}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Absen {student.noAbsen}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {answeredCount}/{totalQuestions} Terjawab ({progressPct}%)
            </span>
          </div>
          <div className="w-48 sm:w-72 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {strictSecurityMode && violationsCount > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold tabular-nums">
              <AlertTriangle
                className="w-3.5 h-3.5 text-amber-600"
                aria-hidden="true"
              />
              <span>
                Peringatan {violationsCount}/{SCHOOL_CONFIG.MAX_VIOLATIONS}
              </span>
            </div>
          )}

          <div
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-mono font-bold tabular-nums ${
              isLowTime
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>{formatTimer(timeLeft)}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span className="font-bold text-emerald-700 tabular-nums">
                Soal {currentIndex + 1} dari {totalQuestions}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.elemen}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.topic}</span>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {cognitiveLabel} · {difficultyLabel}
            </span>
          </div>

          {currentQuestion.imageUrl && (
            <figure className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              {brokenImages[currentQuestion.id] ? (
                <div className="w-full h-48 flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500 px-4 text-center">
                  <ImageOff className="w-6 h-6" aria-hidden="true" />
                  <p className="text-xs font-medium">{currentQuestion.topic}</p>
                </div>
              ) : (
                <img
                  src={currentQuestion.imageUrl}
                  alt={
                    currentQuestion.imageCaption ||
                    `Ilustrasi soal nomor ${currentIndex + 1}`
                  }
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({
                      ...prev,
                      [currentQuestion.id]: true,
                    }))
                  }
                  className="w-full max-h-80 object-cover"
                />
              )}
              {currentQuestion.imageCaption && (
                <figcaption className="px-4 py-2.5 text-xs text-slate-600 bg-slate-50 border-t border-slate-200">
                  {currentQuestion.imageCaption}
                </figcaption>
              )}
            </figure>
          )}

          <div className="text-base sm:text-lg text-slate-900 leading-relaxed font-medium">
            {currentQuestion.text}
          </div>

          {currentQuestion.type === 'pg' && currentQuestion.options && (
            <div
              className="space-y-3 pt-1"
              role="radiogroup"
              aria-label="Pilihan Jawaban"
            >
              {currentQuestion.options.map((opt) => {
                const selected = answers[currentIndex] === opt.text;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectPg(opt.text)}
                    className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 cursor-pointer min-h-[52px] focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                      selected
                        ? 'bg-emerald-50 border-emerald-600 text-slate-900'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${
                        selected
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {opt.id}
                    </span>
                    <span className="text-sm sm:text-base leading-relaxed">
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'pgk' && currentQuestion.options && (
            <div className="space-y-3 pt-1">
              <p className="text-xs font-semibold text-emerald-700">
                Pilih lebih dari satu jawaban yang benar:
              </p>
              {currentQuestion.options.map((opt) => {
                const selectedList = Array.isArray(answers[currentIndex])
                  ? (answers[currentIndex] as string[])
                  : [];
                const selected = selectedList.includes(opt.text);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleTogglePgk(opt.text)}
                    className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 cursor-pointer min-h-[52px] ${
                      selected
                        ? 'bg-emerald-50 border-emerald-600 text-slate-900'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                        selected
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {selected ? '✓' : opt.id}
                    </span>
                    <span className="text-sm sm:text-base leading-relaxed">
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === 'pgk_kategori' && currentQuestion.statements && (
            <div className="space-y-3 pt-1">
              <p className="text-xs font-semibold text-emerald-700">
                Tentukan Benar atau Salah untuk setiap pernyataan berikut:
              </p>
              {currentQuestion.statements.map((stmt, idx) => {
                const currentMap =
                  typeof answers[currentIndex] === 'object' &&
                  answers[currentIndex] !== null &&
                  !Array.isArray(answers[currentIndex])
                    ? (answers[currentIndex] as Record<string, boolean>)
                    : {};
                const val = currentMap[stmt.id];
                return (
                  <div
                    key={stmt.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <p className="text-sm text-slate-800 leading-relaxed">
                      <span className="font-semibold text-slate-900 mr-1.5">
                        {idx + 1}.
                      </span>
                      {stmt.text}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSelectStatement(stmt.id, true)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer min-h-[38px] ${
                          val === true
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        Benar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectStatement(stmt.id, false)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer min-h-[38px] ${
                          val === false
                            ? 'bg-rose-700 text-white border-rose-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        Salah
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer min-h-[42px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>

            {currentIndex < totalQuestions - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer min-h-[42px]"
              >
                <span>Selanjutnya</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                id="btn-open-submit-confirm"
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer min-h-[42px]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Kumpulkan Jawaban</span>
              </button>
            )}
          </div>
        </div>

        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-5 lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Navigasi Nomor Soal</h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {answeredCount}/{totalQuestions}
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 lg:grid-cols-5 gap-2">
            {orderedQuestions.map((q, idx) => {
              const answered = isQuestionAnswered(idx);
              const active = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Soal nomor ${idx + 1}${answered ? ' (sudah dijawab)' : ''}`}
                  className={`h-10 rounded-lg text-xs font-bold tabular-nums border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : answered
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-900 inline-block" />
              Aktif
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-400 inline-block" />
              Terjawab
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-white border border-slate-300 inline-block" />
              Belum
            </span>
          </div>

          <button
            type="button"
            id="btn-finish-exam-sidebar"
            onClick={() => setShowSubmitConfirm(true)}
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50 min-h-[44px]"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>{isSubmitting ? 'Mengirim Jawaban...' : 'Selesai & Kumpulkan'}</span>
          </button>
        </aside>
      </div>

      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Konfirmasi Pengumpulan Ujian
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Anda telah menjawab{' '}
              <strong className="text-slate-900 tabular-nums">
                {answeredCount} dari {totalQuestions}
              </strong>{' '}
              butir soal.
              {answeredCount < totalQuestions
                ? ` Masih ada ${totalQuestions - answeredCount} soal yang belum terisi.`
                : ' Seluruh soal telah terjawab dengan lengkap.'}{' '}
              Yakin ingin mengakhiri ujian sekarang?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                disabled={isSubmitting}
                className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                id="btn-confirm-submit-exam"
                disabled={isSubmitting}
                onClick={() => void finalizeExam('manual')}
                className="px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'Mengumpulkan...' : 'Ya, Kumpulkan Sekarang'}
              </button>
            </div>
          </div>
        </div>
      )}

      {warningReason && !autoSubmitNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-amber-300 shadow-xl space-y-4">
            <div className="flex items-center gap-3 text-amber-800">
              <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-bold">
                Peringatan Integritas ({violationsCount}/{SCHOOL_CONFIG.MAX_VIOLATIONS})
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              Sistem mendeteksi aktivitas: <strong>{warningReason}</strong>. Mohon tetap
              berada di halaman ujian. Jika mencapai {SCHOOL_CONFIG.MAX_VIOLATIONS} kali
              peringatan, ujian akan dikumpulkan secara otomatis.
            </p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setWarningReason(null)}
                className="px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl cursor-pointer"
              >
                Saya Mengerti, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

      {autoSubmitNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-red-300 shadow-xl space-y-3 text-center">
            <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" aria-hidden="true" />
            <h3 className="text-base font-bold text-red-800">Auto-Submit Aktif</h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {autoSubmitNotice}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
