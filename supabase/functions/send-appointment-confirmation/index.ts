Deno.serve(async (req) => {
  const body = await req.json();
  console.log('send-appointment-confirmation payload', body);
  return new Response(JSON.stringify({ ok: true, message: 'Notification logged for MVP' }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
