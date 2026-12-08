-- Machine translation of comments (docs/product/comments C44). A comment is translated after it's saved: `lang`
-- is the language it was written in (ISO 639-1, 'en' for English), `translation` the English version in the same
-- editor format, and `translation_model` the model that wrote it. lang null = not checked yet.
alter table public.comments
  add column lang text,
  add column translation jsonb,
  add column translation_model text;

-- Any change of a comment's words (an edit, a removal, words moved aside for a doxxing hold) drops the old
-- translation, so a stale one can never show; the app translates the new words again.
create or replace function public.comments_keep_revision() returns trigger
language plpgsql as $$
begin
  if new.content is distinct from old.content then
    new.lang := null;
    new.translation := null;
    new.translation_model := null;
  end if;
  if new.content is distinct from old.content and new.held_at is not distinct from old.held_at then
    insert into public.comment_revisions (comment_id, content, written_at, written_by, note)
    values (old.id, old.content, coalesce(old.edited_at, old.created_at),
            coalesce(old.edited_by, old.commenter), old.edit_note);
    if new.deleted_at is null then
      new.edited_at := now();
    end if;
  end if;
  return new;
end $$;

-- The backfill and the sweep look for comments still to check.
create index comments_untranslated_idx on public.comments (created_at)
  where lang is null and content is not null and deleted_at is null;
