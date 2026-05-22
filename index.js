import { GoogleGenAI } from "@google/genai";
import "dotenv/config";
import fs from "fs/promises";
import multer from "multer";
import express from "express";

const ai = new GoogleGenAI({});
const app = express();
const upload = multer();

const GEMINI_MODEL = process.env.GEMINI_MODEL ||"gemini-3.5-flash";

const karakterAI = process.env.AI_CHARACTER || "Kamu adalah asisten AI yang ramah, informatif, dan suka membantu. Gunakan bahasa Indonesia yang santai namun profesional.";

app.use(express.json());
app.use(express.static('public'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server ready on http://localhost:${PORT}`));

app.post('/api/chat', async (req, res) => {
    const { conversation } = req.body;
    try {
        if (!Array.isArray(conversation)) throw new Error('Messages must be an array!');

        let isValid = true;

        conversation.forEach(({ role, text }) => {
          if (!isValid) return;

          if(!['model', 'user'].includes(role)) {
            isValid = false;
          }

          if(!text || typeof text !== 'string') {
            isValid = false;
          }
        });

        if(!isValid) {
          return res.status(400).json({ message: "payload nggak valid gan!" })
        }
        
        const contents = conversation.map(({ role, text }) => ({
            role,
            parts: [{ text }]
        }));

        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents,
            config: {
                temperature: 0.9,
                systemInstruction: "Jawab hanya menggunakan bahasa Indonesia.",
            },
        });

        res.status(200).json({ result: response.text });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post("/generate-text", async (req, res) => {
  const { prompt } = req.body;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction: karakterAI,
      },
    });

    res.status(200).json({ result: response.text });
  } catch (e) {
    console.log(e);
    res.status(500).json({ message: e.message });
  }
});

app.post("/generate-from-file", upload.single("file"), async (req, res) => {
  const { prompt } = req.body;

  if (!req.file) {
    return res.status(400).json({ message: "File is required." });
  }

  const base64Data = req.file.buffer.toString("base64");
  const mimeType = req.file.mimetype;

  let defaultPrompt = "Tolong analisis file berikut.";
  if (mimeType.startsWith("image/")) {
    defaultPrompt = "Tolong buat deskripsi dari gambar berikut.";
  } else if (mimeType.startsWith("audio/")) {
    defaultPrompt = "Tolong buatkan transkrip dari rekaman berikut.";
  } else {
    defaultPrompt = "Tolong buat ringkasan dari dokumen berikut.";
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          text: prompt ?? defaultPrompt,
          type: "text",
        },
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType,
          },
        },
      ],
      config: {
        systemInstruction: karakterAI,
      },
    });

    res.status(200).json({ result: response.text });
  } catch (e) {
    console.log(e);
    res.status(500).json({ message: e.message });
  }
});
