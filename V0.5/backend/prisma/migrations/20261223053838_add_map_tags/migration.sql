-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PowerMap" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "description" TEXT,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "ownerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PowerMap" ("companyName", "createdAt", "description", "id", "name", "ownerId", "updatedAt") SELECT "companyName", "createdAt", "description", "id", "name", "ownerId", "updatedAt" FROM "PowerMap";
DROP TABLE "PowerMap";
ALTER TABLE "new_PowerMap" RENAME TO "PowerMap";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
