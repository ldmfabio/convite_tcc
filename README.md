# Gerador de convites de TCC

Aplicação Vue 3 para o Bacharelado em Sistemas de Informação do IFC Campus Araquari. A prévia e o PNG de 1080 × 1350 px são gerados no navegador, com fonte e imagem incluídas no build. Os dados do formulário ficam na memória da página.

## Desenvolvimento

Use Node.js 20.19+ ou 22.12+.

```sh
npm ci
npm run dev
npm run build
npm run preview
```

`npm run build` gera `dist/`. `npm run preview` serve esse resultado para conferência local.

## Nginx

Para servir o site na raiz do domínio, copie o conteúdo de `dist/` para `/var/www/convite-tcc` e use um bloco de servidor como este. Mantenha a inclusão de `mime.types` no bloco `http` do Nginx para servir JavaScript e CSS com os tipos corretos.

```nginx
server {
    listen 80;
    server_name convites.exemplo.br;
    root /var/www/convite-tcc;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

Para publicar em `/convite-tcc/`, gere o build com `npm run build -- --base=/convite-tcc/` ou defina `base: '/convite-tcc/'` em `vite.config.js`. Com `root /var/www/html;` no servidor, copie o conteúdo de `dist/` para `/var/www/html/convite-tcc/` e adicione estas localizações.

```nginx
location = /convite-tcc {
    return 301 /convite-tcc/;
}
location /convite-tcc/ {
    index index.html;
    try_files $uri $uri/ =404;
}
```

Confira a configuração com `nginx -t` e recarregue com `nginx -s reload`. [Documentação do Vite sobre o caminho base](https://vite.dev/guide/build.html#public-base-path) · [Nginx — conteúdo estático](https://docs.nginx.com/nginx/admin-guide/web-server/serving-static-content/)
