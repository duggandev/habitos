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
