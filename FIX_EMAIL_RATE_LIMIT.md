# Fix Email Rate Limit Error

If you're getting "email rate limit exceeded" errors when creating accounts, here are the solutions:

## Solution 1: Disable Email Confirmations (Recommended for Development)

This is the easiest fix for development/testing:

1. **Go to Supabase Dashboard**
   - Open your project at https://supabase.com

2. **Navigate to Authentication Settings**
   - Click **Authentication** in the left sidebar
   - Click **Settings** (gear icon)

3. **Disable Email Confirmations**
   - Find **"Enable email confirmations"** toggle
   - Turn it **OFF**
   - This allows users to sign up without email verification

4. **Save Changes**
   - Changes are saved automatically

**Note:** This is fine for development/testing. For production, you should keep email confirmations enabled.

---

## Solution 2: Wait for Rate Limit to Reset

Supabase email rate limits reset after some time (usually 1 hour). You can:
- Wait 1 hour and try again
- Use a different email address

---

## Solution 3: Use Service Role Key (Advanced)

If you need email confirmations but want to bypass rate limits for testing:

1. **Get Service Role Key**
   - Go to Supabase Dashboard > Settings > API
   - Copy the **service_role** key (keep it secret!)

2. **Add to `.env`**
   ```
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   ```

3. **The signup endpoint will automatically use it** if available

**Warning:** Service role key has admin privileges. Never expose it in client-side code!

---

## Quick Fix (Recommended)

For development, just **disable email confirmations** (Solution 1). It takes 30 seconds and solves the problem immediately.
