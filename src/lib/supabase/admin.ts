import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Cliente com privilégios de serviço. Usar somente em código de servidor (server actions e route handlers),
// nunca importar em componentes client. Restrito às operações da Auth Admin API (convite, leitura e exclusão de usuários).
let adminClient: SupabaseClient | null = null;

export function createAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada no ambiente do servidor.");
  }
  adminClient ??= createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return adminClient;
}
