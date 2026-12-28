# Aplicación web estática

Este directorio contiene una versión web independiente de la aplicación Android. Está hecha con HTML, CSS y JavaScript nativo, usa Firebase Authentication, Cloud Firestore y Cloud Storage, y se publica como archivos estáticos en GitHub Pages. No requiere servidor, Node.js ni proceso de compilación.

La aplicación administra los 14 conjuntos de datos de Room: empleados, contratos, deudas/pagos, adelantos, asistencia, tareas, nómina, inventario, asignaciones, archivos, comentarios, ajustes, auditoría e historial de eliminaciones. Los registros relacionados se enlazan mediante el ID del documento Firestore. El cálculo de tareas y neto de nómina se actualiza al llenar los formularios; las listas se pueden imprimir y descargar en formato JSON.

## Preparar Firebase

1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/).
2. Registra una aplicación web en la configuración del proyecto y copia su configuración a `firebase-config.js`.
3. En **Authentication → Sign-in method**, habilita **Correo electrónico/contraseña** y **Google**; selecciona también el correo de asistencia para Google.
4. Crea una base de **Cloud Firestore** y publica las reglas de `firestore.rules`.
5. Habilita **Cloud Storage** y publica las reglas de `storage.rules`.
6. Agrega el dominio `<usuario>.github.io` en Firebase Authentication → Settings → Authorized domains.
7. Autoriza a cada administrador creando un documento `admins/{UID}` en Firestore con el campo booleano `active: true`. Para Google, inicia sesión una vez; Firebase registrará la cuenta, pero la aplicación no le dará acceso hasta que agregues su UID. Encuentra el UID en Authentication → Users. Para correo/contraseña, crea primero la cuenta en Authentication → Users y luego agrega su UID. Solo las cuentas autorizadas pueden leer o cambiar los datos.
8. En `firebase/storage-cors.json`, reemplaza `TU_USUARIO` por tu nombre de usuario de GitHub y configura CORS en el bucket de Storage. Con Google Cloud CLI ejecuta `gcloud storage buckets update gs://<nombre-del-bucket> --cors-file=firebase/storage-cors.json`. La lectura de archivos usa Firebase Storage autenticado, no enlaces públicos de descarga.

Los archivos de reglas permiten leer y modificar datos solo a los usuarios autenticados que tengan `admins/{UID}` con `active: true`. Las reglas de Storage consultan ese documento de Firestore; al publicarlas, acepta la solicitud de Firebase para habilitar el acceso entre ambos productos. El inicio con Google no concede permisos automáticamente; agrega únicamente a personas autorizadas. Los datos personales y documentos no se deben guardar en una base con reglas públicas.

`apiKey` en la configuración web identifica el proyecto Firebase; no es una contraseña de administrador. La seguridad depende de Authentication y las reglas de Firestore/Storage, no de ocultar esa configuración.

## Probar localmente

Abre `index.html` con una extensión de servidor estático de VS Code (por ejemplo, Live Server) o cualquier servidor HTTP estático. Los módulos JavaScript y Firebase no funcionan de forma fiable al abrir `file://`.

## Publicar en GitHub Pages

El workflow [deploy-web.yml](../.github/workflows/deploy-web.yml) publica `web/` con GitHub Pages cuando hay un push a `main`, `master` o `web-deploy`, o al ejecutarlo manualmente.

El workflow intenta habilitar Pages automáticamente. Si GitHub no permite hacerlo, abre **Settings → Pages** y elige **GitHub Actions** como origen; después vuelve a ejecutar el workflow desde **Actions**.

Después del despliegue, abre la URL que GitHub Pages muestra y prueba el inicio de sesión.

La configuración de Firebase del navegador es pública por diseño; nunca incluyas claves de cuentas de servicio o secretos privados en el sitio.

## Datos de Android y alcance

La app Android se conserva sin cambios. Esta versión web inicia con colecciones nuevas de Firestore; no copia automáticamente datos locales de Room. La migración de esos datos y archivos se debe preparar aparte desde un respaldo exportado, con una conversión explícita de IDs numéricos de Room a IDs de documentos Firestore.

Los archivos que se adjuntan desde la web se guardan en Cloud Storage (máximo 10 MB por archivo) y se descargan con la sesión Firebase activa. Para evitar borrar datos relacionados por accidente, la web bloquea la eliminación de empleados, contratos o herramientas que tengan registros vinculados; primero desactiva el elemento o elimina sus relaciones.

El respaldo JSON descargable incluye todas las colecciones web. Guárdalo en un lugar privado: puede contener información personal y documentos enlazados. La autenticación web reemplaza el PIN local y la autenticación biométrica de Android. Funciones nativas dependientes de Android, como notificaciones programadas cuando la app está cerrada y plantillas legales específicas de PDF, requieren una implementación web adicional; el botón **Imprimir** usa el diálogo de impresión del navegador.
