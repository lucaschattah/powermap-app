-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Person" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mapId" TEXT NOT NULL,
    "parentId" TEXT,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "company" TEXT NOT NULL DEFAULT '',
    "email" TEXT,
    "phone" TEXT,
    "linkedinUrl" TEXT,
    "photoUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'neutral',
    "profileType" TEXT NOT NULL DEFAULT 'facts',
    "contactQuality" TEXT NOT NULL DEFAULT 'no_contact',
    "contactQuality2" TEXT,
    "x" REAL NOT NULL DEFAULT 0,
    "y" REAL NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Person_mapId_fkey" FOREIGN KEY ("mapId") REFERENCES "PowerMap" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Person_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Person" ("company", "contactQuality", "contactQuality2", "createdAt", "email", "id", "linkedinUrl", "mapId", "name", "notes", "parentId", "phone", "photoUrl", "profileType", "role", "sortOrder", "status", "updatedAt", "x", "y") SELECT "company", "contactQuality", "contactQuality2", "createdAt", "email", "id", "linkedinUrl", "mapId", "name", "notes", "parentId", "phone", "photoUrl", "profileType", "role", "sortOrder", "status", "updatedAt", "x", "y" FROM "Person";
DROP TABLE "Person";
ALTER TABLE "new_Person" RENAME TO "Person";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
