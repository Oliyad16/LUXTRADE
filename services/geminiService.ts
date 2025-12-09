import { GoogleGenAI, Type } from "@google/genai";
import { Trade, AnalysisResult } from "../types";

const apiKey = process.env.API_KEY || ''; 

// Using a factory to create the AI instance only when needed to handle key updates if necessary
const getAI = () => new GoogleGenAI({ apiKey });

export const analyzeJournal = async (trades: Trade[], balance: number): Promise<AnalysisResult> => {
  if (!apiKey) {
    throw new Error("API Key is missing. Please check your environment configuration.");
  }

  // If no trades, return a generic friendly message
  if (trades.length === 0) {
    return {
      summary: "Your journal is empty.",
      strengths: ["Ready to start"],
      weaknesses: ["No data yet"],
      recommendation: "Log your first trade to get AI-powered insights."
    };
  }

  const ai = getAI();
  const tradeSummary = trades.slice(0, 50).map(t => 
    `Date: ${t.date}, Pair: ${t.pair}, Type: ${t.type}, PnL: ${t.pnl}, Result: ${t.status}, Setup: ${t.setup || 'N/A'}`
  ).join('\n');

  const prompt = `
    You are a professional forex trading mentor. Analyze the following recent trades for a student with a $${balance} account.
    
    Trades:
    ${tradeSummary}

    Provide a JSON response with:
    1. A brief summary of performance (tone: professional, encouraging but strict).
    2. A list of 3 key strengths.
    3. A list of 3 key weaknesses or risks detected.
    4. One specific actionable recommendation for the next trading week.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendation: { type: Type.STRING },
          }
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    return JSON.parse(text) as AnalysisResult;

  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return {
        summary: "Unable to generate analysis at this time.",
        strengths: [],
        weaknesses: [],
        recommendation: "Please try again later."
    };
  }
};
