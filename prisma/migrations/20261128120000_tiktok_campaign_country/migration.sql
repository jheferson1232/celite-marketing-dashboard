CREATE TABLE IF NOT EXISTS "TikTokCampaignCountry" (
    "campaignId" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TikTokCampaignCountry_pkey" PRIMARY KEY ("campaignId")
);

CREATE INDEX IF NOT EXISTS "TikTokCampaignCountry_country_idx" ON "TikTokCampaignCountry"("country");

ALTER TABLE "Campaign" ADD COLUMN IF NOT EXISTS "country" TEXT;
