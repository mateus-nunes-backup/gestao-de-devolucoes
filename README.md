# Retorna

Aplicacao full-stack para cadastro, acompanhamento, importacao, exportacao e backup de devolucoes.

## Estrutura

```text
analise devolucoes/
|-- backend/          # Express + Prisma + SQLite
|-- frontend/         # Next.js
|-- compilar-sistema.bat
`-- iniciar-sistema.bat
```

## Como rodar

### Opcao 1: scripts .bat

1. Rode `compilar-sistema.bat`
2. Rode `iniciar-sistema.bat`
3. Acesse `http://localhost:3001`

Usuario admin padrao do seed:
- login: `danny`
- senha: definida no seed local do projeto

### Opcao 2: desenvolvimento manual

```bash
# Backend
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npx tsx prisma/seed.ts
npm run dev

# Frontend (outro terminal)
cd frontend
npm install
npm run dev
```

Frontend dev: `http://localhost:8000`
Backend API: `http://localhost:3001/api`

## Scripts

### Backend

| Comando | Descricao |
|---------|-----------|
| `npm run dev` | Servidor com hot-reload |
| `npm run build` | Compilar TypeScript |
| `npm test` | Testes backend |
| `npm run db:studio` | Prisma Studio |

### Frontend

| Comando | Descricao |
|---------|-----------|
| `npm run dev` | Next.js dev server na porta 8000 |
| `npm run build` | Build de producao |
| `npm test` | Testes frontend |

## Recursos

- Dashboard com KPIs
- CRUD de devolucoes
- Importacao com revisao antes de salvar
- Exportacao Excel e backup JSON
- Restore de backup pelo sistema com senha admin
- Gestao de usuarios, auditoria e historico de importacao
