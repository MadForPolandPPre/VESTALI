-- Guest mode: published Notizie content (tips and articles from public health sources) is
-- readable without an account. Read only: saving and read marks stay for logged-in users.

grant select on public.news_curated to anon;

create policy "Guests can read published curated news"
  on public.news_curated for select
  to anon
  using (is_published);
