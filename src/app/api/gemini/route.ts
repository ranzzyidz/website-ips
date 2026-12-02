import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { prompt, topic, grade, subject } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY tidak dikonfigurasi di server." },
        { status: 500 }
      );
    }

    const defaultPrompt = `Buat 20 soal pilihan ganda Asesmen Akhir Semester (AAS) mata pelajaran ${subject || "Ilmu Pengetahuan Sosial"} kelas ${grade || "9"} SMP. Topik: ${topic || "semua materi"}. Kembalikan dalam format JSON murni berupa array objek dengan struktur: [{ id, question, options: [string, string, string, string], correctAnswer: number (0-3), explanation }]. Pastikan tepat 20 soal dan format JSON valid tanpa markdown wrapper.`;

    // Daftar model yang dicoba secara bergantian jika terjadi 503 (High Demand)
    const models = ["gemini-3.5-flash-lite", "gemini-1.5-flash", "gemini-2.5-flash"];
    let response = null;
    let responseData = null;

    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: prompt || defaultPrompt,
                    },
                  ],
                },
              ],
              generationConfig: {
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (res.ok) {
          response = res;
          responseData = await res.json();
          break; // Berhasil, keluar dari loop
        } else {
          const errText = await res.text();
          // Jika bukan error 503, langsung hentikan atau lanjut
          if (res.status !== 503) {
            console.warn(`Model ${model} failed with status ${res.status}: ${errText}`);
          }
        }
      } catch (e) {
        console.warn(`Error fetching model ${model}:`, e);
      }
    }

    if (!response || !responseData) {
      return NextResponse.json(
        { error: "Gemini API sedang sibuk (503 High Demand). Silakan coba klik 'Ganti Soal Baru (AI)' beberapa saat lagi." },
        { status: 503 }
      );
    }

    const candidateText = responseData.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!candidateText) {
      return NextResponse.json(
        { error: "Respons kosong dari Gemini API." },
        { status: 500 }
      );
    }

    let parsedQuestions;
    try {
      parsedQuestions = JSON.parse(candidateText);
    } catch {
      // Fallback jika ada markdown wrapper
      const cleaned = candidateText.replace(/```json/g, "").replace(/```/g, "").trim();
      parsedQuestions = JSON.parse(cleaned);
    }

    return NextResponse.json({ questions: parsedQuestions });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
