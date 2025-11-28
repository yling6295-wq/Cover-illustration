
import { GoogleGenAI, Type } from "@google/genai";
import { PaperData } from "../types";

// Helper to ensure API key is available or throw error
const getAIClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found. Please select an API key.");
  }
  return new GoogleGenAI({ apiKey });
};

// New function: Extract details from an uploaded file (PDF/Image)
export const extractPaperDetails = async (base64Data: string, mimeType: string): Promise<PaperData> => {
  const ai = getAIClient();

  const prompt = `
    Analyze the provided document (scientific paper or screenshot).
    Extract the following details and return them in a strict JSON format:
    
    1. "title": The full title of the paper.
    2. "authors": A single string listing the authors (e.g. "Jane Doe, John Smith").
    3. "journal": The journal name if visible (e.g. "Nature", "Advanced Science"). If not found, guess based on layout or return "Scientific Journal".
    4. "abstract": The full text of the abstract.
    
    If any field is missing, try to infer it or leave it as an empty string.
  `;

  try {
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
        parts: [
            { inlineData: { mimeType, data: base64Data } },
            { text: prompt }
        ]
        },
        config: {
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.OBJECT,
            properties: {
            title: { type: Type.STRING },
            authors: { type: Type.STRING },
            journal: { type: Type.STRING },
            abstract: { type: Type.STRING },
            },
            required: ["title", "authors", "abstract"]
        }
        }
    });

    if (response.text) {
        return JSON.parse(response.text) as PaperData;
    }
  } catch (error: any) {
    console.error("Gemini Extraction Error:", error);
    // Propagate error message clearly
    throw error;
  }
  
  throw new Error("Failed to extract data from file.");
};

export const generateImagePrompt = async (paper: PaperData): Promise<string> => {
  const ai = getAIClient();
  
  // We use a structured approach to ensure the image is RELEVANT and TEXT-FREE.
  const prompt = `
    You are an expert Scientific Illustrator and Art Director.
    Your task is to write a highly specific image generation prompt based on this research paper.
    
    Paper Title: ${paper.title}
    Abstract: ${paper.abstract}
    
    STEPS TO CREATE THE PROMPT:
    1.  **Analyze the Abstract**: Identify the main physical subject (e.g., a specific cell type, a new material crystal, a solar panel, a robot).
    2.  **Visualize the Mechanism**: How does it work? (e.g., "repelling water", "emitting light", "folding proteins").
    3.  **Construct the Scene**: Place the subject in a dramatic, clean, macro-photography style environment.
    
    STRICT RULES:
    *   **NO TEXT, NO LETTERS, NO LABELS, NO GRAPHS, NO CHARTS** in the image.
    *   The image must be an **artistic 3D render** or **digital painting**, NOT a poster.
    *   Do not describe "a cover of a journal". Describe **the scene itself**.
    
    OUTPUT FORMAT (Write a single paragraph):
    "A hyper-realistic 3D render of [Subject] [Action/Interaction]. The setting is [Environment/Background]. The lighting is [Lighting Style]. The material looks [Material Texture]. Cinematic composition, high detail, scientific visualization style."
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
  });

  // Fallback if model returns empty
  return response.text || `A hyper-realistic scientific 3D render of ${paper.title}, cinematic lighting, macro details, no text.`;
};

export const generateCoverImage = async (imagePrompt: string, modelName: string): Promise<string> => {
  const ai = getAIClient();
  
  try {
    // Append negative prompt logic implicitly via positive prompt reinforcement
    // because not all models support negativePrompt arg directly in standard config.
    const strictPrompt = `${imagePrompt} -- NO text, NO labels, NO words, NO graphs, NO watermarks. Pure 3D artwork.`;

    // Handle Imagen models
    if (modelName.startsWith('imagen')) {
        const response = await ai.models.generateImages({
        model: modelName,
        prompt: strictPrompt,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/jpeg',
            aspectRatio: '3:4',
        },
        });

        if (response.generatedImages?.[0]?.image?.imageBytes) {
        return `data:image/jpeg;base64,${response.generatedImages[0].image.imageBytes}`;
        }
        throw new Error("No image generated from Imagen.");
    } 
    
    // Handle Gemini Models (Flash Image, Pro Image)
    const imageConfig: any = {
        aspectRatio: "3:4",
    };

    const response = await ai.models.generateContent({
        model: modelName,
        contents: {
        parts: [
            { text: strictPrompt }
        ]
        },
        config: {
        imageConfig
        }
    });

    // Extract image
    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
        }
    }

    throw new Error("No image generated from Gemini.");
  } catch (error: any) {
    console.error("Image Generation Error:", error);
    // Simplify error for UI if it's the common 403
    if (error.status === 403 || error.message?.includes('403')) {
        throw new Error("403 Permission Denied. Your API key may not be authorized for this model.");
    }
    throw error;
  }
};
