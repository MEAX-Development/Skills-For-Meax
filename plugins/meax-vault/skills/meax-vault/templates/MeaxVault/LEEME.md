# MEAX Vault (librería)

Cifra los archivos que el sistema guarda en `\\10.228.26.223\Proyectos\<área>\<proyecto>`.
La puso la skill `/meax-vault`; no la edites a mano (si cambia el formato se actualiza desde la skill).

- **Clave:** variable de entorno `MEAX_VAULT_KEY` del servidor (o de tu usuario en desarrollo). De ella se deriva
  la clave de este proyecto con el área y el proyecto del `.meax-vault.json`. Nada de claves en appsettings.
- **Formato:** `.fgs` v2 (AES-256-CBC + HMAC-SHA256, con el id de la clave). Se abre también con la ventana
  "MEAX Vault · Recuperación".
- **Uso:** inyecta `IBovedaArchivos` y usa `GuardarAsync / AbrirLecturaAsync / LeerBytesAsync / Existe / Eliminar /
  Mover / Listar` con las mismas rutas de siempre (relativas a `MeaxVault:Raiz` o completas dentro de ella).
  En disco queda `archivo.pdf.fgs`; la base de datos sigue guardando `archivo.pdf`.
- **Migrar archivos viejos:** en el servidor, en la carpeta publicada:
  `dotnet App.dll --meax-vault-migrar --meax-vault-listar` (ver pendientes) y luego `dotnet App.dll --meax-vault-migrar`.
  Cuando termine, pon `"LeerSinCifrar": false` en appsettings.
  - Un cambio de configuración por línea de comandos va **antes** del indicador, o el indicador se escribe
    `--meax-vault-migrar=true`: si no, el proveedor de configuración lo toma como valor del indicador y se pierde.
  - **Sin consola en el servidor:** `"MigracionRemota": true` en appsettings y `app.MapMeaxVaultMigracion("<política de IT>")`
    en Program.cs. La página `<sitio>/meax-vault/migracion` lista y migra desde el navegador. Al terminar, `false` y
    volver a publicar (la ruta deja de existir).
- **Si no arranca:** el log dice qué falta (carpeta, marcador o clave). Los mensajes muestran ids públicos, nunca claves.
