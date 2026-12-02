'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { SunIcon, MoonIcon } from 'lucide-react';

interface QuizQuestion {
  id: number | string;
  question: string;
  type: 'multiple_choice' | 'essay';
  options?: string[];
  correctAnswer?: number;
  answer?: string;
  explanation?: string;
}

export default function Home() {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quizActive, setQuizActive] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [essayAnswer, setEssayAnswer] = useState('');
  const [score, setScore] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [darkMode, setDarkMode] = useState(false);

  const cacheKey = 'quiz-questions';

  useEffect(() => {
    loadQuestions();
    // Load theme preference
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    }
  }, []);

  const loadQuestions = async () => {
    setLoading(true);
    setError(null);
    try {
      const cachedQuestions = await get<QuizQuestion[]>(cacheKey);
      if (cachedQuestions && cachedQuestions.length > 0) {
        setQuestions(cachedQuestions);
        setTotalQuestions(cachedQuestions.length);
      } else {
        const response = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: 'semua materi',
            grade: '9',
            subject: 'Ilmu Pengetahuan Sosial'
          }),
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || 'Failed to fetch questions from API');
        }

        const data = await response.json();
        const parsedQuestions: QuizQuestion[] = data.questions;

        if (!parsedQuestions || parsedQuestions.length === 0) {
          throw new Error('Tidak ada soal yang diterima dari AI.');
        }

        await set(cacheKey, parsedQuestions);
        setQuestions(parsedQuestions);
        setTotalQuestions(parsedQuestions.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan tidak diketahui.');
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = () => {
    setQuizActive(true);
    setCurrentQuestionIndex(0);
    setScore(0);
    setSelectedOption(null);
    setEssayAnswer('');
  };

  const handleOptionSelect = (optionIndex: number) => {
    setSelectedOption(optionIndex);
  };

  const handleEssayChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setEssayAnswer(e.target.value);
  };

  const handleNextQuestion = () => {
    if (selectedOption === null && essayAnswer.trim() === '') return;

    const q = questions[currentQuestionIndex];
    if (q.type === 'multiple_choice') {
      if (selectedOption === q.correctAnswer) {
        setScore((prev) => prev + 1);
      }
    } else {
      // For essay, we count it as correct if answered (teacher will review)
      if (essayAnswer.trim().length > 0) {
        setScore((prev) => prev + 1);
      }
    }

    if (currentQuestionIndex + 1 < totalQuestions) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedOption(null);
      setEssayAnswer('');
    } else {
      setQuizActive(false);
      setCurrentQuestionIndex(totalQuestions);
    }
  };

  const resetCache = async () => {
    await set(cacheKey, null);
    loadQuestions();
  };

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    if (newMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  // 1. Loading State
  if (loading) {
    return (
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 ${darkMode ? 'bg-black text-white' : 'bg-zinc-50 text-black'}`}>
        <div className="bg-zinc-900/50 backdrop-blur-xl border border-white/10 p-12 rounded-3xl flex flex-col items-center gap-6 shadow-2xl ${darkMode ? 'text-white' : 'text-black'}" className="flex flex-col items-center justify-center">
          <div className="flex items-center justify-center">
            <SunIcon className="w-6 h-6 text-yellow-400" aria-hidden="true" />
            <p className="text-xl font-medium text-zinc-400">Memuat soal...</p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Error State
  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 ${darkMode ? 'bg-black text-white' : 'bg-zinc-50 text-black'}`}>
        <div className="bg-zinc-900/50 backdrop-blur-xl border border-red-500/20 p-10 rounded-3xl flex flex-col items-center text-center max-w-md shadow-2xl ${darkMode ? 'text-white' : 'text-black'}" className="flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
            <SunIcon className="text-red-600" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-semibold mb-2 text-white">Gagal Memuat</h2>
          <p className="text-zinc-400 mb-8">{error}</p>
          <button
            onClick={loadQuestions}
            className="w-full py-4 bg-white text-black rounded-2xl font-bold hover:bg-zinc-200 transition-all active:scale-95"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  // 3. Quiz Active State
  if (quizActive && currentQuestionIndex < totalQuestions) {
    const q = questions[currentQuestionIndex];
    return (
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-4 sm:p-6 ${darkMode ? 'bg-black' : 'bg-zinc-50'}`}>
        <div className="w-full max-w-2xl bg-zinc-900/40 backdrop-blur-xl border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl ${darkMode ? 'text-white' : 'text-black'}" className="flex flex-col items-center justify-center p-8 sm:p-10 rounded-[2.5rem] shadow-2xl">
          <div className="flex justify-between items-center mb-8">
            <span className="px-4 py-1.5 bg-white/5 border border-white/10 rounded-full text-sm font-medium text-zinc-400">
              Soal {currentQuestionIndex + 1} / {totalQuestions}
            </span>
            <span className="text-sm font-medium text-blue-400">Score: {score}</span>
          </div>

          <h1 className={`text-3xl sm:text-2xl font-medium leading-relaxed mb-8 ${darkMode ? 'text-white' : 'text-black'}`}>
            {q.question}
          </h1>

          {q.type === 'multiple_choice' ? (
            <div className="space-y-3 mb-10">
              {q.options!.map((option: string, index: number) => (
                <button
                  key={index}
                  onClick={() => handleOptionSelect(index)}
                  className={`w-full text-left p-5 rounded-2xl border transition-all duration-200 flex items-center gap-4 group ${
                    selectedOption === index
                      ? 'bg-blue-500/20 border-blue-500 dark:border-blue-400 dark:border-blue-400 text-white'
                      : 'border-transparent hover:bg-white/10 hover:border-white/10 text-zinc-300 group-hover:border-white/40 group-hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-full border border-white/20">
                    {String.fromCharCode(65 + index)}
                  </div>
                  <span className="text-base sm:text-lg group-hover:text-blue-400 group-hover:shadow-sm">{option}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="mb-10">
              <textarea
                value={essayAnswer}
                onChange={handleEssayChange}
                className="w-full p-5 rounded-2xl border border-white/5 bg-white/5 text-base resize-y min-h-[200px] focus:outline-none focus:border-blue-500 transition-all"
                placeholder="Tulis jawabanmu di sini..."
                rows={5}
              />
            </div>
          )}

          <div className="flex items-center justify-between w-full mb-4">
            <div className="text-xl text-zinc-400 mb-4">
              Score: {score} / {currentQuestionIndex + 1}
            </div>
            <button
              onClick={handleNextQuestion}
              className="w-full py-5 rounded-2xl font-bold text-lg transition-all active:scale-[0.98] ${
                selectedOption !== null || essayAnswer.trim() !== ''
                  ? 'bg-white text-black hover:bg-zinc-200'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }"
              disabled={selectedOption === null && essayAnswer.trim() === ''}
            >
              {currentQuestionIndex + 1 === totalQuestions ? 'Lihat Hasil' : 'Lanjut Ke Soal Berikutnya'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Result State
  if (!quizActive && questions.length > 0 && currentQuestionIndex >= totalQuestions) {
    const percentage = Math.round((score / totalQuestions) * 100);
    return (
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 ${darkMode ? 'bg-black' : 'bg-zinc-50'}`}>
        <div className="bg-zinc-900/50 backdrop-blur-xl border border-white/10 p-10 rounded-[3rem] flex flex-col items-center text-center max-w-sm shadow-2xl ${darkMode ? 'text-white' : 'text-black'}" className="flex flex-col items-center text-center max-w-sm shadow-2xl">
          <div className="relative w-32 h-32 mb-8">
             <svg className="w-full h-full transform -rotate-90">
                <circle cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-white/5" />
                <circle cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="8" fill="transparent"
                  strokeDasharray={364.4}
                  strokeDashoffset={364.4 - (364.4 * percentage) / 100}
                  className="text-blue-500 transition-all duration-1000" />
             </svg>
             <div className="absolute inset-0 flex items-center justify-center text-3xl font-bold">
               {percentage}%
             </div>
          </div>
          <h2 className="text-3xl font-bold mb-2">Latihan Selesai!</h2>
          <p className="text-zinc-400 mb-8 text-lg">Kamu menjawab <span className="text-white font-semibold">{score}</span> dari <span className="text-white font-semibold">{totalQuestions}</span> soal dengan benar.</p>

          <div className="flex flex-col w-full gap-3">
            <button
              onClick={startQuiz}
              className="w-full py-4 bg-white text-black rounded-2xl font-bold hover:bg-zinc-200 transition-all active:scale-95"
            >
              Ulangi Latihan
            </button>
            <button
              onClick={resetCache}
              className="w-full py-4 bg-zinc-800 text-white rounded-2xl font-semibold hover:bg-zinc-700 transition-all border border-white/5"
            >
              Ganti Soal Baru (AI)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5. Initial/Welcome State
  return (
    <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 overflow-hidden ${darkMode ? 'bg-black text-white' : 'bg-zinc-50 text-black'}`}>
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
        <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-blue-600 rounded-full blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-zinc-800 rounded-full blur-[120px]" />
      </div>

      <div className="relative z-10 bg-zinc-900/40 backdrop-blur-3xl border border-white/10 p-12 sm:p-16 rounded-[3.5rem] flex flex-col items-center text-center max-w-xl shadow-2xl ${darkMode ? 'text-white' : 'text-black'}" className="flex flex-col items-center text-center max-w-xl shadow-2xl">
        <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-700 rounded-3xl flex items-center justify-center mb-8 shadow-lg transform rotate-3">
          <SunIcon className="w-6 h-6 text-yellow-400" aria-hidden="true" />
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white to-zinc-500">
          Ujian IPS SMP
        </h1>

        <p className="text-zinc-400 text-lg sm:text-xl leading-relaxed mb-12">
          Asesmen Akhir Semester Kelas 9.<br />
          Latihan soal cerdas yang didukung oleh Gemini AI.
        </p>

        <div className="flex items-center gap-4 mb-12">
          <button
            onClick={toggleDarkMode}
            className="w-12 h-12 rounded-full border p-1 flex items-center justify-center transition-all ${
              darkMode
                ? 'bg-yellow-500 text-black border-yellow-500'
                : 'bg-white text-black border-white/10'
            }"
          >
            {darkMode ? <SunIcon className="w-6 h-6 text-yellow-400" aria-hidden="true" /> : <MoonIcon className="w-6 h-6 text-gray-400" aria-hidden="true" />}
          </button>

          <button
            onClick={startQuiz}
            className="flex-1 py-5 bg-white text-black rounded-[1.5rem] font-bold text-xl hover:bg-zinc-200 transition-all active:scale-95 shadow-lg"
          >
            Mulai Latihan
          </button>
        </div>

        <p className="mt-8 text-xs font-medium uppercase tracking-[0.2em] text-zinc-500">
          Created by
          <br />
          <span className="font-bold">Mhmdxripz (Bryan)</span>
        </p>
      </div>
    </div>
  );
}