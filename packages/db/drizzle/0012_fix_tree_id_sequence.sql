-- Migration 0001 inserted the default tree with an explicit id of 1 and left the serial
-- counter behind it, so on a fresh database the first tree the app created collided with
-- it (duplicate key on family_trees_pkey, a 500). Move the counter past the highest id.
-- GREATEST keeps a counter that is already further ahead, so this never lowers it.
SELECT setval(
  pg_get_serial_sequence('family_trees', 'id'),
  GREATEST(
    (SELECT COALESCE(MAX(id), 1) FROM family_trees),
    (SELECT COALESCE(last_value, 1) FROM pg_sequences WHERE schemaname = 'public' AND sequencename = 'family_trees_id_seq')
  )
);
