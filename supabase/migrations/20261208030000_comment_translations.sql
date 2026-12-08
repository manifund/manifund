-- Machine translation of comments (docs/product/comments C44). A comment is translated after it's saved: `lang`
-- is the language it was written in (ISO 639-1, 'en' for English), `translation` the English version in the same
-- editor format, and `translation_model` the model that wrote it. lang null = not checked yet.
-- Additive only: new nullable columns, a new function and trigger, a new index. Nothing existing is changed.
alter table public.comments
  add column lang text,
  add column translation jsonb,
  add column translation_model text;

-- Any change of a comment's words (an edit, a removal, words moved aside for a doxxing hold) drops the old
-- translation, so a stale one can never show; the app translates the new words again.
create function public.comments_clear_translation() returns trigger
language plpgsql as $$
begin
  if new.content is distinct from old.content then
    new.lang := null;
    new.translation := null;
    new.translation_model := null;
  end if;
  return new;
end $$;

create trigger comments_clear_translation
  before update of content on public.comments
  for each row execute function public.comments_clear_translation();

-- The backfill and the sweep look for comments still to check.
create index comments_untranslated_idx on public.comments (created_at)
  where lang is null and content is not null and deleted_at is null;
