-- Kitchen recipe sheets (SOP): each menu item can keep its own changes (times, wording, extra steps, checks)
ALTER TABLE "Product" ADD COLUMN     "sop" JSONB;

-- Kitchens: Pizzas & Sides together. If the owner saved their own kitchen sections, move the Sides
-- category into the pizza section (and out of any other), rename "Pizza" to "Pizzas & Sides", and
-- call what's left "Counter". Nothing happens when no sections were saved (the defaults already do this).
DO $$
DECLARE
  sides text;
  v jsonb;
  st jsonb;
  out jsonb := '[]'::jsonb;
  done boolean := false;
BEGIN
  SELECT value INTO v FROM "Setting" WHERE key = 'kitchen';
  IF v IS NULL THEN RETURN; END IF;
  SELECT id INTO sides FROM "Category" WHERE slug = 'sides';
  IF sides IS NOT NULL AND jsonb_typeof(v->'stations') = 'array' AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(v->'stations') s WHERE s->>'id' = 'pizza' OR s->>'name' ILIKE 'pizza%'
  ) THEN
    FOR st IN SELECT * FROM jsonb_array_elements(v->'stations') LOOP
      st := jsonb_set(st, '{categoryIds}', COALESCE((
        SELECT jsonb_agg(c) FROM jsonb_array_elements(COALESCE(st->'categoryIds', '[]'::jsonb)) c WHERE c #>> '{}' <> sides
      ), '[]'::jsonb));
      IF NOT done AND (st->>'id' = 'pizza' OR st->>'name' ILIKE 'pizza%') THEN
        st := jsonb_set(st, '{categoryIds}', (st->'categoryIds') || to_jsonb(sides));
        IF st->>'name' IN ('Pizza', 'Pizzas', 'PIZZA') THEN st := jsonb_set(st, '{name}', '"Pizzas & Sides"'); END IF;
        done := true;
      END IF;
      out := out || jsonb_build_array(st);
    END LOOP;
    v := jsonb_set(v, '{stations}', out);
  END IF;
  IF v->>'mainName' IN ('Sides & Extras', 'Sides') THEN v := jsonb_set(v, '{mainName}', '"Counter"'); END IF;
  UPDATE "Setting" SET value = v, "updatedAt" = CURRENT_TIMESTAMP WHERE key = 'kitchen';
END $$;
