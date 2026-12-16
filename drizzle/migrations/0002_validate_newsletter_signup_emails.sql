DROP POLICY IF EXISTS newsletter_insert_public ON public.newsletter_subscribers;

CREATE POLICY newsletter_insert_public
  ON public.newsletter_subscribers
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    char_length(btrim(email)) BETWEEN 3 AND 255
    AND email = lower(btrim(email))
    AND email ~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$'
  );