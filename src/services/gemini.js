import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const GEMINI_MODEL = process.env.GEMINI_AI_MODEL || "gemini-2.5-flash-lite";

export async function generateResponse(prompt, systemInstruction) {
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: {
      temperature: 0.7,
      systemInstruction: systemInstruction || "Kamu adalah asisten AI yang ramah dan membantu.",
    },
  });
  return response.text;
}

export async function generateWithParts(parts, systemInstruction) {
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: parts,
    config: {
      temperature: 0.7,
      systemInstruction: systemInstruction || "Kamu adalah asisten AI yang ramah dan membantu.",
    },
  });
  return response.text;
}

export default ai;
