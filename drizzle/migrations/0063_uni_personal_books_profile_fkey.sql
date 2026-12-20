alter table public.uni_personal_books add constraint uni_personal_books_profile_fkey foreign key(author) references public.profiles(user_id) on delete cascade;
create index uni_personal_books_author_idx on public.uni_personal_books(author);
alter table public.uni_personal_books drop constraint uni_personal_books_author_fkey;