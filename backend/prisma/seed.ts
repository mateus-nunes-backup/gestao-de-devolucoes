import { PrismaClient, RecordStatus, UserRole } from '@prisma/client';
import { hashPassword } from '../src/lib/auth.js';

const prisma = new PrismaClient();
const DEFAULT_ADMIN_USERNAME = 'danny';
const DEFAULT_ADMIN_PASSWORD = '@FPn*V6ZcP*Xiy*j';

function mapStatus(statusStr: string): RecordStatus {
  switch (statusStr) {
    case 'Em analise':
    case 'Em disputa':
      return RecordStatus.Em_analise;
    case 'Aprovada':
      return RecordStatus.Aprovada;
    case 'Rejeitada':
      return RecordStatus.Rejeitada;
    default:
      return RecordStatus.Em_analise;
  }
}

const seedData = [
  {
    id: 'dev-0001',
    platform: 'Shopee',
    store: 'Florence',
    orderId: '260422GKNDW0KE',
    orderValue: 61.82,
    returnQuantity: 1,
    product: 'Veneza Couro',
    status: 'Em analise',
    reimbursement: 0,
    receivedDate: '2026-05-22',
    sources: '["DISPUTAS"]',
  },
  {
    id: 'dev-0002',
    platform: 'Shopee',
    store: 'Florence',
    orderId: '260504HGDDU8WB',
    orderValue: 74.98,
    returnQuantity: 1,
    product: 'Veneza 80x50 Couro',
    status: 'Aprovada',
    reimbursement: 55.98,
    receivedDate: '2026-05-21',
    sources: '["DISPUTAS","APROVADAS"]',
  },
  {
    id: 'dev-0003',
    platform: 'Shopee',
    store: 'ClickShop',
    orderId: '2605102AF8HRA5',
    orderValue: 79.9,
    returnQuantity: 1,
    product: 'Roma Couro',
    status: 'Em disputa',
    reimbursement: 0,
    receivedDate: '2026-05-21',
    sources: '["DISPUTAS"]',
  },
  {
    id: 'dev-0004',
    platform: 'Shopee',
    store: 'ClickShop',
    orderId: '260412KWVP1S55',
    orderValue: 68.9,
    returnQuantity: 1,
    product: 'Roma Couro',
    status: 'Rejeitada',
    reimbursement: 0,
    receivedDate: '2026-04-27',
    sources: '["DISPUTAS","REJEITADAS"]',
  },
  {
    id: 'dev-0005',
    platform: 'Mercado Livre',
    store: 'Florence',
    orderId: 'MLB2604184K94VHBB',
    orderValue: 142.41,
    returnQuantity: 1,
    product: 'Organico Form 120x50 LED',
    status: 'Aprovada',
    reimbursement: 108.91,
    receivedDate: '2026-04-24',
    sources: '["IMPORTACAO JSON"]',
  },
];

async function seedUsers() {
  await prisma.user.deleteMany({
    where: {
      username: {
        in: ['admin', 'usuario'],
      },
    },
  });

  await prisma.user.upsert({
    where: { username: DEFAULT_ADMIN_USERNAME },
    update: {
      name: 'Danny',
      passwordHash: hashPassword(DEFAULT_ADMIN_PASSWORD),
      role: UserRole.admin,
      permissions: '[]',
      isActive: true,
    },
    create: {
      username: DEFAULT_ADMIN_USERNAME,
      name: 'Danny',
      passwordHash: hashPassword(DEFAULT_ADMIN_PASSWORD),
      role: UserRole.admin,
      permissions: '[]',
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { username: 'mateusnunes' },
    update: {
      name: 'Mateus Nunes',
      passwordHash: hashPassword('MateusNunes@2026'),
      role: UserRole.admin,
      permissions: '[]',
      isActive: true,
    },
    create: {
      username: 'mateusnunes',
      name: 'Mateus Nunes',
      passwordHash: hashPassword('MateusNunes@2026'),
      role: UserRole.admin,
      permissions: '[]',
      isActive: true,
    },
  });
}

async function main() {
  console.log('Iniciando seed...');

  for (const record of seedData) {
    const recordData = {
      ...record,
      status: mapStatus(record.status),
    };
    await prisma.record.upsert({
      where: { id: record.id },
      update: recordData,
      create: recordData,
    });
  }

  await seedUsers();

  console.log(`${seedData.length} registros inseridos.`);
  console.log(`Usuario admin padrao: ${DEFAULT_ADMIN_USERNAME} / ${DEFAULT_ADMIN_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
