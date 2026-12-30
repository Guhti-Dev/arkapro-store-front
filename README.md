# arkapro-store-front

Loja pública das empresas que usam o módulo **Vendas** do ArkaPro. Um único site atende todas as
lojas: ele descobre qual loja abrir pelo endereço acessado (`{loja}.arkapro.com.br`).

- React 18 renderizado no servidor (Express + Vite): abre rápido e aparece no Google.
- Os dados vêm da **ArkaPro.Sales.Api** (`/api/store/**`), sempre pelo servidor, com a chave `SALES_API_KEY`.
- O navegador fala só com este servidor: `/api/*` e `/media/*` são repassados para a API de vendas.
- A sessão do comprador fica num cookie HttpOnly (`arka_buyer`); o link de pré-visualização, no cookie `arka_preview`.

## Rodar local

```bash
npm install
npm run dev          # http://ponto-papelaria.localhost:5300 (Chrome e Firefox abrem *.localhost)
```

Precisa da ArkaPro.Sales.Api em `http://localhost:5240` (padrão).

## Variáveis

| Variável | Exemplo | Para quê |
|---|---|---|
| `PORT` | `8080` | Porta do servidor |
| `SALES_API_URL` | `http://arkapro-sales-api:8080` | API de vendas (rede interna) |
| `SALES_API_KEY` | (32+ caracteres) | Igual a `Clients__0__ApiKey` da API de vendas |
| `COOKIE_SECURE` | `true` | Cookies só em HTTPS (padrão em produção) |

## Produção

```bash
docker build -t arkapro-store-front .
```
