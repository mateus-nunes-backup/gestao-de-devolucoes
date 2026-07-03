-- CreateTable
CREATE TABLE "records" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL DEFAULT '',
    "store" TEXT NOT NULL DEFAULT '',
    "orderId" TEXT NOT NULL,
    "orderValue" REAL NOT NULL DEFAULT 0,
    "returnQuantity" INTEGER NOT NULL DEFAULT 1,
    "product" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "resolution" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'Em análise',
    "reimbursement" REAL NOT NULL DEFAULT 0,
    "dispute" BOOLEAN NOT NULL DEFAULT false,
    "disputeStatus" TEXT NOT NULL DEFAULT '',
    "reusable" TEXT NOT NULL DEFAULT '',
    "receivedDate" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',
    "sources" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME
);
