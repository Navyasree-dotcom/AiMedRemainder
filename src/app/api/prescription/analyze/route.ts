import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

interface ExtractedMedicine {
  name: string;
  strength: string;
  dosage: string;
  frequency: string;
  times?: string[];
  duration: string;
  instructions?: string;
  confidence: number;
  warnings?: string[];
}

interface AnalysisResult {
  medicines: ExtractedMedicine[];
  rawText: string;
  confidence: "high" | "medium" | "low";
  warnings?: string[];
}

/**
 * POST /api/prescription/analyze
 *
 * Analyzes prescription image using Gemini AI
 * - Extracts medicine details with confidence scoring
 * - Uses OCR text for improved accuracy
 * - Returns structured JSON with extracted medicines
 */
export async function POST(request: NextRequest) {
  try {
    const { base64, fileType, ocrText } = await request.json();

    if (!base64 || !fileType) {
      return NextResponse.json(
        { error: "Missing base64 or fileType" },
        { status: 400 }
      );
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      console.error("[Prescription Analyze] GEMINI_API_KEY not set");
      return NextResponse.json(
        { error: "AI service not configured" },
        { status: 500 }
      );
    }

    const client = new GoogleGenerativeAI(geminiKey);
    const model = client.getGenerativeModel({ model: "gemini-2.0-flash" });

    // Prepare the image data for Gemini
    let imagePart;
    if (fileType === "application/pdf") {
      // For PDF, use the OCR text with a guide prompt
      imagePart = {
        text: `You are analyzing a medical prescription. Extract all medicines from the following OCR text or image content.

OCR Text:
${ocrText || "No OCR text available"}

For each medicine found, extract:
- name: The medicine/drug name
- strength: Dosage strength (e.g., "500mg")
- dosage: How much to take (e.g., "2 tablets")
- frequency: How often (e.g., "twice daily", "3 times a day")
- times: Specific times if mentioned (e.g., ["morning", "evening"])
- duration: How long to take (e.g., "7 days", "2 weeks")
- instructions: Special instructions (e.g., "with food", "before bed")
- confidence: Your confidence 0-1 that this is correct

Return ONLY valid JSON in this format (no markdown, no explanation):
{
  "medicines": [
    {
      "name": "string",
      "strength": "string",
      "dosage": "string",
      "frequency": "string",
      "times": ["string"],
      "duration": "string",
      "instructions": "string or null",
      "confidence": 0.95,
      "warnings": []
    }
  ],
  "confidence": "high|medium|low",
  "warnings": ["any extraction uncertainties"]
}`,
      };
    } else {
      // For images, send the actual image
      imagePart = {
        inlineData: {
          mimeType: fileType,
          data: base64,
        },
      };
    }

    const systemPrompt = `You are a medical prescription analyzer. Your job is to extract medicine information from prescriptions with high accuracy.
Always return valid JSON only - no markdown, explanations, or extra text.
If you cannot extract medicine information, return {"medicines": [], "confidence": "low", "warnings": ["Unable to read prescription clearly"]}.`;

    const userPrompt = fileType === "application/pdf" 
      ? `Extract medicines from this prescription OCR text. Return ONLY valid JSON.`
      : `Extract all medicines from this prescription image. For each medicine, identify: name, strength, dosage, frequency, times, duration, instructions, and your confidence level (0-1). Return ONLY valid JSON, no markdown.`;

    console.log(
      `[Prescription Analyze] Analyzing prescription, type: ${fileType}`
    );

    const contentParts: any[] = [
      { text: systemPrompt },
      { text: userPrompt },
    ];

    // Add image/PDF content
    if (fileType === "application/pdf") {
      contentParts.push({ text: imagePart.text });
    } else {
      contentParts.push(imagePart);
    }

    const response = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: contentParts,
        },
      ],
    });

    const responseText = response.response.text();

    console.log("[Prescription Analyze] Raw response length:", responseText.length);

    // Parse JSON response
    let analysisResult: AnalysisResult;
    try {
      // Extract JSON from response (in case there's extra text)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : responseText;
      analysisResult = JSON.parse(jsonStr);
    } catch (parseErr) {
      console.error("[Prescription Analyze] JSON parse error:", parseErr);
      console.error("[Prescription Analyze] Response was:", responseText.slice(0, 500));
      return NextResponse.json(
        {
          error: "Failed to parse AI response",
          details: "Could not extract medicine information",
        },
        { status: 500 }
      );
    }

    // Validate structure
    if (!Array.isArray(analysisResult.medicines)) {
      analysisResult.medicines = [];
    }

    // Ensure each medicine has required fields
    analysisResult.medicines = analysisResult.medicines.map((med: any) => ({
      name: med.name || "",
      strength: med.strength || "",
      dosage: med.dosage || "",
      frequency: med.frequency || "",
      times: Array.isArray(med.times) ? med.times : [],
      duration: med.duration || "",
      instructions: med.instructions || null,
      confidence: typeof med.confidence === "number" ? med.confidence : 0.7,
      warnings: Array.isArray(med.warnings) ? med.warnings : [],
    }));

    console.log(
      `[Prescription Analyze] Extracted ${analysisResult.medicines.length} medicines`
    );

    return NextResponse.json(analysisResult);
  } catch (error) {
    console.error("[Prescription Analyze] Error:", error);
    return NextResponse.json(
      { error: "Analysis failed", details: String(error) },
      { status: 500 }
    );
  }
}
