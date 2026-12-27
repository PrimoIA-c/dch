# Degen Clubhouse: the built site, served by nginx. Coolify builds this file (build pack "Dockerfile", port 80).
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY headers.conf headers-embed.conf headers-buy.conf /etc/nginx/snippets/
COPY public/ /usr/share/nginx/html/
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1/robots.txt || exit 1
