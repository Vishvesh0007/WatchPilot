-- CreateTable
CREATE TABLE IF NOT EXISTS "Language" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,

    CONSTRAINT "Language_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Language_slug_key" ON "Language"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "Language_name_key" ON "Language"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "Language_code_key" ON "Language"("code");

-- AlterTable
ALTER TABLE "MediaLanguage" ADD COLUMN IF NOT EXISTS "languageId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "MediaLanguage_languageId_idx" ON "MediaLanguage"("languageId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'MediaLanguage_languageId_fkey'
  ) THEN
    ALTER TABLE "MediaLanguage"
      ADD CONSTRAINT "MediaLanguage_languageId_fkey"
      FOREIGN KEY ("languageId") REFERENCES "Language"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Seed standard languages idempotently
INSERT INTO "Language" ("id", "slug", "name", "code") VALUES
  ('lang_english', 'english', 'English', 'en'),
  ('lang_hindi', 'hindi', 'Hindi', 'hi'),
  ('lang_japanese', 'japanese', 'Japanese', 'ja'),
  ('lang_korean', 'korean', 'Korean', 'ko'),
  ('lang_tamil', 'tamil', 'Tamil', 'ta'),
  ('lang_telugu', 'telugu', 'Telugu', 'te'),
  ('lang_malayalam', 'malayalam', 'Malayalam', 'ml'),
  ('lang_kannada', 'kannada', 'Kannada', 'kn'),
  ('lang_bengali', 'bengali', 'Bengali', 'bn'),
  ('lang_marathi', 'marathi', 'Marathi', 'mr'),
  ('lang_punjabi', 'punjabi', 'Punjabi', 'pa'),
  ('lang_spanish', 'spanish', 'Spanish', 'es'),
  ('lang_french', 'french', 'French', 'fr'),
  ('lang_german', 'german', 'German', 'de'),
  ('lang_italian', 'italian', 'Italian', 'it'),
  ('lang_chinese', 'chinese', 'Chinese', 'zh'),
  ('lang_mandarin', 'mandarin', 'Mandarin', 'cmn'),
  ('lang_arabic', 'arabic', 'Arabic', 'ar'),
  ('lang_russian', 'russian', 'Russian', 'ru'),
  ('lang_portuguese', 'portuguese', 'Portuguese', 'pt'),
  ('lang_turkish', 'turkish', 'Turkish', 'tr'),
  ('lang_thai', 'thai', 'Thai', 'th')
ON CONFLICT DO NOTHING;

-- Backfill languageId on existing MediaLanguage rows
UPDATE "MediaLanguage" ml
SET "languageId" = l."id"
FROM "Language" l
WHERE ml."languageId" IS NULL
  AND (LOWER(ml."code") = LOWER(l."code") OR LOWER(ml."code") = LOWER(l."slug"));
