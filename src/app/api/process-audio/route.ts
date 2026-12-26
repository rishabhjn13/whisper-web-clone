import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const MODE_PROMPTS: Record<string, string> = {
    casual:
        "Fix grammar and punctuation, remove filler words (um, uh, like), and resolve self-corrections. Keep a natural, casual tone.",
    email:
        "Turn this spoken transcript into a clear, concise, professional email. Remove all filler words and resolve self-corrections.",
    bullets:
        "Extract the key points from this spoken transcript as clean, concise bullet points. Remove filler words and resolve self-corrections.",
};


export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();

        const audioFile = formData.get("audioFile") as File;

        const translate = formData.get("translate") === "true";

        if (!audioFile) {
            return NextResponse.json({ error: "No audio file provided" }, { status: 400 })
        }
        const mode = formData.get("mode") as string || "casual";

        const transcription = translate
            ? await groq.audio.translations.create({
                file: audioFile,
                model: "whisper-large-v3",
            })
            : await groq.audio.transcriptions.create({
                file: audioFile,
                model: "whisper-large-v3-turbo",
                language: "en",
            });

        const rawText = transcription.text;
        if (!rawText.trim()) {
            return NextResponse.json({ raw: "", cleaned: "" });
        }

        const systemPrompt = MODE_PROMPTS[mode] || MODE_PROMPTS.casual;

        const completion = await groq.chat.completions.create({
            model: "openai/gpt-oss-20b",
            temperature: 0.2,
            messages: [
                {
                    role: "system",
                    content: `${systemPrompt} Return ONLY the cleaned text. Do not add commentary or quotes.`,
                },
                {
                    role: "user",
                    content: rawText,
                },
            ],
        })
        const cleanedText = completion.choices[0]?.message?.content?.trim() || "";
        return NextResponse.json({ raw: rawText, cleaned: cleanedText });

    } catch (error) {
        console.error("Groq error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "An unexpected error occurred" },
            { status: 500 }
        );
    }


}