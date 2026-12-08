-- 0002: performance indexes + DB-enforced invariants (2026-12-03, Astro 7 lean core).
-- Additive and idempotent: safe to re-run. No tables or live rows are dropped.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Search and hub performance
CREATE INDEX IF NOT EXISTS lawyers_credentials_gin_idx ON lawyers USING GIN (credentials);
CREATE INDEX IF NOT EXISTS lawyer_practice_areas_pa_lawyer_idx ON lawyer_practice_areas (practice_area_id, lawyer_id);
CREATE INDEX IF NOT EXISTS lawyers_active_bar_status_idx ON lawyers (is_active, bar_status);
CREATE INDEX IF NOT EXISTS lawyers_state_city_active_idx ON lawyers (state, city) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS lawyers_years_at_bar_active_idx ON lawyers (years_at_bar DESC NULLS LAST) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS lawyers_admission_date_idx ON lawyers (bar_admission_date DESC NULLS LAST) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS lawyers_name_trgm_idx ON lawyers USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS lawyers_firm_name_trgm_idx ON lawyers USING GIN (firm_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS firms_name_trgm_idx ON firms USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS firms_state_city_idx ON firms (state, city);
CREATE INDEX IF NOT EXISTS firms_lower_city_idx ON firms (lower(city));
CREATE INDEX IF NOT EXISTS firms_lawyer_count_idx ON firms (lawyer_count DESC, id);
CREATE INDEX IF NOT EXISTS lawyer_education_lawyer_id_idx ON lawyer_education (lawyer_id);
CREATE INDEX IF NOT EXISTS case_lawyers_case_id_idx ON case_lawyers (case_id);
CREATE INDEX IF NOT EXISTS case_media_references_case_id_idx ON case_media_references (case_id);
CREATE INDEX IF NOT EXISTS enquiries_lawyer_created_idx ON enquiries (lawyer_id, created_at DESC);

-- One profile per account, one pending claim per (lawyer, user), no duplicate media rows
CREATE UNIQUE INDEX IF NOT EXISTS lawyers_user_id_unique_idx ON lawyers (user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS claims_pending_lawyer_user_unique_idx ON claims (lawyer_id, user_id) WHERE status = 'pending';
CREATE UNIQUE INDEX IF NOT EXISTS case_media_references_case_url_unique_idx ON case_media_references (case_id, url);

-- Normalize the deactivated demo rows that were inserted claimed without an owner
UPDATE lawyers
   SET is_claimed = false, subscription_tier = 'free', updated_at = now()
 WHERE is_claimed = true AND user_id IS NULL AND is_active = false;

-- claimed <=> owned
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lawyers_claimed_user_consistent_chk') THEN
    ALTER TABLE lawyers ADD CONSTRAINT lawyers_claimed_user_consistent_chk
      CHECK ((is_claimed = false AND user_id IS NULL) OR (is_claimed = true AND user_id IS NOT NULL)) NOT VALID;
  END IF;
END $$;
ALTER TABLE lawyers VALIDATE CONSTRAINT lawyers_claimed_user_consistent_chk;

-- Known subscription tiers only
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lawyers_subscription_tier_chk') THEN
    ALTER TABLE lawyers ADD CONSTRAINT lawyers_subscription_tier_chk
      CHECK (subscription_tier IN ('free', 'premium', 'featured')) NOT VALID;
  END IF;
END $$;
ALTER TABLE lawyers VALIDATE CONSTRAINT lawyers_subscription_tier_chk;

-- primary_firm_id must point at a firm
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lawyers_primary_firm_id_fkey') THEN
    ALTER TABLE lawyers ADD CONSTRAINT lawyers_primary_firm_id_fkey
      FOREIGN KEY (primary_firm_id) REFERENCES firms(id) ON DELETE SET NULL NOT VALID;
  END IF;
END $$;
ALTER TABLE lawyers VALIDATE CONSTRAINT lawyers_primary_firm_id_fkey;

ANALYZE lawyers;
ANALYZE firms;
ANALYZE lawyer_practice_areas;
