// Shared Firebase/Supabase-like client wrapper for clinic app.
// Replace placeholders with your project credentials before production use.
const FIREBASE_URL = 'YOUR_FIREBASE_URL';
const FIREBASE_ANON_KEY = 'YOUR_FIREBASE_ANON_KEY';

if (!window.supabase) {
  console.warn('Supabase client library missing. Load https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2 before this file.');
}

window.clinicDb = window.supabase
  ? window.supabase.createClient(FIREBASE_URL, FIREBASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    })
  : null;

window.fmt = function fmt(n) {
  return parseFloat(n || 0).toFixed(2);
};

window.generateId = function generateId(prefix) {
  var d = new Date();
  var date =
    d.getFullYear().toString() +
    String(d.getMonth() + 1).padStart(2, '0') +
    String(d.getDate()).padStart(2, '0');
  var rand = Math.floor(1000 + Math.random() * 9000);
  return prefix + '-' + date + '-' + rand;
};
