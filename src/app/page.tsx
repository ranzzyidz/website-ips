'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Sun, Moon } from 'lucide-react';
import { get, set } from 'idb-keyval';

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
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setDarkMode(true);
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

  const restartQuiz = () => {
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setScore(0);
    setEssayAnswer('');
    setQuizActive(true);
  };

  const resetCache = async () => {
    await set(cacheKey, null);
    loadQuestions();
  };

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    localStorage.setItem('theme', newMode ? 'dark' : 'light');
  };

  const bgClass = darkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-50 text-zinc-900';
  const cardClass = darkMode ? 'bg-zinc-900/80 border-zinc-800 text-zinc-100' : 'bg-white/80 border-zinc-200 text-zinc-900';
  const textMuted = darkMode ? 'text-zinc-400' : 'text-zinc-600';

  // 1. Loading State
  if (loading) {
    return (
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 ${bgClass}`}>
        <div className={`backdrop-blur-xl border p-12 rounded-3xl flex flex-col items-center gap-6 shadow-2xl ${cardClass}`}>
          <Image className="animate-spin opacity-80" src="/spinner.svg" alt="Loading" width={48} height={48} />
          <p className={`text-xl font-medium tracking-tight ${textMuted}`}>Menyiapkan Soal IPS...</p>
        </div>
      </div>
    );
  }

  // 2. Error State
  if (error) {
    return (
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 ${bgClass}`}>
        <div className={`backdrop-blur-xl border border-red-500/20 p-10 rounded-3xl flex flex-col items-center text-center max-w-md shadow-2xl ${cardClass}`}>
          <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mb-6">
            <span className="text-2xl text-red-500 font-bold">!</span>
          </div>
          <h2 className="text-2xl font-semibold mb-2">Gagal Memuat</h2>
          <p className={`${textMuted} mb-8`}>{error}</p>
          <button
            onClick={loadQuestions}
            className={`w-full py-4 rounded-2xl font-bold transition-all active:scale-95 ${darkMode ? 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200' : 'bg-zinc-950 text-zinc-100 hover:bg-zinc-800'}`}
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
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-4 sm:p-6 ${bgClass}`}>
        <div className={`w-full max-w-2xl backdrop-blur-2xl border rounded-[2.5rem] overflow-hidden shadow-2xl p-8 sm:p-10 ${cardClass}`}>
          <div className="flex justify-between items-center mb-8">
            <span className={`px-4 py-1.5 border rounded-full text-sm font-medium ${darkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-300' : 'bg-zinc-100 border-zinc-200 text-zinc-600'}`}>
              Soal {currentQuestionIndex + 1} / {totalQuestions}
            </span>
            <span className="text-sm font-semibold text-blue-500">Score: {score}</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-semibold leading-relaxed mb-8">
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
                      ? 'bg-blue-500/10 border-blue-500 text-blue-600 dark:text-blue-400 font-medium'
                      : darkMode ? 'border-zinc-800 hover:bg-zinc-800/50 text-zinc-300' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
                  }`}
                >
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full border text-sm font-bold ${
                    selectedOption === index ? 'border-blue-500 bg-blue-500 text-white' : darkMode ? 'border-zinc-700 text-zinc-400' : 'border-zinc-300 text-zinc-600'
                  }`}>
                    {String.fromCharCode(65 + index)}
                  </div>
                  <span className="text-base sm:text-lg">{option}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="mb-10">
              <textarea
                value={essayAnswer}
                onChange={handleEssayChange}
                className={`w-full p-5 rounded-2xl border text-base resize-y min-h-[200px] focus:outline-none focus:border-blue-500 transition-all ${
                  darkMode ? 'border-zinc-800 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'
                }`}
                placeholder="Tulis jawaban uraianmu di sini..."
                rows={5}
              />
            </div>
          )}

          <button
            onClick={handleNextQuestion}
            disabled={selectedOption === null && essayAnswer.trim() === ''}
            className={`w-full py-5 rounded-2xl font-bold text-lg transition-all active:scale-[0.98] ${
              selectedOption !== null || essayAnswer.trim() !== ''
                ? darkMode ? 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200' : 'bg-zinc-950 text-zinc-100 hover:bg-zinc-800'
                : darkMode ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed' : 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
            }`}
          >
            {currentQuestionIndex + 1 === totalQuestions ? 'Lihat Hasil' : 'Lanjut Ke Soal Berikutnya'}
          </button>
        </div>
      </div>
    );
  }

  // 4. Result State
  if (!quizActive && questions.length > 0 && currentQuestionIndex >= totalQuestions) {
    const percentage = Math.round((score / totalQuestions) * 100);
    return (
      <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 ${bgClass}`}>
        <div className={`backdrop-blur-xl border p-10 rounded-[3rem] flex flex-col items-center text-center max-w-sm shadow-2xl ${cardClass}`}>
          <div className="relative w-32 h-32 mb-8">
             <svg className="w-full h-full transform -rotate-90">
                <circle cx="64" cy="64" r="58" stroke="currentColor" strokeWidth="8" fill="transparent" className={darkMode ? 'text-zinc-800' : 'text-zinc-200'} />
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
          <p className={`${textMuted} mb-8 text-lg`}>Kamu menjawab <span className="font-semibold">{score}</span> dari <span className="font-semibold">{totalQuestions}</span> soal dengan benar.</p>

          <div className="flex flex-col w-full gap-3">
            <button
              onClick={restartQuiz}
              className={`w-full py-4 rounded-2xl font-bold transition-all active:scale-95 ${darkMode ? 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200' : 'bg-zinc-950 text-zinc-100 hover:bg-zinc-800'}`}
            >
              Ulangi Latihan
            </button>
            <button
              onClick={resetCache}
              className={`w-full py-4 rounded-2xl font-semibold border transition-all ${darkMode ? 'border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300' : 'border-zinc-200 bg-zinc-100 hover:bg-zinc-200 text-zinc-700'}`}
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
    <div className={`flex flex-col items-center justify-center min-h-screen font-sans p-6 overflow-hidden relative ${bgClass}`}>
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
        <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-blue-600 rounded-full blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-zinc-800 rounded-full blur-[120px]" />
      </div>

      <div className={`relative z-10 backdrop-blur-3xl border p-12 sm:p-16 rounded-[3.5rem] flex flex-col items-center text-center max-w-xl shadow-2xl ${cardClass}`}>
        <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-700 rounded-3xl flex items-center justify-center mb-8 shadow-lg transform rotate-3">
          <span className="text-3xl">📚</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
          Ujian IPS SMP
        </h1>

        <p className={`${textMuted} text-lg sm:text-xl leading-relaxed mb-12`}>
          Asesmen Akhir Semester Kelas 9.<br />
          Latihan soal cerdas yang didukung oleh Gemini AI.
        </p>

        <div className="flex items-center gap-4 mb-12 w-full">
          <button
            onClick={toggleDarkMode}
            className={`w-14 h-14 rounded-2xl border flex items-center justify-center transition-all shrink-0 ${
              darkMode
                ? 'bg-zinc-800 border-zinc-700 text-yellow-400 hover:bg-zinc-700'
                : 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:bg-zinc-200'
            }`}
            title="Ganti Tema"
          >
            {darkMode ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
          </button>

          <button
            onClick={startQuiz}
            className={`flex-1 py-4 rounded-2xl font-bold text-lg transition-all active:scale-95 shadow-lg ${
              darkMode ? 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200' : 'bg-zinc-950 text-zinc-100 hover:bg-zinc-800'
            }`}
          >
            Mulai Latihan
          </button>
        </div>

        <div className={`pt-8 border-t w-full flex flex-col items-center gap-1 ${darkMode ? 'border-zinc-800' : 'border-zinc-200'}`}>
          <p className={`text-xs font-medium uppercase tracking-[0.2em] ${textMuted}`}>Created by</p>
          <p className="text-sm font-bold">Mhmdxripz (Bryan)</p>
        </div>
      </div>
    </div>
  );
}
