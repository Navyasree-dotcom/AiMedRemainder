# Prescription Scanner - Complete Guide

## Overview

The Prescription Scanner is an AI-powered feature that automatically extracts medicine details from prescription images using Google's Gemini AI and Tesseract OCR. Users can upload prescription photos or PDFs, review the extracted medicines, and add them to their dashboard with a single click.

## Features

### Image Processing
- **Multiple Input Methods:**
  - File upload (drag & drop or file picker)
  - Camera capture (mobile devices)
  - Support for JPG, PNG, and PDF formats
  - File size limit: 10MB

- **Automatic Enhancement:**
  - Tesseract.js client-side OCR
  - Image contrast enhancement
  - Crop and rotation support
  - Optimal preprocessing for medical text

### AI-Powered Extraction
- **Medicine Fields Extracted:**
  - Medicine/drug name
  - Strength/dosage amount (e.g., "500mg")
  - How much to take (e.g., "2 tablets")
  - Frequency (e.g., "twice daily")
  - Scheduled times if mentioned (e.g., "morning", "evening")
  - Duration (e.g., "7 days")
  - Special instructions (e.g., "with food")

- **Confidence Scoring:**
  - Individual confidence per medicine (0-1)
  - Overall extraction confidence (high/medium/low)
  - Uncertainty warnings for questionable fields

### Review & Edit
- **Before Adding to Dashboard:**
  - Review all extracted medicines
  - Edit any field with uncertainty
  - Add or delete medicines
  - Add new medicines manually
  - Batch process multiple medicines

- **Visual Feedback:**
  - Color-coded confidence (green: high, yellow: medium, red: low)
  - Expandable cards for each medicine
  - Edit mode with inline form fields
  - Warnings for extraction issues

## How to Use

### Step 1: Access Scanner
1. Go to Dashboard
2. Click "Scan Prescription" button in the welcome card
3. Or use the "Scan Prescription" quick action

### Step 2: Upload Image
Choose one of three methods:

**Method 1: Drag & Drop**
- Drag prescription image onto the drop zone
- Works with JPG, PNG, or PDF

**Method 2: File Upload**
- Click "Choose File" button
- Select from your device
- JPG, PNG, or PDF formats

**Method 3: Camera (Mobile)**
- Click "Take Photo" button
- Use device camera to capture prescription
- Automatically converts to JPEG

### Step 3: Preview & Analyze
1. Preview shows uploaded image/PDF
2. File details displayed (name, size)
3. Click "Analyze" to extract medicines
4. Processing takes 5-30 seconds depending on image quality

### Step 4: Review Results
1. Extracted medicines displayed in expandable cards
2. Each medicine shows:
   - Name and basic details
   - Confidence score (% on right)
   - Color-coded confidence level
   - Edit button for corrections

3. For each medicine:
   - **Expand**: Click card to see all details
   - **Edit**: Click "Edit" to modify fields
   - **Delete**: Click "Delete" to remove
   - **Add More**: Click "Add Another Medicine" to manually add more

### Step 5: Confirm & Add
1. Review all medicines and make corrections
2. Click "Add to Medicines" button
3. Medicines automatically added to dashboard
4. Start receiving reminders immediately

## Technical Details

### API Routes

#### POST /api/prescription/upload
Handles prescription file uploads.

**Request:**
```
Content-Type: multipart/form-data
File: <binary prescription image/PDF>
```

**Response:**
```json
{
  "success": true,
  "base64": "iVBORw0KGgoAAAANS...",
  "fileName": "prescription.jpg",
  "fileType": "image/jpeg",
  "fileSize": 245182
}
```

#### POST /api/prescription/analyze
Analyzes prescription using Gemini AI.

**Request:**
```json
{
  "base64": "iVBORw0KGgoAAAANS...",
  "fileType": "image/jpeg",
  "ocrText": "Optional OCR extracted text"
}
```

**Response:**
```json
{
  "medicines": [
    {
      "name": "Aspirin",
      "strength": "500mg",
      "dosage": "2 tablets",
      "frequency": "Twice daily",
      "times": ["morning", "evening"],
      "duration": "7 days",
      "instructions": "With food",
      "confidence": 0.95,
      "warnings": []
    }
  ],
  "confidence": "high",
  "warnings": ["Handwritten text - manual verification recommended"]
}
```

### Client-Side OCR

Uses Tesseract.js loaded from CDN:
- Library: `tesseract.js@v5.1.1`
- Language: English ("eng")
- Only for image files (PDFs bypass OCR)
- Results merged with AI analysis

**OCR Utilities** (`src/lib/dadcare/ocr.ts`):
- `extractTextFromImage()` - OCR text extraction
- `preprocessImage()` - Image enhancement/cropping
- `base64ToCanvas()` - Image format conversion
- `cleanupOCR()` - Resource cleanup

### Components

#### PrescriptionScannerDialog
Main component managing the scanner flow.

Props:
- `open: boolean` - Dialog visibility
- `onOpenChange: (open: boolean) => void` - Dialog state callback
- `onMedicinesExtracted: (medicines: ExtractedMedicine[]) => void` - Callback when medicines confirmed

**Features:**
- Three-step flow: upload → processing → review
- Error handling and display
- Loading state management
- File validation

#### PrescriptionReviewScreen
Medicine review and editing interface.

Props:
- `result: AnalysisResult` - AI extraction result
- `onConfirm: (medicines: ExtractedMedicine[]) => void` - Confirm callback
- `onBackToUpload: () => void` - Back button callback

**Features:**
- Expandable medicine cards
- Inline editing with form fields
- Add/delete/edit medicines
- Confidence visual indicators
- Warning display

### Confidence Scoring

Gemini AI returns confidence 0-1 for each medicine:
- **High (0.8+)**: Green indicator, safe to add
- **Medium (0.5-0.79)**: Yellow indicator, review carefully
- **Low (<0.5)**: Red indicator, manual verification needed

Overall confidence determined by minimum confidence:
- All medicines >= 0.8: "high"
- Most medicines >= 0.5: "medium"
- Any medicine < 0.5: "low"

## Troubleshooting

### Issue: "Failed to analyze prescription"
**Causes:**
- Image quality too low
- Handwritten text not clear
- Non-prescription document
- Network timeout

**Solutions:**
- Try with clearer photo
- Ensure good lighting
- Use printed prescriptions preferentially
- Check internet connection

### Issue: "VAPID key conversion failed" or analysis hangs
**Causes:**
- GEMINI_API_KEY not set
- Rate limiting from AI service
- Browser cache issues

**Solutions:**
- Verify `GEMINI_API_KEY` in environment variables
- Wait and retry after 1 minute
- Clear browser cache and try again

### Issue: Medicine fields are blank or wrong
**Causes:**
- Prescription format not recognized
- Handwritten text illegible
- Non-standard medical document

**Solutions:**
- Manually edit fields before confirming
- Use "Add Another Medicine" for manual entry
- Delete incorrect extraction and re-upload

### Issue: Camera not working on mobile
**Causes:**
- Permission not granted
- Browser doesn't support camera
- Device privacy settings

**Solutions:**
- Allow camera permission when prompted
- Use file upload instead
- Try different browser

## Best Practices

### For Best Results
1. **Clear Photos**: Take well-lit prescription photos
2. **Fill Frame**: Ensure prescription fills most of the frame
3. **Straight Angle**: Hold prescription straight (not angled)
4. **Focus**: Ensure text is sharp and readable
5. **Complete Prescriptions**: Include full prescription details

### Before Adding
1. Always review extracted data
2. Verify medicine names match prescription
3. Check dosage and frequency are correct
4. Add any missing medicines manually
5. Delete any incorrect extractions

### For Handwritten Prescriptions
- AI may have lower confidence
- Carefully review all fields
- Consider manual entry if quality too low
- Use "Edit" to correct ambiguous text

## Data Privacy

- **File Processing**: Images processed only for extraction
- **No Storage**: Files not stored on server
- **Local Processing**: OCR runs entirely in browser
- **API Calls**: Only base64 and extracted text sent to Gemini
- **User Data**: Extracted medicines saved only in user's dashboard

## API Key Requirements

**Required Environment Variable:**
- `GEMINI_API_KEY` - Google Gemini API key for AI analysis

**Optional:**
- `TESSERACT_WORKER_PATH` - Custom Tesseract worker path

## Rate Limiting

- Gemini API has usage limits
- If hitting limits: wait 1 minute and retry
- Contact support for quota increases

## Browser Support

**Supported:**
- Chrome/Edge 60+
- Firefox 55+
- Safari 11+
- Mobile browsers (iOS Safari, Chrome Android)

**Note:** Requires:
- File API support
- Canvas API support
- Fetch API support
- Service Worker (for offline support)

## File Size Limits

- **Max Upload**: 10MB per file
- **Recommended**: <5MB for optimal performance
- **PDFs**: Large multi-page PDFs may timeout

## Performance Tips

1. Use JPG format (smaller than PNG)
2. Crop prescription area before uploading
3. Ensure good image quality to reduce analysis time
4. Use mobile camera for instant capture vs file upload

## Feedback & Issues

Report issues or suggest improvements:
- Check PRESCRIPTION_SCANNER_GUIDE.md for solutions
- Review extracted data confidence scores
- Manually edit for better results
- Contact support for persistent issues

---

**Version**: 1.0  
**Last Updated**: August 2026  
**Feature Status**: Production Ready
