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
    "status" TEXT NOT NULL DEFAULT 'Em análise',
    "reimbursement" REAL NOT NULL DEFAULT 0,
    "receivedDate" TEXT,
    "sources" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME
);
INSERT INTO "new_records" ("createdAt", "deletedAt", "id", "orderId", "orderValue", "platform", "product", "receivedDate", "reimbursement", "returnQuantity", "sources", "status", "store", "updatedAt")
SELECT "createdAt", "deletedAt", "id", "orderId", "orderValue", "platform", "product", "receivedDate", "reimbursement", "returnQuantity", "sources", "status", "store", "updatedAt"
FROM "records";
DROP TABLE "records";
ALTER TABLE "new_records" RENAME TO "records";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
