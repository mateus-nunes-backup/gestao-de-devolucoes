-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_records" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL DEFAULT '',
    "store" TEXT NOT NULL DEFAULT '',
    "orderId" TEXT NOT NULL,
    "orderValue" REAL NOT NULL DEFAULT 0,
    "returnQuantity" INTEGER NOT NULL DEFAULT 1,
    "product" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Em_analise',
    "reimbursement" REAL NOT NULL DEFAULT 0,
    "receivedDate" TEXT,
    "sources" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME
);
INSERT INTO "new_records" ("createdAt", "deletedAt", "id", "orderId", "orderValue", "platform", "product", "receivedDate", "reimbursement", "returnQuantity", "sources", "status", "store", "updatedAt") 
SELECT 
    "createdAt", 
    "deletedAt", 
    "id", 
    "orderId", 
    "orderValue", 
    "platform", 
    "product", 
    "receivedDate", 
    "reimbursement", 
    "returnQuantity", 
    "sources", 
    CASE 
        WHEN "status" = 'Em análise' THEN 'Em_analise' 
        WHEN "status" = 'Aprovada' THEN 'Aprovada' 
        WHEN "status" = 'Rejeitada' THEN 'Rejeitada' 
        ELSE 'Em_analise' 
    END,
    "store", 
    "updatedAt" 
FROM "records";
DROP TABLE "records";
ALTER TABLE "new_records" RENAME TO "records";

CREATE TABLE "new_users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL UNIQUE,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'standard',
    "permissions" TEXT NOT NULL DEFAULT '[]',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_users" ("id", "username", "name", "passwordHash", "role", "permissions", "isActive", "createdAt", "updatedAt")
SELECT 
    "id", 
    "username", 
    "name", 
    "passwordHash",
    CASE 
        WHEN "role" = 'admin' THEN 'admin' 
        ELSE 'standard' 
    END,
    "permissions", 
    "isActive", 
    "createdAt", 
    "updatedAt"
FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
