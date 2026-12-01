# NeuroPlay para Android e iOS

La aplicación web se empaqueta con Capacitor sin alterar la versión publicada
en GitHub Pages. `npm run cap:sync` prepara los archivos generados en `www/` y
los copia a los proyectos nativos `android/` e `ios/`.

## Identidad móvil

- Nombre: `NeuroPlay`
- Identificador: `io.github.alexisandresherreraelrey.neuroplay`
- Versión inicial: `1.0` (código de compilación `1`)

El identificador debe confirmarse antes de crear la ficha en Google Play o App
Store Connect: una vez publicado, no puede cambiarse para actualizaciones.

## Desarrollo

```bash
npm ci
npm run cap:sync
npm run cap:android
npm run cap:ios
```

Para compilar Android se necesita un JDK y el SDK de Android configurados.
Para compilar y firmar iOS se necesita Xcode en macOS. La firma de distribución
se configura únicamente en los portales de Apple y Google; no se guarda ningún
certificado ni clave de firma en este repositorio.

## Acceso por correo

La app nativa carga el cliente de Supabase dentro del paquete y recibe el
retorno de acceso con:

```
io.github.alexisandresherreraelrey.neuroplay://auth/callback
```

Este enlace está autorizado en la configuración de Authentication de Supabase.
Android e iOS lo declaran en sus respectivos proyectos nativos y
`src/native-auth.ts` entrega la sesión a `cloud-sync.js`.

## Antes de enviar a revisión

1. Confirmar la titularidad del identificador de paquete y crear las fichas de
   Google Play y App Store Connect.
2. Completar en `privacy.html` la entidad responsable y el contacto legal.
3. Probar en dispositivos físicos: registro, enlace de acceso, cierre de
   sesión, eliminación de cuenta y restauración de sesión.
4. Configurar Firebase Cloud Messaging y APNs antes de prometer notificaciones
   push nativas.
5. Generar builds firmados desde un equipo con Android SDK/JDK y Xcode, y
   ejecutar la prueba interna de cada tienda.
