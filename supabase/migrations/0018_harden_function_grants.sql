-- 0018: remove EXECUTE herdado de PUBLIC em funções SECURITY DEFINER.
-- Revogar apenas de "anon" não basta: anon também herda o grant concedido a PUBLIC.

-- Funções internas (triggers e cálculos): nenhum cliente deve chamá-las via RPC.
revoke all on function public.sync_appointment_commission(uuid) from public, anon, authenticated;
revoke all on function public.resolve_commission_percentage(uuid, uuid) from public, anon, authenticated;
revoke all on function public.trigger_commission_from_appointment() from public, anon, authenticated;
revoke all on function public.trigger_commission_from_payment() from public, anon, authenticated;
revoke all on function public.record_appointment_history() from public, anon, authenticated;

-- Funções administrativas chamadas pelo app: somente authenticated (a checagem de admin continua dentro da função).
revoke all on function public.save_commission_rule(uuid, uuid, numeric) from public, anon;
revoke all on function public.set_barber_commission(uuid, numeric) from public, anon;
revoke all on function public.set_default_commission(numeric) from public, anon;
revoke all on function public.register_commission_payout(uuid, uuid[], public.payment_method, text) from public, anon;

grant execute on function public.save_commission_rule(uuid, uuid, numeric) to authenticated;
grant execute on function public.set_barber_commission(uuid, numeric) to authenticated;
grant execute on function public.set_default_commission(numeric) to authenticated;
grant execute on function public.register_commission_payout(uuid, uuid[], public.payment_method, text) to authenticated;
