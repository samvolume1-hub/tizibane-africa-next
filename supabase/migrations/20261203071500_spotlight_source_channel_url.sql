-- Optional verified channel URL for source-platform Subscribe/Follow actions.
alter table public.spotlight_company_reviews
  add column if not exists source_channel_url text;
