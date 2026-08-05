# Gemini API Testing Guide

## Quick Start Tests

### 1. Health Check
Verify the API endpoint is running and configured:

```bash
curl https://dad-s-care-5d.vercel.app/api/chat
```

**Expected Response**:
```json
{
  "endpoint": "/api/chat",
  "method": "POST",
  "status": "ready",
  "model": "gemini-2.0-flash",
  "configured": true,
  "provider": "Google Gemini"
}
```

### 2. Test "Explain Paracetamol"
This is the primary test requested by the user:

```bash
curl -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {
        "role": "user",
        "content": "Explain paracetamol"
      }
    ]
  }'
```

**Expected Response (lines of SSE data)**:
```
data: {"type":"delta","content":"Paracetamol, also known as acetaminophen,"}
data: {"type":"delta","content":" is a common over-the-counter pain reliever"}
data: {"type":"delta","content":" and fever reducer."}
data: {"type":"delta","content":"\n\n## Key Facts:\n"}
data: {"type":"delta","content":"- **Medical Name**: Acetaminophen (US)\n"}
data: {"type":"delta","content":"- **Classification**: Analgesic and antipyretic\n"}
data: {"type":"delta","content":"- **Common Brand Names**: Tylenol, Panadol\n"}
...
data: {"type":"done"}
```

**Parse the response**:
```bash
curl -s -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "Explain paracetamol"}]}' \
  | grep -o '"content":"[^"]*"' | sed 's/"content":"//; s/"$//' | tr -d '\\n'
```

This should output continuous explanation text without errors.

### 3. Multi-turn Conversation Test
Test conversation history handling:

```bash
# First message
curl -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {
        "role": "user",
        "content": "What is the maximum dose of paracetamol?"
      }
    ]
  }'

# Follow-up with history
curl -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      {
        "role": "user",
        "content": "What is the maximum dose of paracetamol?"
      },
      {
        "role": "assistant",
        "content": "[response from first message]"
      },
      {
        "role": "user",
        "content": "What are the side effects?"
      }
    ]
  }'
```

### 4. Error Handling Tests

#### Test Invalid JSON
```bash
curl -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{invalid json}'
```

**Expected**: 400 error with "Invalid JSON request body."

#### Test Missing Messages
```bash
curl -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{}'
```

**Expected**: 400 error with validation error message

#### Test Rate Limiting
```bash
# Run 25 requests rapidly
for i in {1..25}; do
  curl -s -X POST https://dad-s-care-5d.vercel.app/api/chat \
    -H "Content-Type: application/json" \
    -d '{"messages": [{"role": "user", "content": "Hi"}]}' &
done
wait
```

**Expected**: Some requests return 429 "Too many requests" after 20 requests

### 5. Prescription Scanner Test
Verify the Prescription Scanner still works with Gemini Vision:

```bash
# If you have a prescription image file:
curl -X POST https://dad-s-care-5d.vercel.app/api/prescription/analyze \
  -F "image=@/path/to/prescription.jpg" \
  -F "patientId=test-patient-123"
```

**Expected**: 
- Success: Returns analyzed prescription data
- Error (quota): Returns specific quota error

## Detailed Error Scenarios

### Scenario 1: Quota Exceeded
**Indicator**: Error contains "RESOURCE_EXHAUSTED" or "quota exceeded"
```json
{"type":"error","content":"The Gemini API quota has been exceeded. Please wait a moment and try again. (Rate limit)"}
```
**Solution**: Upgrade API key plan or wait for quota reset

### Scenario 2: Invalid API Key
**Indicator**: Error contains "API key" or status 400
```json
{"type":"error","content":"API key not valid. Please pass a valid API key."}
```
**Solution**: Update `GEMINI_API_KEY` in Vercel project settings

### Scenario 3: Permission Denied
**Indicator**: Error contains "PERMISSION_DENIED" or status 403
```json
{"type":"error","content":"API permission denied. The configured API key does not have permission to access this model."}
```
**Solution**: Check API key has Generative AI API enabled in Google Cloud

### Scenario 4: Model Not Found
**Indicator**: Error contains "NOT_FOUND" or status 404
```json
{"type":"error","content":"The model \"gemini-2.0-flash\" is not available. Supported models: gemini-2.0-flash, gemini-1.5-pro, gemini-1.5-flash"}
```
**Solution**: Fallback system should automatically switch to gemini-1.5-pro or gemini-1.5-flash

## Frontend Integration Testing

### Test in Dashboard
1. Open https://dad-s-care-5d.vercel.app
2. Navigate to Dashboard
3. Click "Ask AI Assistant"
4. Type: "Explain paracetamol"
5. Click Send

**Expected**: Streaming response appears in chat box

### Test Error Display
1. Deploy with invalid `GEMINI_API_KEY`
2. Try the AI Assistant again
3. Verify error message is shown in UI (should match API response)

## Performance Testing

### Measure Latency
```bash
time curl -s -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "Hello"}]}' \
  | tail -1
```

**Expected**: First response within 2-3 seconds, total time < 10 seconds

### Measure Streaming Quality
```bash
curl -s -X POST https://dad-s-care-5d.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "Count from 1 to 10"}]}' \
  | grep -c '"delta"'
```

**Expected**: Multiple delta events (at least 3-5 chunks for this request)

## Logging & Debugging

### Check Server Logs
```bash
# View production logs
npx vercel logs dpl_eYzPXvuAhaKByoNksKmumhssFFT9 --limit 50

# Example diagnostic output:
# [/api/chat] GEMINI_API_KEY is configured and available.
# [/api/chat] Using model: gemini-2.0-flash, fallback models available: gemini-2.0-flash, gemini-1.5-pro, gemini-1.5-flash
# [/api/chat] Starting with model: gemini-2.0-flash
# [/api/chat] Sending request with 1 messages to Gemini
# [/api/chat] Stream started successfully with model gemini-2.0-flash
# [/api/chat] Received chunk (52 chars): "Paracetamol, also known as acetaminophen, is..."
```

### Check Frontend Errors
1. Open browser DevTools (F12)
2. Go to Console tab
3. Look for any client-side errors
4. Network tab should show POST to `/api/chat` with status 200

## Checklist Before Production

- [ ] `GEMINI_API_KEY` is set in Vercel environment variables
- [ ] API key has sufficient quota (check Google Cloud Console)
- [ ] Health check endpoint returns `"configured": true`
- [ ] "Explain paracetamol" returns valid response
- [ ] Multi-turn conversation works (assistant role recognized)
- [ ] Error messages are specific (not generic)
- [ ] Streaming chunks arrive incrementally
- [ ] Rate limiting is working (429 after 20 requests)
- [ ] Prescription Scanner works with image uploads
- [ ] No console errors in browser DevTools
- [ ] Response time is acceptable (< 10 seconds)

## Success Criteria

✅ **All tests pass when quota is available**
- [ ] Health check passes
- [ ] "Explain paracetamol" returns detailed medical information
- [ ] Multi-turn conversations maintain context
- [ ] Error messages are helpful and specific
- [ ] Streaming provides good UX
- [ ] Rate limiting prevents abuse
- [ ] Prescription Scanner analyzes images correctly
- [ ] No errors in production logs

---

**Test Environment**: Production (https://dad-s-care-5d.vercel.app)  
**API Provider**: Google Gemini  
**Status**: Ready for testing (awaiting quota availability)  
**Last Updated**: August 5, 2026
