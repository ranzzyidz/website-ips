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

    // Menggunakan model Gemini terbaru via endpoint v1beta / generateContent
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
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
                  text: prompt || `Buat soal pilihan ganda Asesmen Akhir Semester (AAS) mata pelajaran ${subject || "Ilmu Pengetahuan Sosial"} kelas ${grade || "9"} SMP. Topik: ${topic || "semua materi"}. Kembalikan dalam format JSON murni berupa array objek dengan struktur: [{ id, question, options: [string, string, string, string], correctAnswer: number (0-3), explanation }]`,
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

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json(
        { error: `Gemini API error: ${errText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;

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
