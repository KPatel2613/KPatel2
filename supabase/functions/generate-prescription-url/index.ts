import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const { path } = await req.json();
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  );
  const { data, error } = await supabase.storage.from('prescriptions').createSignedUrl(path, 60 * 60 * 24 * 7);
  if (error) return new Response(JSON.stringify({ ok: false, error: error.message }), { status: 400 });
  return new Response(JSON.stringify({ ok: true, url: data.signedUrl }), { headers: { 'Content-Type': 'application/json' } });
});
