-- Vellum - Realistic Portuguese Demo Seed Data
-- Run locally with: supabase db reset (or psql against a dev/demo database).
-- All NIFs below pass the official Portuguese modulo-11 check digit algorithm.
-- All identities, addresses, IBANs, and invoices are strictly fictional.

begin;

-- ============================================================================
-- 1. DEMO AUTH USERS (idempotent)
-- ============================================================================
-- Password for local demo admin only: ChangeMe!Vellum2026 (enforce TOTP aal2 in app)

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111101',
    'authenticated',
    'authenticated',
    'admin@vellum-demo.pt',
    crypt('ChangeMe!Vellum2026', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Inês Ferreira"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222201',
    'authenticated',
    'authenticated',
    'geral@padariachiado-demo.pt',
    crypt('DemoClientOtpOnly!1', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Miguel Almeida"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222202',
    'authenticated',
    'authenticated',
    'sofia@arquiteturaporto-demo.pt',
    crypt('DemoClientOtpOnly!2', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Sofia Mendes"}'::jsonb,
    now(),
    now()
  )
on conflict (id) do nothing;

-- ============================================================================
-- 2. PROFILES (PT Fiscal Metadata)
-- ============================================================================
-- Note: runs as postgres/migration role, bypassing the client anti-escalation trigger.

insert into public.profiles (
  id, role, full_name, company_name, email, nif, postal_code, fiscal_address, city, phone
)
values
  (
    '11111111-1111-4111-8111-111111111101',
    'admin',
    'Inês Ferreira',
    'Estúdio Vellum Digital, Lda.',
    'admin@vellum-demo.pt',
    '509442013',
    '1200-109',
    'Rua Garrett 42, 3.º Esq.',
    'Lisboa',
    '+351 912 345 678'
  ),
  (
    '22222222-2222-4222-8222-222222222201',
    'client',
    'Miguel Almeida',
    'Padaria Artesanal do Chiado, Lda.',
    'geral@padariachiado-demo.pt',
    '514283904',
    '1200-195',
    'Largo do Carmo 18, R/C',
    'Lisboa',
    '+351 934 567 890'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'client',
    'Sofia Mendes',
    'Arquitetura & Restauro do Porto, Unipessoal Lda.',
    'sofia@arquiteturaporto-demo.pt',
    '516390244',
    '4050-253',
    'Rua das Flores 112, 2.º Dto.',
    'Porto',
    '+351 961 234 567'
  )
on conflict (id) do update set
  role = excluded.role,
  full_name = excluded.full_name,
  company_name = excluded.company_name,
  nif = excluded.nif,
  postal_code = excluded.postal_code,
  fiscal_address = excluded.fiscal_address,
  city = excluded.city,
  phone = excluded.phone;

-- ============================================================================
-- 3. PROJECTS
-- ============================================================================

insert into public.projects (
  id, client_id, name, description, status, progress_percent, start_date, target_end_date, created_by
)
values
  (
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222201',
    'Identidade Visual & Loja Online',
    'Rebranding completo da Padaria Artesanal do Chiado e implementação de loja online com recolha em loja.',
    'review',
    75,
    '2026-10-01',
    '2027-01-15',
    '11111111-1111-4111-8111-111111111101'
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '22222222-2222-4222-8222-222222222202',
    'Website Portfólio & Consultoria SEO',
    'Novo website institucional bilingue (PT/EN) focado em projetos de reabilitação urbana no Porto.',
    'in_progress',
    50,
    '2026-11-05',
    '2027-02-20',
    '11111111-1111-4111-8111-111111111101'
  )
on conflict (id) do nothing;

-- ============================================================================
-- 4. MILESTONES
-- ============================================================================

insert into public.milestones (id, project_id, title, description, status, sort_order, due_date, completed_at)
values
  -- Project 1
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', 'Descoberta & Briefing', 'Reunião de alinhamento estratégico, análise de concorrência em Lisboa e mapa de conteúdos.', 'completed', 1, '2026-10-15', '2026-10-14 16:30:00+00'),
  ('44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333301', 'Design de Identidade', 'Logótipo, paleta cromática, tipografia e packaging para sacos de pão e pastelaria.', 'completed', 2, '2026-11-10', '2026-11-09 18:00:00+00'),
  ('44444444-4444-4444-8444-444444444403', '33333333-3333-4333-8333-333333333301', 'Revisão da Loja Online', 'Validação final do catálogo, checkout com MB Way e fluxo de recolha no Chiado.', 'review', 3, '2026-12-22', null),
  ('44444444-4444-4444-8444-444444444404', '33333333-3333-4333-8333-333333333301', 'Lançamento & Formação', 'Publicação em produção, testes finais e sessão de formação à equipa.', 'planning', 4, '2027-01-15', null),
  -- Project 2
  ('44444444-4444-4444-8444-444444444405', '33333333-3333-4333-8333-333333333302', 'Arquitetura de Informação', 'Definição da estrutura de projetos, filtros por tipologia e versão bilingue.', 'completed', 1, '2026-11-20', '2026-11-19 15:10:00+00'),
  ('44444444-4444-4444-8444-444444444406', '33333333-3333-4333-8333-333333333302', 'Desenvolvimento Frontend', 'Construção das páginas editoriais com otimização de imagens de obra.', 'in_progress', 2, '2027-01-10', null),
  ('44444444-4444-4444-8444-444444444407', '33333333-3333-4333-8333-333333333302', 'Revisão de Conteúdos & SEO', 'Revisão técnica de metadados, dados estruturados e Core Web Vitals.', 'planning', 3, '2027-02-01', null),
  ('44444444-4444-4444-8444-444444444408', '33333333-3333-4333-8333-333333333302', 'Entrega Final', 'Migração DNS, monitorização inicial e handoff documental.', 'planning', 4, '2027-02-20', null)
on conflict (id) do nothing;

-- ============================================================================
-- 5. QUOTES (IVA 23% & Isento Art.º 53.º)
-- ============================================================================

insert into public.quotes (
  id, project_id, quote_number, title, description, version, status, valid_until,
  line_items, subtotal_cents, vat_regime, vat_cents, total_cents, currency, approved_at, approved_by
)
values
  (
    '55555555-5555-4555-8555-555555555501',
    '33333333-3333-4333-8333-333333333301',
    'ORC 2026/014',
    'Rebranding & Loja Online — Fase Principal',
    'Proposta completa de identidade visual, embalagem e desenvolvimento de e-commerce.',
    1,
    'approved',
    '2027-01-31',
    '[
      {"description":"Identidade visual completa e manual de normas","quantity":1,"unit_price_cents":180000},
      {"description":"Design de packaging (sacos e caixas)","quantity":1,"unit_price_cents":65000},
      {"description":"Loja online com integração MB Way","quantity":1,"unit_price_cents":215000}
    ]'::jsonb,
    460000,
    'normal_23',
    105800,
    565800,
    'EUR',
    '2026-10-08 11:22:00+00',
    '22222222-2222-4222-8222-222222222201'
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    '33333333-3333-4333-8333-333333333301',
    'ORC 2026/021',
    'Sessão Fotográfica de Produto (Adenda)',
    'Fotografia editorial de pastelaria e pão de fermentação lenta para o lançamento da loja.',
    2,
    'sent',
    '2027-01-20',
    '[
      {"description":"Sessão fotográfica em estúdio (meio dia)","quantity":1,"unit_price_cents":45000},
      {"description":"Edição e tratamento de 30 fotografias","quantity":1,"unit_price_cents":25000}
    ]'::jsonb,
    70000,
    'normal_23',
    16100,
    86100,
    'EUR',
    null,
    null
  ),
  (
    '55555555-5555-4555-8555-555555555503',
    '33333333-3333-4333-8333-333333333302',
    'ORC 2026/025',
    'Consultoria Editorial & SEO Local (Isento Art.º 53.º)',
    'Serviço prestado por consultor parceiro enquadrado no regime de isenção de IVA.',
    1,
    'sent',
    '2027-02-05',
    '[
      {"description":"Auditoria SEO técnico e palavras-chave PT/EN","quantity":1,"unit_price_cents":90000},
      {"description":"Redação de 6 estudos de caso de arquitetura","quantity":1,"unit_price_cents":60000}
    ]'::jsonb,
    150000,
    'exempt_art53',
    0,
    150000,
    'EUR',
    null,
    null
  )
on conflict (id) do nothing;

-- ============================================================================
-- 6. DELIVERABLES
-- ============================================================================

insert into public.deliverables (
  id, project_id, milestone_id, title, description, version, status,
  file_path, file_name, file_mime_type, file_size_bytes, approved_at, approved_by
)
values
  (
    '66666666-6666-4666-8666-666666666601',
    '33333333-3333-4333-8333-333333333301',
    '44444444-4444-4444-8444-444444444402',
    'Manual de Identidade Visual',
    'Versão final com variantes do logótipo, cores CMYK/RGB e regras de aplicação em loja.',
    2,
    'approved',
    '33333333-3333-4333-8333-333333333301/manual-identidade-v2.pdf',
    'manual-identidade-v2.pdf',
    'application/pdf',
    4218880,
    '2026-11-09 17:45:00+00',
    '22222222-2222-4222-8222-222222222201'
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    '33333333-3333-4333-8333-333333333301',
    '44444444-4444-4444-8444-444444444403',
    'Protótipo Final da Loja Online (Checkout)',
    'Capturas de alta resolução do checkout desktop e mobile com opção de pagamento MB Way.',
    1,
    'pending_review',
    '33333333-3333-4333-8333-333333333301/prototipo-checkout-v1.pdf',
    'prototipo-checkout-v1.pdf',
    'application/pdf',
    2845120,
    null,
    null
  ),
  (
    '66666666-6666-4666-8666-666666666603',
    '33333333-3333-4333-8333-333333333302',
    '44444444-4444-4444-8444-444444444406',
    'Grelha Editorial & Templates de Projeto',
    'Pré-visualização dos layouts de página de obra e galeria fotográfica.',
    1,
    'pending_review',
    '33333333-3333-4333-8333-333333333302/grelha-editorial-v1.png',
    'grelha-editorial-v1.png',
    'image/png',
    1934020,
    null,
    null
  )
on conflict (id) do nothing;

-- ============================================================================
-- 7. COMMENTS
-- ============================================================================

insert into public.comments (id, project_id, deliverable_id, quote_id, author_id, body, created_at)
values
  (
    '77777777-7777-4777-8777-777777777701',
    '33333333-3333-4333-8333-333333333301',
    '66666666-6666-4666-8666-666666666601',
    null,
    '22222222-2222-4222-8222-222222222201',
    'Excelente ajuste no espaçamento tipográfico. Podemos avançar para produção dos sacos kraft.',
    '2026-11-09 17:44:00+00'
  ),
  (
    '77777777-7777-4777-8777-777777777702',
    '33333333-3333-4333-8333-333333333301',
    null,
    '55555555-5555-4555-8555-555555555502',
    '11111111-1111-4111-8111-111111111101',
    'Adenda atualizada com 30 fotografias tratadas para fundo claro e escuro.',
    '2026-12-18 10:15:00+00'
  )
on conflict (id) do nothing;

-- ============================================================================
-- 8. INVOICES (External AT-Certified PDFs — Vault Only)
-- ============================================================================

insert into public.invoices (
  id, project_id, invoice_number, description, issue_date, due_date,
  amount_cents, vat_regime, currency, status, pdf_storage_path, pdf_file_name,
  payment_iban, payment_mbway, payment_entity, payment_reference, paid_at
)
values
  (
    '88888888-8888-4888-8888-888888888801',
    '33333333-3333-4333-8333-333333333301',
    'FT 2026/001',
    'Adjudicação (50%) — Rebranding & Loja Online (emitida via Moloni)',
    '2026-10-09',
    '2026-10-24',
    282900,
    'normal_23',
    'EUR',
    'paid',
    '33333333-3333-4333-8333-333333333301/FT-2026-001.pdf',
    'FT-2026-001.pdf',
    'PT50 0033 0000 4512 3456 7890 1',
    '+351 912 345 678',
    '21840',
    '482 910 335',
    '2026-10-16 09:40:00+00'
  ),
  (
    '88888888-8888-4888-8888-888888888802',
    '33333333-3333-4333-8333-333333333301',
    'FT 2026/002',
    'Segunda prestação (50%) — Rebranding & Loja Online (emitida via Moloni)',
    '2026-12-10',
    '2026-12-30',
    282900,
    'normal_23',
    'EUR',
    'unpaid',
    '33333333-3333-4333-8333-333333333301/FT-2026-002.pdf',
    'FT-2026-002.pdf',
    'PT50 0033 0000 4512 3456 7890 1',
    '+351 912 345 678',
    '21840',
    '739 104 628',
    null
  ),
  (
    '88888888-8888-4888-8888-888888888803',
    '33333333-3333-4333-8333-333333333302',
    'FT 2026/003',
    'Marco 1 — Arquitetura de Informação (emitida via InvoiceXpress)',
    '2026-11-22',
    '2026-12-07',
    92250,
    'normal_23',
    'EUR',
    'overdue',
    '33333333-3333-4333-8333-333333333302/FT-2026-003.pdf',
    'FT-2026-003.pdf',
    'PT50 0033 0000 4512 3456 7890 1',
    '+351 912 345 678',
    '21840',
    '905 221 417',
    null
  )
on conflict (id) do nothing;

-- ============================================================================
-- 9. INITIAL AUDIT LOGS
-- ============================================================================

insert into public.audit_logs (
  id, project_id, actor_id, actor_email, actor_nif, entity_type, entity_id,
  entity_version, action, metadata, created_at
)
values
  (
    '99999999-9999-4999-8999-999999999901',
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222201',
    'geral@padariachiado-demo.pt',
    '514283904',
    'quote',
    '55555555-5555-4555-8555-555555555501',
    1,
    'quote.approved',
    '{"quote_number":"ORC 2026/014","total_cents":565800,"vat_regime":"normal_23","currency":"EUR"}'::jsonb,
    '2026-10-08 11:22:00+00'
  ),
  (
    '99999999-9999-4999-8999-999999999902',
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222201',
    'geral@padariachiado-demo.pt',
    '514283904',
    'deliverable',
    '66666666-6666-4666-8666-666666666601',
    2,
    'deliverable.approved',
    '{"title":"Manual de Identidade Visual","file_name":"manual-identidade-v2.pdf"}'::jsonb,
    '2026-11-09 17:45:00+00'
  )
on conflict (id) do nothing;

commit;
