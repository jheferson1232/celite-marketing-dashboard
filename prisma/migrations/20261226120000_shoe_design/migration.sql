CREATE TABLE IF NOT EXISTS "ShoeDesign" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "params" JSONB NOT NULL,
    "prompt" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "sketchUrl" TEXT,
    "model" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShoeDesign_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ShoeDesign_createdAt_idx" ON "ShoeDesign"("createdAt");
