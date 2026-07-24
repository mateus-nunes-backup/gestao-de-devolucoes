import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'http';
import { createApp } from '../index.js';

let app: ReturnType<typeof createApp>;
let server: Server;
let authToken = '';

function getBaseUrl() {
  return `http://localhost:${(server.address() as any).port}`;
}

function authHeaders() {
  return {
    Authorization: `Bearer ${authToken}`,
  };
}

beforeAll(async () => {
  app = createApp();
  server = app.listen(0);

  const loginRes = await fetch(`${getBaseUrl()}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'mateusnunes', password: 'MateusNunes@2026' }),
  });
  const loginData = await loginRes.json();

  expect(loginRes.status).toBe(200);
  expect(loginData.token).toBeTypeOf('string');
  authToken = loginData.token;
});

afterAll(() => {
  server.close();
});

describe('API Health', () => {
  it('GET /api/health deve retornar status ok', async () => {
    const res = await fetch(`${getBaseUrl()}/api/health`);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.status).toBe('ok');
    expect(data.timestamp).toBeDefined();
  });
});

describe('API Auth', () => {
  it('GET /api/auth/me deve retornar usuario autenticado', async () => {
    const res = await fetch(`${getBaseUrl()}/api/auth/me`, {
      headers: authHeaders(),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.username).toBe('mateusnunes');
    expect(data.role).toBe('admin');
  });

  it('GET /api/auth/me sem token deve retornar 401', async () => {
    const res = await fetch(`${getBaseUrl()}/api/auth/me`);
    expect(res.status).toBe(401);
  });
});

describe('API Dashboard', () => {
  it('GET /api/dashboard/kpis deve retornar metricas', async () => {
    const res = await fetch(`${getBaseUrl()}/api/dashboard/kpis`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data).toHaveProperty('total');
    expect(data).toHaveProperty('analysis');
    expect(data).toHaveProperty('approved');
    expect(data).toHaveProperty('rejected');
    expect(data).toHaveProperty('rejectedValue');
  });

  it('GET /api/dashboard/status-breakdown deve retornar lista de status agregados', async () => {
    const res = await fetch(`${getBaseUrl()}/api/dashboard/status-breakdown`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
  });
});

describe('API Records', () => {
  it('GET /api/records deve retornar lista paginada', async () => {
    const res = await fetch(`${getBaseUrl()}/api/records`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data).toHaveProperty('data');
    expect(data).toHaveProperty('total');
    expect(data).toHaveProperty('page');
    expect(data).toHaveProperty('totalPages');
    expect(Array.isArray(data.data)).toBe(true);
    expect(data.total).toBeGreaterThan(0);
  });

  it('GET /api/records?pageSize=5 deve respeitar pageSize', async () => {
    const res = await fetch(`${getBaseUrl()}/api/records?pageSize=5`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.data.length).toBeLessThanOrEqual(5);
    expect(data.pageSize).toBe(5);
  });

  it('GET /api/records?status=Rejeitada deve filtrar', async () => {
    const res = await fetch(`${getBaseUrl()}/api/records?status=Rejeitada`, {
      headers: authHeaders(),
    });
    const data = await res.json();
    expect(res.status).toBe(200);
    data.data.forEach((record: { status: string }) => {
      expect(record.status).toBe('Rejeitada');
    });
  });
});

describe('API Backup Restore', () => {
  it('POST /api/export/restore deve restaurar dados sem apagar ou modificar a tabela de usuarios', async () => {
    // Obter dados de backup via export JSON
    const exportRes = await fetch(`${getBaseUrl()}/api/export/json`, {
      headers: authHeaders(),
    });
    expect(exportRes.status).toBe(200);
    const backupJson = await exportRes.text();
    const contentBase64 = Buffer.from(backupJson).toString('base64');

    // Executar restauração
    const restoreRes = await fetch(`${getBaseUrl()}/api/export/restore`, {
      method: 'POST',
      headers: {
        ...authHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fileName: 'backup-teste.json',
        contentBase64,
        password: 'MateusNunes@2026',
      }),
    });
    const restoreData = await restoreRes.json();
    expect(restoreRes.status).toBe(200);
    expect(restoreData.success).toBe(true);
    expect(restoreData.restored.users).toBe(0);

    // Verificar se o usuário autenticado continua existindo e funcionando normalmente
    const meRes = await fetch(`${getBaseUrl()}/api/auth/me`, {
      headers: authHeaders(),
    });
    const meData = await meRes.json();
    expect(meRes.status).toBe(200);
    expect(meData.username).toBe('mateusnunes');
  });
});
