# Jr's Barber — Sprint 01

Starter técnico para um sistema de gestão de uma única barbearia, com múltiplos barbeiros.

## Stack
- Next.js (App Router) + TypeScript
- Tailwind CSS
- Supabase Auth + PostgreSQL
- RLS no banco de dados

## Pré-requisitos
- Node.js 20.9+
- npm
- Projeto Supabase

## Instalação
```bash
npm install
cp .env.example .env.local
```

Preencha `.env.local` com:
```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# Somente servidor. Nunca use prefixo NEXT_PUBLIC_.
SUPABASE_SERVICE_ROLE_KEY=SUA_SERVICE_ROLE_KEY
```

Execute as migrations, em ordem, no SQL Editor do Supabase:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_access_control.sql` (controle de acesso e políticas RLS por perfil)
3. `supabase/migrations/0003_user_management.sql` (módulo de usuários: triggers de proteção e RPC `admin_save_user`)
4. `supabase/migrations/0004_client_portal.sql` (portal do cliente: papel `client`, cadastro público, RPCs de agendamento e cancelamento)

Configure em Authentication > URL Configuration:
- **Site URL**: o valor de `NEXT_PUBLIC_SITE_URL`.
- **Redirect URLs**: `${NEXT_PUBLIC_SITE_URL}/auth/callback` (usado pela confirmação de cadastro, recuperação de senha e convites).

Confirmação de cadastro (Authentication > Providers > Email): mantenha "Confirm email" ativado. O link de confirmação leva ao `/auth/callback`, que redireciona para `/agendar`.

Template de convite (Authentication > Email Templates > Invite user), para que o link leve o usuário a definir a senha:
```html
<a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite&next=/redefinir-senha">Definir senha</a>
```

Cadastro público de clientes: mantenha "Allow new users to sign up" ativado (Authentication > Providers > Email). Os usuários da equipe continuam sendo criados somente pelo administrador, por convite.

Depois:
```bash
npm run dev
```
Acesse http://localhost:3000.

## Perfis e acesso
- **Administrador**: acesso completo, incluindo usuários, financeiro, comissões e configurações.
- **Barbeiro**: própria agenda, atualização de status dos próprios atendimentos e próprias comissões.
- **Cliente**: cadastro público, agendamento com barbeiro e serviço escolhidos, consulta e cancelamento (até 24 horas antes) dos próprios agendamentos. Não acessa o painel administrativo. A equipe também pode cadastrar um cliente pelo módulo de usuários (perfil "Cliente", com telefone e convite por e-mail para definir a senha).

A matriz de telas está em `src/lib/auth/permissions.ts`. A segurança real é aplicada pelas políticas RLS e pelas RPCs das migrations 0002 a 0004, e não apenas pela interface.

## Primeiro usuário administrador
1. Cadastre o primeiro usuário pelo Supabase Auth (ou pelo próprio cadastro de cliente).
2. Um cliente se cadastra com `account_type = 'client'` e fica ativo. Usuários criados sem esse metadado ficam inativos.
3. Um administrador do banco deve promover e ativar o primeiro usuário pelo SQL Editor (o SQL Editor roda como superusuário, então os triggers de proteção de perfil não se aplicam):

```sql
update public.profiles
set role = 'admin', active = true
where email = 'seu-email@exemplo.com';
```

Faça isso somente para o usuário correto, em ambiente controlado.

## Como testar o portal do cliente
1. Acesse `/cadastro`, preencha os dados e confirme o e-mail pelo link recebido.
2. Entre em `/login`. Você será levado para `/agendar`.
3. Escolha barbeiro, serviço e data, depois um horário livre, e confirme.
4. Em `/meus-agendamentos`, veja o agendamento e cancele-o (disponível até 24 horas antes).
5. Tente acessar `/dashboard` com a conta de cliente: o acesso deve ser redirecionado para `/agendar`.

## Estrutura
- `src/app`: rotas e páginas
- `src/components`: componentes compartilhados
- `src/lib/supabase`: clientes Supabase
- `src/types`: tipos da aplicação
- `supabase/migrations`: versionamento do banco
- `supabase/seed.sql`: dados de demonstração opcionais

## Decisões e limites deste Sprint
- A barbearia é única; `business_settings` guarda as configurações do estabelecimento.
- O modelo suporta múltiplos barbeiros.
- A comissão é percentual por serviço, com regra específica opcional por barbeiro.
- O pagamento é feito na barbearia. A estrutura suporta pagamentos online, mas não confirma pagamentos online sem webhook verificado do gateway.
- O agendamento é confirmado automaticamente e não há remarcação pelo cliente.
- O acesso público não recebe permissões diretas de leitura/escrita às tabelas sensíveis. Clientes agendam e cancelam somente pelas RPCs validadas no banco.
- Antes de produção, configure backups, domínio, monitoramento, política de privacidade e retenção de dados.


## Observação sobre segurança
Nunca coloque `SUPABASE_SERVICE_ROLE_KEY` em variáveis `NEXT_PUBLIC_*` ou no navegador. Operações privilegiadas devem ocorrer exclusivamente no servidor.
