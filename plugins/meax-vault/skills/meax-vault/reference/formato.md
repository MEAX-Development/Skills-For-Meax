# MEAX Vault · referencia técnica

## Jerarquía de claves

```
Frase secreta (solo la conoce el responsable; vive en la ventana "MEAX Vault · Recuperación")
  └─ PBKDF2-HMAC-SHA256 (600 000 iteraciones, salt de clave.config.json) → clave maestra
       └─ HKDF-SHA256(maestra, salt "meax-vault-v1", info "meax-vault produccion v1") → clave de producción
            = variable de entorno de máquina MEAX_VAULT_KEY en meaxs066 y meaxs013 (64 hex)
            └─ HKDF-SHA256(producción, salt "meax-vault-v1",
                           info "meax-vault proyecto v1:" + "<area>/<proyecto>" en minúsculas) → clave del proyecto
```

- En desarrollo, `MEAX_VAULT_KEY` (de usuario) es aleatoria; la clave del proyecto se deriva igual.
- Id público de una clave: primeros 8 bytes de `HMAC-SHA256(clave, "verificador-clave-v1")` en hex.
  - Producción: `e502804c1d1064d2`.
- La skill y los sistemas solo conocen el **nombre** de la variable y los **ids**. Nunca el valor.

## Marcador `.meax-vault.json`

Va en la carpeta de cada proyecto (`\\10.228.26.223\Proyectos\<NN_area>\<NN_Proyecto>`). Está en UTF-8 sin BOM.

```json
{
  "esquema": 1,
  "area": "01_rh",
  "proyecto": "00_Example",
  "variable": "MEAX_VAULT_KEY",
  "formato": 2,
  "extension": ".fgs",
  "idClaveProduccion": "e502804c1d1064d2",
  "clavesAnteriores": [],
  "creado": "2026-12-08T10:00:00",
  "creadoPor": "skill /meax-vault (usuario)"
}
```

- `idClave` (id de la clave del proyecto) es opcional. Lo agrega la ventana de recuperación con "Completar marcador".
- El sistema se niega a arrancar si:
  - la carpeta no se llama como dice el marcador;
  - el id de `MEAX_VAULT_KEY` no es `idClaveProduccion`;
  - `idClave` existe y no coincide.

## Formato `.fgs`

| v2 (se escribe) | v1 (solo lectura) |
|---|---|
| `CIFR` (4) | `CIFR` (4) |
| `0x02` (1) | `0x01` (1) |
| id de la clave (8) | salt (32) |
| salt del archivo (32) | IV (16) |
| IV (16) | datos AES-256-CBC/PKCS7 |
| datos AES-256-CBC/PKCS7 | HMAC-SHA256 (32) |
| HMAC-SHA256 sobre encabezado + datos (32) | |

- Claves de cada archivo:
  - `PRK = HMAC(salt, clave)`
  - `enc = HMAC(PRK, "cifrado-archivo-v1 enc" || 0x01)`
  - `mac = HMAC(PRK, "cifrado-archivo-v1 mac" || 0x01)`
- Al leer:
  1. Se compara el id del archivo con el de la clave.
  2. Se verifica la etiqueta HMAC completa.
  3. Solo después se descifra.
- El cifrado pesa entre 94 y 109 bytes más que el original en v2 (61 de encabezado, 32 de etiqueta y 1 a 16 de relleno PKCS7).

## Compatibilidad

Estas herramientas usan el mismo formato y la misma derivación: lo que cifra una lo abre cualquiera de las otras.
- la librería C# (`templates/MeaxVault`);
- los scripts de la skill (`scripts/MeaxVaultComun.ps1`);
- `CifradoArchivos.ps1`;
- la ventana "MEAX Vault · Recuperación".

La ventana, con la frase, deriva la clave de producción y la de cada proyecto, y puede restaurar cualquier archivo de la NAS.
