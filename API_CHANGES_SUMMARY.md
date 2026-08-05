# API Changes Summary - Gemini Integration

## Overview
Complete refactoring from OpenAI to Google Gemini API with enhanced error handling and diagnostics.

## Key Changes

### 1. Environment Variables
**Before**:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-5
```

**After**:
```
GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-2.0-flash (optional)
```

### 2. API Chat Route (`/src/app/api/chat/route.ts`)

#### Import Changes
```typescript
// Before
import OpenAI from "openai";

// After
import { GoogleGenerativeAI } from "@google/generative-ai";
```

#### Model Configuration
```typescript
// Before
const model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
const openai = new OpenAI({ apiKey });

// After
const modelsToTry = [
  process.env.GEMINI_MODEL || DEFAULT_MODEL,
  "gemini-2.0-flash",
  "gemini-1.5-pro",
  "gemini-1.5-flash"
];
const genAI = new GoogleGenerativeAI(apiKey);
```

#### Message Format
```typescript
// Before (OpenAI format)
[{ role: "user", content: "Hello" }]

// After (Gemini format)
[{
  role: "user",
  parts: [{ text: "Hello" }]
}]
```

#### Stream Processing
```typescript
// Before (OpenAI stream events)
for await (const event of responseStream) {
  if (event.type === "response.output_text.delta") {
    send({ type: "delta", content: event.delta });
  }
}

// After (Gemini stream chunks)
for await (const chunk of result.stream) {
  if (chunk.candidates?.[0]?.content?.parts?.[0]?.text) {
    const text = chunk.candidates[0].content.parts[0].text;
    send({ type: "delta", content: text });
  }
}
```

#### Error Handling
```typescript
// Before - Generic error handling
catch (err) {
  const status = error?.status;
  if (status === 429) {
    friendly = "The AI service is busy. Please try again.";
  }
}

// After - Detailed error categorization
catch (err) {
  const httpStatus = error?.status || error?.statusCode || error?.response?.status || 500;
  const errorMessage = error?.message || String(err);
  
  console.error("[/api/chat] Gemini API error - Complete Diagnostic:", {
    httpStatus,
    message: errorMessage,
    isQuotaError: errorMessage.includes("quota") || httpStatus === 429,
    isAuthError: errorMessage.includes("API key") || httpStatus === 401,
    isPermissionError: httpStatus === 403,
  });
  
  if (httpStatus === 429 || errorMessage.includes("RESOURCE_EXHAUSTED")) {
    friendly = "The Gemini API quota has been exceeded. Please wait a moment and try again.";
  } else if (httpStatus === 401 || errorMessage.includes("UNAUTHENTICATED")) {
    friendly = "API Authentication failed. The API key may be invalid or expired.";
  } else if (httpStatus === 403 || errorMessage.includes("PERMISSION_DENIED")) {
    friendly = "API permission denied. The configured API key does not have permission.";
  }
  // ... more error types
}
```

### 3. Constants (`/src/lib/app/ai-chat.ts`)
```typescript
// Before
export const DEFAULT_MODEL = "gpt-5";

// After
export const DEFAULT_MODEL = "gemini-2.0-flash";
```

### 4. Package.json Changes
```diff
- "openai": "^7.3.0",
```

## Supported Models (Fallback Order)

1. **gemini-2.0-flash** ⭐ (Default - Recommended)
   - Latest and fastest
   - Excellent for real-time responses
   
2. **gemini-1.5-pro**
   - Most capable for complex tasks
   - Larger context window
   
3. **gemini-1.5-flash**
   - Optimized for speed
   - Lower latency

## Error Code Mapping

| HTTP Status | Gemini Error | Client Message | Action |
|---|---|---|---|
| 400 | INVALID_ARGUMENT | Request format was invalid | Check request structure |
| 401 | UNAUTHENTICATED | API key invalid or expired | Update API key |
| 403 | PERMISSION_DENIED | API key lacks permissions | Check API permissions |
| 429 | RESOURCE_EXHAUSTED | Quota exceeded | Wait or upgrade plan |
| 500+ | - | Service temporarily unavailable | Retry later |

## Testing Guide

### Health Check
```bash
curl https://dad-s-care-5d.vercel.app/api/chat
```

### Chat Test
```bash
curl -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {"role": "user", "content": "Explain paracetamol"}
    ]
  }'
```

### Expected Response (Success)
```
data: {"type":"delta","content":"Paracetamol is an analgesic..."}
data: {"type":"delta","content":" medication used to treat pain..."}
data: {"type":"done"}
```

### Expected Response (Error)
```
data: {"type":"error","content":"[Specific error message]"}
```

## Performance Notes

- **Streaming**: Chunks received incrementally for better UX
- **Token Limits**: Configurable via `MAX_OUTPUT_TOKENS`
- **Message History**: Limited to `MAX_HISTORY_MESSAGES` to control costs
- **Rate Limiting**: 20 requests/minute per IP to prevent abuse

## Migration from OpenAI

If reverting back to OpenAI in future:

1. Revert chat route to use `new OpenAI()` 
2. Update imports back to `"openai"`
3. Re-add to package.json: `"openai": "^7.3.0"`
4. Update message format: `[{ role, content }]`
5. Update stream event handling

## Configuration

### Environment Variables (Production)
Set in Vercel project settings under "Environment Variables":
- `GEMINI_API_KEY` - Google Gemini API key (required)
- `GEMINI_MODEL` - Model name (optional, defaults to `gemini-2.0-flash`)

### Development
Ensure `/vercel/share/.env.project` contains `GEMINI_API_KEY` or set directly:
```bash
export GEMINI_API_KEY=your_key_here
npm run dev
```

---

**Last Updated**: August 5, 2026  
**Status**: ✅ Complete - Awaiting quota availability for end-to-end testing
