# Push Notifications Debugging Guide

## Current Status

**Live URL:** https://dad-s-care-5d-fqbjvovus-navyasreelakkisetty-3718s-projects.vercel.app

The push notifications system now includes comprehensive error handling and detailed logging.

## Subscription States

### 1. **Permission: Granted** → **Subscription: Active** ✓
- Best case: Everything working
- User granted notification permission
- Service Worker registered successfully
- VAPID key fetched and validated
- PushManager.subscribe() succeeded
- Backend saved subscription
- Ready to send test notifications

### 2. **Permission: Granted** → **Subscription: Pending** + Error Message ⚠️
- Subscription process started but failed
- **Error banner will show specific failure reason** (see error types below)
- User can click toggle again to retry
- Check browser console for detailed logs (see Console Logs section)

### 3. **Permission: Denied**
- User blocked notifications at browser level
- Toggle is disabled
- "How to unblock" button shows instructions
- Fix: Click lock icon in address bar → Site settings → Allow notifications

### 4. **Permission: Prompt** (first time)
- Browser hasn't asked yet
- Click toggle to trigger permission prompt
- Accept to continue with subscription

## Error Types & Solutions

### Error: "VAPID public key is empty or missing from server"
**Cause:** Environment variable not set or not loaded  
**Fix:**
```bash
# Check environment variables in Vercel
vercel env list

# Should show:
# NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
# VAPID_PUBLIC_KEY=...
# VAPID_PRIVATE_KEY=...

# If missing, set them:
vercel env add NEXT_PUBLIC_VAPID_PUBLIC_KEY <your_key>
vercel env add VAPID_PUBLIC_KEY <your_key>
vercel env add VAPID_PRIVATE_KEY <your_key>
```

### Error: "Failed to fetch VAPID key (503)"
**Cause:** Server error when requesting VAPID key  
**Fix:**
1. Check `/api/push/vapid-public-key` endpoint in browser console
2. Redeploy: `git push origin make-changes`
3. Check Vercel logs: `vercel logs`

### Error: "VAPID key conversion failed"
**Cause:** VAPID key format is invalid (not base64url encoded)  
**Fix:**
1. Verify VAPID keys are properly generated
2. They should be base64url encoded (no padding, - and _ instead of + and /)
3. Regenerate using:
```bash
npx web-push generate-vapid-keys
```

### Error: "Failed to save subscription to backend"
**Cause:** Database error or validation failure  
**Fix:**
1. Check server logs: `vercel logs`
2. Verify database connection (Neon/Supabase)
3. Ensure `PushSubscription` table exists in database

### Error: "Subscription failed: NotAllowedError"
**Cause:** Service Worker not properly registered  
**Fix:**
1. Check DevTools → Application → Service Workers
2. Should show `/sw.js` as "Active and running"
3. If not active:
   - Hard refresh (Ctrl+Shift+R)
   - Clear browser cache
   - Check `/sw.js` file exists
   - Check service worker logs in DevTools

## Browser Console Logs

Open DevTools (F12) and check Console tab for detailed logs:

### Service Worker Registration Logs
```
[ServiceWorkerRegister] Registering service worker at /sw.js
[ServiceWorkerRegister] Service Worker registered successfully
[ServiceWorkerRegister] Active worker: activated
```

### Push Subscription Logs
```
[usePushSubscription] Starting subscription process...
[usePushSubscription] Permission granted: true
[usePushSubscription] Fetching VAPID public key from /api/push/vapid-public-key...
[usePushSubscription] VAPID key response status: 200
[usePushSubscription] Got VAPID public key, length: 88
[usePushSubscription] Converting VAPID key with urlBase64ToUint8Array...
[usePushSubscription] VAPID key converted, length: 65
[usePushSubscription] Waiting for service worker to be ready...
[usePushSubscription] Service Worker is ready
[usePushSubscription] Calling PushManager.subscribe()...
[usePushSubscription] PushManager.subscribe() succeeded
[usePushSubscription] Saving subscription to /api/push/subscribe...
[usePushSubscription] Save response status: 200
[usePushSubscription] Subscription saved successfully!
```

### API Endpoint Logs (in Network tab)
Check each request:
1. **GET /api/push/vapid-public-key**
   - Status: 200
   - Response: `{ "publicKey": "..." }`

2. **POST /api/push/subscribe**
   - Status: 200
   - Response: `{ "ok": true, "id": "...", "endpoint": "..." }`

3. **POST /api/push/test** (after subscription)
   - Status: 200 (or 201 if using native)
   - Response: `{ "success": true }`

## Debugging Checklist

- [ ] Browser supports Push API (Chrome, Edge, Firefox, Safari 16+)
- [ ] Site is served over HTTPS (not localhost unless dev)
- [ ] Notification permission is "granted" or "prompt" (not "denied")
- [ ] Service Worker `/sw.js` is registered and active
- [ ] `NEXT_PUBLIC_VAPID_PUBLIC_KEY` environment variable is set
- [ ] VAPID keys are valid and properly formatted
- [ ] PushSubscription table exists in database
- [ ] Backend can reach push service (Firebase Cloud Messaging)
- [ ] No errors in Vercel logs (`vercel logs`)
- [ ] Try hard refresh: Ctrl+Shift+R (Windows/Linux) or Cmd+Shift+R (Mac)

## Testing Steps

1. **Open Settings Page**
   - Go to Settings/Dashboard
   - Scroll to "Push Notifications" section

2. **Check Initial Status**
   - Permission: Should show current state
   - Subscription: Should show "unsubscribed" or "subscribed"
   - Device: Should show "Connected"

3. **Enable Notifications**
   - Click toggle to subscribe
   - If first time: Accept browser permission prompt
   - Watch console logs (F12) for step-by-step progress
   - Should see "Subscription: Active" after 2-3 seconds

4. **Send Test Notification**
   - Once subscribed, click "Send Test Notification"
   - Should receive notification within seconds
   - Check if native or web mode based on UI

5. **Add Medicine & Schedule**
   - Go to Medicines section
   - Add new medicine with reminder time
   - When time arrives (or sooner in test mode), notification should appear

## Production Verification

After deployment, verify using:

```bash
# Check deployment is live
curl -I https://dad-s-care-5d.vercel.app/api/push/vapid-public-key

# Should return 200 with proper headers

# View live logs
vercel logs --follow

# Should show successful requests to /api/push/* endpoints
```

## Common Issues

### Issue: Toggle stays disabled after error
**Solution:** Error state now allows retry. Click toggle again to retry subscription.

### Issue: "Pending" status never updates
**Solution:** Check browser console (F12) for specific error. Error banner below status cards shows the issue.

### Issue: Service Worker not found
**Solution:** Restart dev server or hard refresh page. Check that `/public/sw.js` exists.

### Issue: VAPID key validation errors
**Solution:** Regenerate VAPID keys using `npx web-push generate-vapid-keys` and update environment variables.

## Advanced Debugging

### Check Service Worker State
```javascript
// In browser console
navigator.serviceWorker.getRegistrations().then(regs => {
  regs.forEach(reg => {
    console.log('SW:', reg.scope, reg.active?.state);
  });
});
```

### Check Push Subscription
```javascript
// In browser console
navigator.serviceWorker.ready.then(async reg => {
  const sub = await reg.pushManager.getSubscription();
  console.log('Subscription:', sub);
});
```

### Send Manual Test Notification
```bash
# On server with admin access
curl -X POST https://dad-s-care-5d.vercel.app/api/push/test \
  -H "Content-Type: application/json" \
  -d '{"endpoint":"<subscription-endpoint>"}'
```

## Performance Metrics

Expected times for full subscription:
- Permission prompt: <1s
- VAPID key fetch: 100-300ms
- VAPID key conversion: <1ms
- Service Worker ready: 100-500ms
- PushManager.subscribe(): 500-2000ms
- Backend save: 100-500ms
- Total: 1-4 seconds

If taking longer, check network latency and database performance.

## Support

If issues persist:
1. Check browser console logs (F12)
2. Check Vercel deployment logs (`vercel logs`)
3. Review error message shown in UI
4. Try hard refresh (Ctrl+Shift+R)
5. Clear browser cache and cookies
6. Test in incognito/private mode
7. Try different browser (Chrome, Edge, Firefox)
