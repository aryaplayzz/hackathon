import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // Recommended for creating test users

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Error: SUPABASE_URL and SUPABASE_ANON_KEY must be set in .env file');
  process.exit(1);
}

if (!supabaseServiceKey) {
  console.warn('⚠️  Warning: SUPABASE_SERVICE_ROLE_KEY not set.');
  console.warn('   Using anon key - this may hit email rate limits.');
  console.warn('   Get service role key from: Supabase Dashboard > Settings > API > service_role key');
  console.warn('   Add it to .env as: SUPABASE_SERVICE_ROLE_KEY=your_service_role_key\n');
}

// Use service role key if available (bypasses email confirmations), otherwise use anon key
const supabase = createClient(
  supabaseUrl, 
  supabaseServiceKey || supabaseAnonKey,
  supabaseServiceKey ? {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  } : {}
);

async function createTestUser() {
  const testEmail = 'test@example.com';
  const testPassword = 'testpassword123';
  const testUsername = 'testuser';

  console.log('Creating test user...');
  console.log(`Email: ${testEmail}`);
  console.log(`Password: ${testPassword}`);
  console.log(`Username: ${testUsername}`);
  console.log('');

  try {
    // Check if user already exists in public.users table
    const { data: existingUser } = await supabase
      .from('users')
      .select('*')
      .eq('email', testEmail)
      .maybeSingle();

    if (existingUser) {
      console.log('⚠️  Test user already exists!');
      console.log('\nExisting test account:');
      console.log(`Email: ${testEmail}`);
      console.log(`Username: ${existingUser.username}`);
      console.log(`ID: ${existingUser.id}`);
      console.log('\nYou can use these credentials to login, or delete the user first to recreate.');
      return;
    }

    let authData;
    
    // If service role key is available, use admin API (bypasses email confirmations)
    if (supabaseServiceKey) {
      console.log('Using service role key - creating user without email confirmation...');
      const { data, error: adminError } = await supabase.auth.admin.createUser({
        email: testEmail,
        password: testPassword,
        email_confirm: true, // Auto-confirm email
      });

      if (adminError) {
        console.error('❌ Error creating auth user:', adminError.message);
        return;
      }

      if (!data.user) {
        console.error('❌ No user returned from admin create');
        return;
      }

      authData = { user: data.user };
      console.log('✅ Auth user created (admin):', data.user.id);
    } else {
      // Use regular signup (may hit email rate limits)
      console.log('Using anon key - creating user via signup...');
      const { data, error: authError } = await supabase.auth.signUp({
        email: testEmail,
        password: testPassword,
      });

      if (authError) {
        console.error('❌ Error creating auth user:', authError.message);
        if (authError.message.includes('rate limit')) {
          console.error('\n💡 Solution: Add SUPABASE_SERVICE_ROLE_KEY to .env file');
          console.error('   Get it from: Supabase Dashboard > Settings > API > service_role key');
          console.error('   This bypasses email confirmations and rate limits.');
        }
        return;
      }

      if (!data.user) {
        console.error('❌ No user returned from signup');
        return;
      }

      authData = data;
      console.log('✅ Auth user created:', data.user.id);
    }

    // Create user record in public.users table
    const { error: dbError } = await supabase
      .from('users')
      .insert({
        id: authData.user.id,
        username: testUsername,
        email: testEmail
      });

    if (dbError) {
      console.error('❌ Error creating user record:', dbError.message);
      console.log('Auth user was created but database record failed.');
      return;
    }

    console.log('✅ User record created in public.users table');
    console.log('\n🎉 Test account created successfully!');
    console.log('\nLogin credentials:');
    console.log(`Email: ${testEmail}`);
    console.log(`Password: ${testPassword}`);
    console.log(`Username: ${testUsername}`);
    console.log('\nYou can now test login at http://localhost:3000');

  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
    console.error(error);
  }
}

createTestUser();
