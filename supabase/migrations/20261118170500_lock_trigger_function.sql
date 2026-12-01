-- handle_new_user only runs as a trigger; nobody should be able to call it through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
