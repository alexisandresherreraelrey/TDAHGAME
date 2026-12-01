# Cuentas y sincronización de NeuroPlay

La aplicación sigue funcionando en modo local hasta configurar un proyecto Supabase. Esta integración agrega registro/inicio de sesión y respaldo del progreso por cuenta.

## Activación
1. Crea un proyecto en https://supabase.com/.
2. Ejecuta `supabase/schema.sql` en **SQL Editor**.
3. En **Project Settings → API**, copia Project URL y anon/publishable key.
4. Abre `supabase-config.js` en la raíz del repositorio y reemplaza los dos valores de ejemplo.
5. En **Authentication → URL Configuration**, agrega el dominio GitHub Pages a Site URL y Redirect URLs.
6. Habilita confirmación de correo y configura SMTP para producción.
7. Publica y prueba registro, confirmación, inicio de sesión y sincronización en un segundo navegador/dispositivo.

## Seguridad
- Solo se utiliza la anon/publishable key en el navegador.
- Nunca publiques `service_role` ni secretos de servidor.
- Las tablas activan Row Level Security y restringen cada fila al usuario autenticado propietario.
- La sincronización necesita internet; la copia local continúa disponible offline.

## Datos
El progreso se guarda como snapshot JSONB por usuario en `public.np_progress`. Al iniciar sesión con progreso local, este se sube. Si el dispositivo no tiene historial, se restaura el respaldo de la cuenta. El botón de descarga permite recuperar manualmente el último respaldo.

## Cuenta, privacidad y borrado

- La aplicación incluye la opción **Eliminar cuenta y datos** dentro de la pantalla de cuenta y una página pública en `delete-account.html` para solicitudes desde la web.
- El borrado se ejecuta exclusivamente mediante la Edge Function `np-account-delete`; nunca se expone una clave de servicio en el navegador.
- Despliega la función desde `supabase/functions/np-account-delete` antes de publicar las páginas que la invocan.
- Mantén `privacy.html` accesible desde la app y publícala como la URL de política de privacidad en las tiendas. Revisa y completa sus datos de contacto y la información legal aplicable antes del lanzamiento.
- Aplica las migraciones versionadas de `supabase/migrations/` en orden. La migración de endurecimiento activa RLS para la lista de administradores y retira funciones internas de la superficie RPC pública.
