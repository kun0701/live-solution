import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AnalysisResult } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Define the response schema for structured output
const insightSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    insights: {
      type: Type.ARRAY,
      description: "屏幕上识别到的学术问题及其解答列表。",
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: "识别到的问题文本。",
          },
          answer: {
            type: Type.STRING,
            description: "该问题的直接答案。",
          },
          explanation: {
            type: Type.STRING,
            description: "简明扼要的逐步解题说明。",
          },
          confidenceScore: {
            type: Type.NUMBER,
            description: "0到1之间的分值，表示AI对这是一个问题的置信度。",
          },
        },
        required: ["question", "answer", "explanation", "confidenceScore"],
      },
    },
  },
  required: ["insights"],
};

export const analyzeScreenContent = async (base64Image: string): Promise<AnalysisResult> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image,
            },
          },
          {
            text: `你是一个智能实时屏幕辅导老师。
            请分析提供的屏幕截图。
            识别任何可见的学术问题（数学、科学、编程、测验、常识等）。
            忽略被截断或部分显示的文本。只处理完整的问题。
            如果没有具体的可见问题，请返回空列表。
            请用简体中文提供非常简洁、直接的答案和解析，不要啰嗦，以提高速度。`,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: insightSchema,
        systemInstruction: "你是一个高效的助手。识别题目并用简体中文给出极简短的解答。",
        temperature: 0.1, // Low temperature for factual accuracy
      },
    });

    const text = response.text;
    if (!text) {
      return { insights: [] };
    }

    try {
      const data = JSON.parse(text) as AnalysisResult;
      return data;
    } catch (e) {
      console.error("Failed to parse JSON response:", text);
      return { insights: [] };
    }
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};