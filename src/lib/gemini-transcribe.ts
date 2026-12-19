import { GoogleGenAI } from "@google/genai";

function blobBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the recording."));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read the recording."));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/** What Gemini answers for silence, so it does not make words up. */
const NO_SPEECH = "[no speech]";

/** Transcribe one browser recording with the user's own Gemini API key. */
export async function transcribeWithGemini({
  apiKey,
  model,
  audio,
}: {
  apiKey: string;
  model: string;
  audio: Blob;
}) {
  if (!audio.size) throw new Error("The recording is empty.");
  const mimeType = audio.type.split(";")[0] || "audio/webm";
  const data = await blobBase64(audio);
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Transcribe the English speech in this audio accurately. Return only the spoken words, without commentary or quotation marks. If nobody speaks, return exactly ${NO_SPEECH}`,
          },
          { inlineData: { mimeType, data } },
        ],
      },
    ],
    config: { temperature: 0 },
  });
  const text = response.text?.trim();
  if (!text) throw new Error("Gemini did not return a transcript.");
  if (text.toLowerCase().startsWith(NO_SPEECH)) {
    throw new Error("No speech was heard. Try again.");
  }
  return text;
}
