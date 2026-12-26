"use client";

import { useState, useRef } from "react";

type Mode = "casual" | "email" | "bullets";

export default function Home() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [mode, setMode] = useState<Mode>("casual");
  const [rawText, setRawText] = useState("");
  const [cleanedText, setCleanedText] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [translateToEnglish, setTranslateToEnglish] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(chunksRef.current, { type: "audio/webm" });
        const audioFile = new File([audioBlob], "recording.webm", {
          type: "audio/webm",
        });

        // Stop mic track so the browser releases the microphone icon
        stream.getTracks().forEach((track) => track.stop());

        await processAudio(audioFile);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch {
      setError("Microphone access denied or unavailable.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processAudio = async (audioFile: File) => {
    setIsProcessing(true);
    setRawText("");
    setCleanedText("");
    setCopied(false);

    try {
      const formData = new FormData();
      formData.append("audioFile", audioFile);
      formData.append("mode", mode);
      formData.append("translate", String(translateToEnglish));

      const res = await fetch("/api/process-audio", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to process audio.");
        return;
      }

      setRawText(data.raw || "");
      setCleanedText(data.cleaned || "");
    } catch {
      setError("Network error while calling the API.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!cleanedText) return;
    await navigator.clipboard.writeText(cleanedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 p-6 font-sans text-zinc-900 dark:bg-black dark:text-zinc-100">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            Whisper Web Clone
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Groq Whisper STT + GPT-OSS Cleanup
          </p>
        </div>

        {/* Mode Selector */}
        <div className="flex justify-center gap-2">
          {(["casual", "email", "bullets"] as Mode[]).map((item) => (
            <button
              key={item}
              onClick={() => setMode(item)}
              disabled={isRecording || isProcessing}
              className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize transition ${mode === item
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black"
                  : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex justify-center">
          <button
            onClick={() => setTranslateToEnglish((prev) => !prev)}
            disabled={isRecording || isProcessing}
            className={`rounded-full border px-4 py-1 text-xs font-medium transition disabled:opacity-50 ${translateToEnglish
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
          >
            {translateToEnglish
              ? "Hindi / Hinglish → English: ON"
              : "Hindi / Hinglish → English: OFF"}
          </button>
        </div>

        {/* Record / Stop Button */}
        <div className="flex justify-center">
          <button
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isProcessing}
            className={`rounded-full px-8 py-3 text-sm font-semibold text-white transition disabled:opacity-50 ${isRecording
                ? "bg-red-600 hover:bg-red-700"
                : "bg-blue-600 hover:bg-blue-700"
              }`}
          >
            {isProcessing
              ? "Processing..."
              : isRecording
                ? "Stop Recording"
                : "Start Recording"}
          </button>
        </div>

        {error && (
          <p className="text-center text-sm text-red-500">{error}</p>
        )}

        {/* Output Boxes */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Raw Transcript (Whisper)
            </h2>
            <p className="min-h-[120px] whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">
              {rawText || "Speak something to see the raw transcript..."}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Cleaned Output (GPT-OSS)
              </h2>
              {cleanedText && (
                <button
                  onClick={handleCopy}
                  className="rounded-md border border-zinc-300 px-2 py-0.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
              )}
            </div>
            <p className="min-h-[120px] whitespace-pre-wrap text-sm text-zinc-900 dark:text-zinc-100">
              {cleanedText || "Your cleaned text will appear here..."}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
