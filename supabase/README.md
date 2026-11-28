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
