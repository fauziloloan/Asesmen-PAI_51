import type {
  BlueprintRow,
  BlueprintSummary,
  CognitiveLevel,
  DifficultyLevel,
  ExamResult,
  ItemAnalysisRow,
  Question,
  QuestionType,
} from '../types';

export function formatIndonesianDate(date = new Date()): string {
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatQuestionType(type: QuestionType): string {
  if (type === 'pgk') return 'Pilihan Ganda Kompleks (PGK)';
  if (type === 'pgk_kategori') return 'PGK Kategori (Benar / Salah)';
  return 'Pilihan Ganda (PG)';
}

export function formatCorrectAnswer(question: Question): string {
  if (question.type === 'pg') {
    return typeof question.correctAnswer === 'string' ? question.correctAnswer : '-';
  }
  if (question.type === 'pgk') {
    return Array.isArray(question.correctAnswer) ? question.correctAnswer.join(', ') : '-';
  }
  if (question.type === 'pgk_kategori' && question.statements) {
    return question.statements
      .map((s, idx) => `P${idx + 1}:${s.correctAnswer ? 'B' : 'S'}`)
      .join(' | ');
  }
  return '-';
}

export function buildBlueprintSummary(questions: Question[]): BlueprintSummary {
  const total = Math.max(1, questions.length);

  const blueprints: BlueprintRow[] = questions.map((q, idx) => ({
    noSoal: idx + 1,
    elemen: q.elemen,
    tujuanPembelajaran: q.tujuanPembelajaran,
    materiPokok: q.topic,
    indikatorSoal: q.indikatorSoal,
    levelKognitif: q.levelKognitif,
    difficulty: q.difficulty,
    bentukSoal: formatQuestionType(q.type),
  }));

  const elemenNames = Array.from(new Set(questions.map((q) => q.elemen)));
  const elemenDistribution = elemenNames.map((elemen) => {
    const count = questions.filter((q) => q.elemen === elemen).length;
    return {
      elemen,
      count,
      percentage: Math.round((count / total) * 100),
    };
  });

  const levelMeta: { level: CognitiveLevel; label: string }[] = [
    { level: 'L1', label: 'L1 (LOTS - Pemahaman)' },
    { level: 'L2', label: 'L2 (MOTS - Penerapan)' },
    { level: 'L3', label: 'L3 (HOTS - Penalaran)' },
  ];
  const levelDistribution = levelMeta.map((item) => {
    const count = questions.filter((q) => q.levelKognitif === item.level).length;
    return {
      level: item.level,
      label: item.label,
      count,
      percentage: Math.round((count / total) * 100),
    };
  });

  const difficultyMeta: DifficultyLevel[] = ['Mudah', 'Sedang', 'Sukar'];
  const difficultyDistribution = difficultyMeta.map((difficulty) => {
    const count = questions.filter((q) => q.difficulty === difficulty).length;
    return {
      difficulty,
      count,
      percentage: Math.round((count / total) * 100),
    };
  });

  const typeMeta: { type: QuestionType; label: string }[] = [
    { type: 'pg', label: 'Pilihan Ganda (PG)' },
    { type: 'pgk', label: 'Pilihan Ganda Kompleks' },
    { type: 'pgk_kategori', label: 'PGK Kategori (B/S)' },
  ];
  const typeDistribution = typeMeta
    .map((item) => {
      const count = questions.filter((q) => q.type === item.type).length;
      return {
        type: item.type,
        label: item.label,
        count,
        percentage: Math.round((count / total) * 100),
      };
    })
    .filter((item) => item.count > 0);

  return {
    blueprints,
    elemenDistribution,
    levelDistribution,
    difficultyDistribution,
    typeDistribution,
  };
}

export function computeItemAnalysis(
  questions: Question[],
  results: ExamResult[],
): ItemAnalysisRow[] {
  const validResults = results.filter(
    (res) => res.itemResponses && Object.keys(res.itemResponses).length > 0,
  );
  const sortedByScore = [...validResults].sort((a, b) => (b.nilai || 0) - (a.nilai || 0));
  const groupSize = Math.max(1, Math.round(sortedByScore.length * 0.27));
  const upperGroup = sortedByScore.slice(0, groupSize);
  const lowerGroup = sortedByScore.slice(-groupSize);

  return questions.map((question, idx) => {
    let correctCount = 0;
    let partialCount = 0;
    let incorrectCount = 0;
    let totalScore = 0;
    let totalAttempts = 0;

    validResults.forEach((res) => {
      const resp = res.itemResponses?.[question.id];
      if (!resp) return;
      totalAttempts += 1;
      totalScore += Number(resp.score || 0);
      if (resp.status === 'benar' || resp.isCorrect) {
        correctCount += 1;
      } else if (resp.status === 'sebagian') {
        partialCount += 1;
      } else {
        incorrectCount += 1;
      }
    });

    const indeksKesukaran =
      totalAttempts > 0 ? Math.round((totalScore / totalAttempts) * 100) / 100 : 0;
    const persentaseKetercapaian =
      totalAttempts > 0 ? Math.round((totalScore / totalAttempts) * 100) : 0;

    let klasifikasiKesukaran = 'Belum Ada Data';
    if (totalAttempts > 0) {
      klasifikasiKesukaran =
        indeksKesukaran >= 0.71 ? 'Mudah' : indeksKesukaran >= 0.31 ? 'Sedang' : 'Sukar';
    }

    let dayaPembeda = 0;
    if (validResults.length >= 2) {
      const upperAvg =
        upperGroup.reduce(
          (sum, res) => sum + Number(res.itemResponses?.[question.id]?.score || 0),
          0,
        ) / upperGroup.length;
      const lowerAvg =
        lowerGroup.reduce(
          (sum, res) => sum + Number(res.itemResponses?.[question.id]?.score || 0),
          0,
        ) / lowerGroup.length;
      dayaPembeda = Math.round((upperAvg - lowerAvg) * 100) / 100;
    }

    let interpretasiDayaPembeda = 'Belum Ada Data';
    let rekomendasi = 'Menunggu minimal 2 data pengerjaan lengkap';

    if (validResults.length >= 2) {
      if (dayaPembeda >= 0.4) {
        interpretasiDayaPembeda = 'Sangat Baik';
        rekomendasi = 'Pertahankan dalam bank soal';
      } else if (dayaPembeda >= 0.3) {
        interpretasiDayaPembeda = 'Baik';
        rekomendasi = 'Layak digunakan kembali';
      } else if (dayaPembeda >= 0.2) {
        interpretasiDayaPembeda = 'Cukup';
        rekomendasi = 'Pertimbangkan revisi pengecoh';
      } else if (dayaPembeda >= 0) {
        interpretasiDayaPembeda = 'Jelek';
        rekomendasi = 'Perlu revisi redaksi/pengecoh';
      } else {
        interpretasiDayaPembeda = 'Negatif (Ditolak)';
        rekomendasi = 'Ganti atau perbaiki kunci soal';
      }
    }

    return {
      questionId: question.id,
      questionNumber: idx + 1,
      elemen: question.elemen,
      topic: question.topic,
      type: question.type,
      levelKognitif: question.levelKognitif,
      difficulty: question.difficulty,
      correctAnswerDisplay: formatCorrectAnswer(question),
      totalAttempts,
      correctCount,
      partialCount,
      incorrectCount,
      persentaseKetercapaian,
      indeksKesukaran,
      klasifikasiKesukaran,
      dayaPembeda,
      interpretasiDayaPembeda,
      rekomendasi,
    };
  });
}
