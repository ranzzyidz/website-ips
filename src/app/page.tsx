'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { get, set } from 'idb-keyval';

interface QuizQuestion {
  id: number | string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export default function Home() {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quizActive, setQuizActive] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);

  const cacheKey = 'quiz-questions';

  useEffect(() => {
    loadQuestions();
  }, []);

  const loadQuestions = async () => {
    try {
      const cachedQuestions = await get<QuizQuestion[]>(cacheKey);
      if (cachedQuestions) {
        setQuestions(cachedQuestions);
        setTotalQuestions(cachedQuestions.length);
      } else {
        const response = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: 'Buat soal pilihan ganda Asesmen Akhir Semester (AAS) mata pelajaran Ilmu Pengetahuan Sosial kelas 9 SMP. Topik: semua materi. Kembalikan dalam format JSON murni berupa array objek dengan struktur: [{ id, question, options: [string, string, string, string], correctAnswer: number (0-3), explanation }]',
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch questions from API');
        }

        const data = await response.json();
        const parsedQuestions: QuizQuestion[] = data.questions;

        await set(cacheKey, parsedQuestions);

        setQuestions(parsedQuestions);
        setTotalQuestions(parsedQuestions.length);
      }

      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan tidak diketahui.');
      setLoading(false);
    }
  };

  const handleOptionSelect = (optionIndex: number) => {
    setSelectedOption(optionIndex);
  };

  const handleNextQuestion = () => {
    const correctAnswer = questions[currentQuestionIndex].correctAnswer;
    if (selectedOption === correctAnswer) {
      setScore((prevScore) => prevScore + 1);
    }

    if (currentQuestionIndex + 1 < totalQuestions) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setQuizActive(false);
    }
  };

  const restartQuiz = () => {
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setScore(0);
    setQuizActive(true);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-zinc-50 dark:bg-black">
        <div className="flex flex-col items-center justify-center space-y-4">
          <Image className="w-16 h-16 animate-spin" src="/spinner.svg" alt="Loading" width={32} height={32} />
          <p className="text-xl text-zinc-600 dark:text-zinc-400">Memuat soal...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-zinc-50 dark:bg-black">
        <div className="flex flex-col items-center justify-center space-y-4">
          <Image className="w-16 h-16" src="/error.svg" alt="Error" width={32} height={32} />
          <p className="text-xl text-red-600 dark:text-red-400">Error: {error}</p>
          <button
            onClick={loadQuestions}
            className="mt-4 bg-zinc-500 text-white px-6 py-2 rounded-lg hover:bg-zinc-600 transition-colors"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  if (quizActive) {
    if (currentQuestionIndex >= totalQuestions) {
      return (
        <div className="flex flex-col items-center justify-center h-screen bg-zinc-50 dark:bg-black">
          <div className="flex flex-col items-center justify-center space-y-4">
            <h1 className="text-4xl font-bold text-zinc-50 dark:text-zinc-500">Hasil Kuiz</h1>
            <p className="text-2xl text-zinc-600 dark:text-zinc-400">
              Anda mendapatkan {score} dari {totalQuestions} soal
            </p>
            <button
              onClick={restartQuiz}
              className="mt-4 bg-zinc-500 text-white px-6 py-2 rounded-lg hover:bg-zinc-600 transition-colors"
            >
              Mainkan Kembali
            </button>
          </div>
        </div>
      );
    }

    const currentQuestion = questions[currentQuestionIndex];

    return (
      <div className="flex flex-col items-center justify-center h-screen bg-zinc-50 dark:bg-black">
        <div className="flex flex-col items-center justify-center w-full max-w-3xl px-16 py-32 bg-white dark:bg-black rounded-xl shadow-xl">
          <h1 className="text-3xl font-bold text-zinc-500 dark:text-zinc-50 mb-8">
            Soal {currentQuestionIndex + 1} dari {totalQuestions}
          </h1>

          <div className="mb-6">
            <p className="text-xl text-zinc-600 dark:text-zinc-400">{currentQuestion.question}</p>
          </div>

          <div className="space-y-4">
            {currentQuestion.options.map((option: string, index: number) => (
              <div
                key={index}
                className="flex items-center justify-between px-6 py-3 rounded-lg border border-zinc-200/30 dark:border-zinc-400/20 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <span className="w-10 text-gray-500">{option}</span>
                <span
                  className={`cursor-pointer flex-1 items-center justify-center px-3 py-2 rounded-lg ${selectedOption === index ? 'bg-blue-100 dark:bg-blue-900/30 border-blue-400 dark:border-blue-500' : 'border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors'}`}
                  onClick={() => handleOptionSelect(index)}
                >
                  {option}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between w-full">
            <div className="text-xl text-zinc-600 dark:text-zinc-400 mb-4">
              Score: {score} / {currentQuestionIndex + 1}
            </div>
            <button
              onClick={handleNextQuestion}
              className="px-6 py-2 bg-zinc-500 text-white rounded-lg hover:bg-zinc-600 transition-colors disabled:opacity-50"
              disabled={currentQuestionIndex + 1 >= totalQuestions}
            >
              {currentQuestionIndex + 1 >= totalQuestions ? 'Selesai' : 'Lanjut'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-between py-32 px-16 bg-white dark:bg-black sm:items-start">
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            Latihan Soal AAS SMP
          </h1>
          <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            Pilih jawaban yang tepat untuk setiap soal. Hasilnya akan tersimpan secara otomatis.
          </p>
        </div>

        <div className="flex flex-col gap-4 text-base font-medium sm:flex-row">
          <a
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]"
            href="https://vercel.com/new?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Image className="dark:invert h-[14px] w-4" src="/vercel.svg" alt="Vercel logomark" width={16} height={14} />
            Deploy Now
          </a>
          <a
            className="flex h-12 w-full items-center justify-center rounded-full border border-solid border-black/[.08] px-5 transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a] md:w-[158px]"
            href="https://nextjs.org/docs?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
            target="_blank"
            rel="noopener noreferrer"
          >
            Documentation
          </a>
        </div>
      </main>
    </div>
  );
}