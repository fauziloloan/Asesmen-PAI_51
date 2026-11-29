export type QuestionType = 'pg' | 'pgk' | 'pgk_kategori';
export type CognitiveLevel = 'L1' | 'L2' | 'L3';
export type DifficultyLevel = 'Mudah' | 'Sedang' | 'Sukar';

export interface QuestionOption {
  id: string;
  text: string;
}

export interface StatementItem {
  id: string;
  text: string;
  correctAnswer: boolean;
}

export interface Question {
  id: number;
  originalQuestionId?: number;
  type: QuestionType;
  elemen: string;
  topic: string;
  levelKognitif: CognitiveLevel;
  difficulty: DifficultyLevel;
  bobot: number;
  imageUrl?: string;
  imageCaption?: string;
  tujuanPembelajaran: string;
  indikatorSoal: string;
  text: string;
  options?: QuestionOption[];
  statements?: StatementItem[];
  correctAnswer?: string | string[];
  explanation: string;
}

export interface StudentIdentity {
  nama: string;
  noAbsen: string;
  tglLahir: {
    hari: string;
    bulan: string;
    tahun: string;
  };
}

export interface ItemResponse {
  questionId: number;
  isCorrect: boolean;
  score: number;
  maxScore: number;
  status: 'benar' | 'sebagian' | 'salah';
  userAnswerText: string;
}

export interface ViolationLog {
  timestamp: string;
  reason: string;
}

export type SubmissionReason = 'manual' | 'time_up' | 'violation_limit';

export interface ExamResult {
  id: string;
  timestamp: string;
  nama: string;
  kelas: string;
  noAbsen: string;
  tglLahir: string;
  benar: number;
  salah: number;
  nilai: number;
  status: 'Lulus' | 'Belum Lulus';
  mataPelajaran: string;
  sekolah: string;
  durasiPengerjaan?: string;
  violationsCount?: number;
  submissionReason?: SubmissionReason;
  terminationNote?: string;
  violationLogs?: ViolationLog[];
  itemResponses?: Record<number, ItemResponse>;
  rawAnswers?: Record<string, unknown>;
}

export interface BlueprintRow {
  noSoal: number;
  elemen: string;
  tujuanPembelajaran: string;
  materiPokok: string;
  indikatorSoal: string;
  levelKognitif: CognitiveLevel;
  difficulty: DifficultyLevel;
  bentukSoal: string;
}

export interface BlueprintSummary {
  blueprints: BlueprintRow[];
  elemenDistribution: { elemen: string; count: number; percentage: number }[];
  levelDistribution: { level: CognitiveLevel; label: string; count: number; percentage: number }[];
  difficultyDistribution: { difficulty: DifficultyLevel; count: number; percentage: number }[];
  typeDistribution: { type: QuestionType; label: string; count: number; percentage: number }[];
}

export interface ItemAnalysisRow {
  questionId: number;
  questionNumber: number;
  elemen: string;
  topic: string;
  type: QuestionType;
  levelKognitif: CognitiveLevel;
  difficulty: DifficultyLevel;
  correctAnswerDisplay: string;
  totalAttempts: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  persentaseKetercapaian: number;
  indeksKesukaran: number;
  klasifikasiKesukaran: string;
  dayaPembeda: number;
  interpretasiDayaPembeda: string;
  rekomendasi: string;
}
