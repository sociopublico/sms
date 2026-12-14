# Backups de Supabase

Dump diario de la data a Cloudflare R2, cifrado con `age`. El schema no va en el dump: está en `supabase/migrations/`. El restore es un workflow manual.

El archivo es SQL de `pg_dump` (sentencias `COPY`). En R2 queda `daily/sms-YYYY-MM-DD.sql.age` y, al lado, `daily/sms-YYYY-MM-DD.meta.txt` con la fecha UTC y la última migración. El día 1 también se copian a `monthly/`.

## Una sola vez

### Cloudflare R2

1. Cuenta en [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) con un mail de Socio Público. Verificar el mail.
2. Storage & databases → R2 → Overview, y completar el alta de la suscripción. El checkout pide un medio de pago. El cupo de 10 GB-month, 1 millón de operaciones Class A y 10 millones Class B no se factura. Pasado eso, sí. Usar Standard, no Infrequent Access.
3. Bucket `sms-backups`. Lifecycle: el bucket → Settings → Object lifecycle rules → Add rule. Acción **Delete objects**.
   - `expire-daily`, prefijo `daily/`, 30 días.
   - `expire-monthly`, prefijo `monthly/`, 365 días.
   Dejar la regla que aborta multipart uploads a los 7 días. R2 borra el objeto dentro de las 24 horas de cumplir el plazo.
4. R2 → Manage API tokens. Token con Object Read & Write solo sobre `sms-backups`. Anotar Access Key ID, Secret Access Key y Account ID.

### Clave age

En tu máquina, con [age](https://github.com/FiloSottile/age) instalado:

```bash
age-keygen -o sms-backup-age.txt
```

Ese archivo es la clave privada. No va al repo ni al chat. Guardalo en un gestor de contraseñas: si se pierde, los dumps no se pueden leer.

- `AGE_RECIPIENT`: la línea `public key: age1…`, solo el valor `age1…`.
- `AGE_SECRET_KEY`: el archivo entero (`# created`, `# public key` y `AGE-SECRET-KEY-1…`).

### Secrets del repo

GitHub → Settings → Secrets and variables → Actions, en `sociopublico/sms`:

| Secret | Valor |
| --- | --- |
| `SUPABASE_DB_URL` | Connection string de sesión (pooler, puerto 5432) del proyecto `wcblurhmsiicxtcmzwkn`, con la password adentro. Dashboard → Connect. |
| `SUPABASE_DB_URL_RESTORE` | Vacío hasta que exista un proyecto nuevo. |
| `R2_ACCOUNT_ID` | Account ID de Cloudflare. |
| `R2_ACCESS_KEY_ID` | Access Key del token de R2. |
| `R2_SECRET_ACCESS_KEY` | Secret del token de R2. |
| `R2_BUCKET` | `sms-backups` |
| `AGE_RECIPIENT` | Clave pública `age1…`. |
| `AGE_SECRET_KEY` | Archivo completo de `age-keygen`. |

La password de `SUPABASE_DB_URL` es la del rol `postgres`, no la del mail ni la de Google. No se puede volver a ver. Si no está anotada: Project Settings → Database → Reset database password. Ese reset no tira la app (entra con la publishable key) y no corta PostgREST. Sí invalida un `db push` local que tuviera la password vieja. Si la password nueva tiene símbolos, van codificados en la URL (`@` → `%40`, `#` → `%23`).

## Backup

[`.github/workflows/backup-supabase.yml`](../.github/workflows/backup-supabase.yml) corre todos los días a las 09:00 UTC (06:00 en Argentina) y también se puede disparar a mano.

Sube `public`, `private` y, de Auth, `users`, `identities` y `mfa_factors`. Deja afuera sesiones, refresh tokens de Auth y tablas de plataforma.

Para probar: Actions → Backup diario de Supabase → Run workflow. En R2 tienen que aparecer `daily/sms-<hoy>.sql.age` y `daily/sms-<hoy>.meta.txt`.

## Restaurar

[`.github/workflows/restore-supabase.yml`](../.github/workflows/restore-supabase.yml) solo corre a mano. Pide:

- `fecha`: `YYYY-MM-DD` del backup.
- `destino`: `actual` (pisa `wcblurhmsiicxtcmzwkn`) u `otro`.
- `confirmacion`: `RESTAURAR wcblurhmsiicxtcmzwkn` si el destino es `actual`, o `RESTAURAR otro` si es `otro`. Si no coincide, no toca la base.
- `forzar_schema`: dejarlo en false. En true carga aunque la migración del `.meta.txt` no sea la de la base destino.

El job vacía `public`, `private` y los usuarios de Auth, y carga el SQL en la misma transacción. Si el `COPY` falla, el vaciado se deshace. No corre `db push`, no crea el proyecto y no toca Vercel ni Google.

No lo dispares contra prod para probar. El ensayo es un proyecto vacío.

Si el vaciado de `auth.users` responde `permission denied`, ese proyecto no se puede pisar por este camino: usá `destino=otro`.

### Proyecto nuevo

El plan gratuito permite dos proyectos. El viejo se deja quieto hasta probar el nuevo.

1. Crear el proyecto, Postgres 17, misma región.
2. Activar Google con el mismo client id y secret. En Google Cloud, agregar `https://<ref-nuevo>.supabase.co/auth/v1/callback`.
3. `npx supabase link` al proyecto nuevo y `npx supabase db push --linked` hasta la migración que dice el `.meta.txt`. No correr el seed.
4. Pegar la URL de sesión en `SUPABASE_DB_URL_RESTORE`.
5. Disparar Restaurar backup de Supabase con `destino=otro` y la confirmación `RESTAURAR otro`.
6. Probar login con `@sociopublico.com` y una pantalla de horas. Si eso cierra: en Vercel, cambiar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, y redeploy. `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` quedan. Drive se reconecta solo si Google revocó el refresh token.
