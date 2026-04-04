import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const { paymentId, appointmentId } = await req.json();
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  );

  await supabase.from('payments').update({ status: 'verified', verified_by: 'doctor' }).eq('id', paymentId);
  await supabase.from('appointments').update({ payment_status: 'paid' }).eq('id', appointmentId);

  return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
});
