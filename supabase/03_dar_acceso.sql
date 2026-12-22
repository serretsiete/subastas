-- Da acceso a tu usuario. Antes hay que crearlo en Authentication > Users > Add user.
-- Cambia el correo de ejemplo por el tuyo y pulsa Run. Debe devolver una fila.
insert into public.usuarios_permitidos (user_id)
select id from auth.users where email = 'tu-correo@ejemplo.com'
returning user_id;
