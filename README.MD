# Hábitos - Aplicación de Seguimiento de Hábitos

Una aplicación web moderna para el seguimiento y gestión de hábitos personales, construida con React, TypeScript, y Vite.

## 🚀 Características

- Seguimiento de hábitos diarios
- Dashboard interactivo
- Sistema de logros y rachas
- Reportes detallados
- Gestión de suscripciones y pagos
- Interfaz responsive y moderna
- PWA (Progressive Web App)

## 🛠️ Tecnologías

- React + TypeScript
- Vite
- Tailwind CSS
- Supabase (Autenticación, Postgres y Storage)
- PWA

## 🏗️ Instalación

1. Clona el repositorio
```bash
git clone https://github.com/zamo23/habitos.git
```

2. Instala las dependencias
```bash
pnpm install
```

3. Configura las variables de entorno
Crea un archivo `.env` con las siguientes variables:
```env
VITE_SUPABASE_URL=tu_url_de_supabase
VITE_SUPABASE_PUBLISHABLE_KEY=tu_clave_publicable
```

La IA se ejecuta en la Edge Function `ai-assistant`; el token de Cloudflare nunca debe
llevar el prefijo `VITE_` ni enviarse al navegador. Configura sus secretos en Supabase:

```bash
supabase secrets set TOKEN_IA_CLOUDFLARE=... CLOUDFLARE_ACCOUNT_ID=...
supabase functions deploy ai-assistant
```

### Notificaciones push de hábitos

La función `habit-notifications` registra las suscripciones Web Push y el cron de
Supabase la consulta cada cinco minutos. Los avisos se calculan con la zona horaria
y la hora de cierre de cada perfil: 12, 6 y 1 hora antes del cierre, solo si aún
quedan hábitos sin registrar para ese día lógico.

Para activar la entrega, genera localmente un par VAPID y un secreto aleatorio:

```bash
node -e "const c=require('node:crypto').createECDH('prime256v1');c.generateKeys();console.log(JSON.stringify({publicKey:c.getPublicKey('base64url'),privateKey:c.getPrivateKey('base64url')}))"
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Configura `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` y
`HABIT_NOTIFICATION_CRON_SECRET` como secretos de Edge Functions. Usa
`mailto:info@habitos.zm-app.com` para `VAPID_SUBJECT`. Guarda además el mismo
`HABIT_NOTIFICATION_CRON_SECRET` en Supabase Vault con ese nombre; el cron usa
ese valor para autenticar su llamada. No pongas las claves privadas ni el secreto
del cron en variables `VITE_` ni en el repositorio. Los usuarios activan las
notificaciones desde Configuración y deben aceptar el permiso del navegador.

4. Inicia el servidor de desarrollo
```bash
pnpm dev
```

## 🚀 Despliegue

Para construir la aplicación para producción:

```bash
pnpm build
```

## 📝 Licencia

Este proyecto está bajo la Licencia MIT - mira el archivo [LICENSE](LICENSE) para más detalles.

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Por favor, abre un issue primero para discutir los cambios que te gustaría hacer.

---

Hecho con ❤️ por Luis Zamora para ayudar a las personas a mantener buenos hábitos.
