-- Migração 39: cancelamento de NFS-e pelo sistema
alter table public.nfse_emissoes add column if not exists cancel_status text;      -- solicitado, enviado, cancelada, erro
alter table public.nfse_emissoes add column if not exists cancel_codigo int;       -- 1 erro na emissão, 2 serviço não prestado, 9 outros
alter table public.nfse_emissoes add column if not exists cancel_motivo text;
alter table public.nfse_emissoes add column if not exists cancel_erro text;
alter table public.nfse_emissoes add column if not exists cancel_pedido_em timestamptz;
alter table public.nfse_emissoes add column if not exists cancelada_em timestamptz;
