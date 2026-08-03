/**
 * OCR utilities for prescription scanning
 * Uses Tesseract.js for client-side text extraction from images
 */

declare global {
  interface Window {
    Tesseract: any;
  }
}

let tesseractLoaded = false;
let tesseractWorker: any = null;

/**
 * Load Tesseract.js from CDN if not already loaded
 */
async function loadTesseract(): Promise<any> {
  if (typeof window === "undefined") {
    throw new Error("Tesseract OCR only works in browser");
  }

  // Check if already loaded
  if (window.Tesseract) {
    return window.Tesseract;
  }

  // Load from CDN
  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@v5.1.1/dist/tesseract.min.js";
  script.async = true;

  return new Promise((resolve, reject) => {
    script.onload = () => {
      if (window.Tesseract) {
        tesseractLoaded = true;
        resolve(window.Tesseract);
      } else {
        reject(new Error("Tesseract failed to load"));
      }
    };
    script.onerror = () => reject(new Error("Failed to load Tesseract from CDN"));
    document.head.appendChild(script);
  });
}

/**
 * Extract text from image using OCR
 * Optimized for prescription documents
 */
export async function extractTextFromImage(imageUrl: string): Promise<string> {
  try {
    console.log("[OCR] Loading Tesseract...");
    const Tesseract = await loadTesseract();

    if (!tesseractWorker) {
      console.log("[OCR] Creating worker...");
      tesseractWorker = await Tesseract.createWorker({
        // Use healthcare language model if available
        langPath: "https://cdn.jsdelivr.net/npm/tesseract.js-core@v5.1.1/",
      });
      await tesseractWorker.loadLanguage("eng");
      await tesseractWorker.initialize("eng");
    }

    console.log("[OCR] Recognizing text...");
    const result = await tesseractWorker.recognize(imageUrl);
    const text = result.data.text;

    console.log(`[OCR] Extracted ${text.length} characters`);
    return text;
  } catch (error) {
    console.error("[OCR] Error:", error);
    throw error;
  }
}

/**
 * Process image before OCR for better results
 * - Crop to relevant area
 * - Enhance contrast
 * - Adjust rotation if needed
 */
export async function preprocessImage(
  canvas: HTMLCanvasElement,
  options: {
    crop?: { x: number; y: number; width: number; height: number };
    contrast?: number; // 0-100, default 50
    rotate?: number; // degrees
  } = {}
): Promise<HTMLCanvasElement> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not get canvas context");

  // Handle rotation
  if (options.rotate && options.rotate !== 0) {
    const originalCanvas = canvas;
    canvas = document.createElement("canvas");
    canvas.width = originalCanvas.width;
    canvas.height = originalCanvas.height;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((options.rotate * Math.PI) / 180);
    ctx.drawImage(originalCanvas, -originalCanvas.width / 2, -originalCanvas.height / 2);
    ctx.restore();
  }

  // Handle crop
  if (options.crop) {
    const croppedCanvas = document.createElement("canvas");
    croppedCanvas.width = options.crop.width;
    croppedCanvas.height = options.crop.height;

    const croppedCtx = croppedCanvas.getContext("2d");
    if (!croppedCtx) throw new Error("Could not get cropped canvas context");

    croppedCtx.drawImage(
      canvas,
      options.crop.x,
      options.crop.y,
      options.crop.width,
      options.crop.height,
      0,
      0,
      options.crop.width,
      options.crop.height
    );

    canvas = croppedCanvas;
  }

  // Handle contrast enhancement
  if (options.contrast && options.contrast !== 50) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Convert contrast value (0-100) to multiplier
    const contrastFactor = (options.contrast - 50) / 50;

    for (let i = 0; i < data.length; i += 4) {
      // R, G, B channels
      for (let j = 0; j < 3; j++) {
        // Apply contrast: new_value = 128 + (value - 128) * factor
        data[i + j] = 128 + (data[i + j] - 128) * (1 + contrastFactor);
        // Clamp to 0-255
        data[i + j] = Math.max(0, Math.min(255, data[i + j]));
      }
    }

    ctx.putImageData(imageData, 0, 0);
  }

  return canvas;
}

/**
 * Convert base64 image to canvas
 */
export async function base64ToCanvas(base64: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not get canvas context"));
        return;
      }

      ctx.drawImage(img, 0, 0);
      resolve(canvas);
    };

    img.onerror = () => reject(new Error("Failed to load image"));

    img.src = `data:image/jpeg;base64,${base64}`;
  });
}

/**
 * Cleanup OCR resources
 */
export async function cleanupOCR(): Promise<void> {
  if (tesseractWorker) {
    try {
      await tesseractWorker.terminate();
      tesseractWorker = null;
    } catch (error) {
      console.error("[OCR] Error during cleanup:", error);
    }
  }
}
