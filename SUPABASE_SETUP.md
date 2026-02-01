# Supabase Database Setup Guide

This guide will help you set up the Supabase database for storing user information (usernames, emails, and passwords).

## Prerequisites

- A Supabase account (free at https://supabase.com)
- A Supabase project created

## Step 1: Create Your Supabase Project

1. Go to https://supabase.com and sign up/login
2. Click "New Project"
3. Fill in your project details:
   - **Name**: Your project name
   - **Database Password**: Choose a strong password (save this!)
   - **Region**: Choose the closest region
4. Click "Create new project" and wait for it to initialize (2-3 minutes)

## Step 2: Get Your API Credentials

1. In your Supabase project dashboard, go to **Settings** (gear icon) → **API**
2. Copy the following values:
   - **Project URL** → This is your `SUPABASE_URL`
   - **anon public** key → This is your `SUPABASE_ANON_KEY`
3. Add these to your `.env` file:
   ```
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_ANON_KEY=your-anon-key-here
   ```

## Step 3: Create the Users Table

### Option A: Using Supabase SQL Editor (Recommended)

1. In your Supabase dashboard, go to **SQL Editor** (left sidebar)
2. Click **New Query**
3. Copy and paste the entire contents of `supabase/migrations/001_create_users_table.sql`
4. Click **Run** (or press Ctrl+Enter)
5. You should see "Success" message

### Option B: Using Supabase Dashboard Table Editor

1. Go to **Table Editor** (left sidebar)
2. Click **New Table**
3. Name it `users`
4. Add the following columns:
   - `id` (UUID, Primary Key)
   - `username` (VARCHAR, 50, Unique, Not Null)
   - `email` (VARCHAR, 255, Unique, Not Null)
   - `created_at` (TIMESTAMPTZ, Default: now())
   - `updated_at` (TIMESTAMPTZ, Default: now())
5. Click **Save**

Then you'll need to:
- Set up Row Level Security (RLS) policies
- Create the foreign key relationship to `auth.users`
- Add indexes
- Create the trigger for `updated_at`

**Note**: Option A is easier and includes all necessary security policies.

## Step 4: Enable Row Level Security (RLS)

If you used Option B above, you need to manually set up RLS:

1. Go to **Authentication** → **Policies**
2. Or use the SQL Editor to run:
   ```sql
   ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
   ```

The migration file already includes all necessary RLS policies, so if you used Option A, this is already done.

## Step 5: Verify the Setup

1. Go to **Table Editor** → `users` table
2. You should see the table with columns: `id`, `username`, `email`, `created_at`, `updated_at`
3. Try inserting a test row (it should work if RLS is set up correctly)

## Step 6: Test Authentication

1. Start your server: `npm start`
2. Open http://localhost:3000
3. Click "Sign Up"
4. Fill in:
   - Username (3-50 characters, letters/numbers/underscores only)
   - Email
   - Password
5. Click "Sign Up"
6. You should be logged in and see your username in the top right

## Database Schema

The `users` table structure:

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | Primary Key, Foreign Key → `auth.users(id)` | Links to Supabase Auth user |
| `username` | VARCHAR(50) | Unique, Not Null | User's chosen username |
| `email` | VARCHAR(255) | Unique, Not Null | User's email address |
| `created_at` | TIMESTAMPTZ | Default: now() | Account creation timestamp |
| `updated_at` | TIMESTAMPTZ | Default: now() | Last update timestamp |

## Security Features

- **Row Level Security (RLS)**: Users can only access their own data
- **Foreign Key Constraint**: Ensures data integrity with Supabase Auth
- **Automatic Timestamps**: `created_at` and `updated_at` are managed automatically
- **Indexes**: Fast lookups on `username` and `email`

## Troubleshooting

### "relation 'users' does not exist"
- Make sure you ran the SQL migration file
- Check that you're in the correct database/project

### "permission denied for table users"
- RLS might not be enabled
- Check that the RLS policies were created correctly
- Verify your Supabase API key has the correct permissions

### "duplicate key value violates unique constraint"
- Username or email already exists
- This is expected behavior - usernames and emails must be unique

### "foreign key constraint fails"
- The user ID doesn't exist in `auth.users`
- This shouldn't happen if you're using the signup endpoint correctly

## Next Steps

After setting up the database:
1. Users can sign up with username, email, and password
2. Usernames are stored in the `users` table
3. Passwords are securely hashed by Supabase Auth
4. Each user gets their own isolated crypto wallet

## Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [Row Level Security Guide](https://supabase.com/docs/guides/auth/row-level-security)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
