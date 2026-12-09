-- Measurement-only observer; install exclusively after common.mjs's live database guard.
-- The emitted timestamp precedes transaction commit: it gives an upper latency bound.
CREATE FUNCTION quizio.n8_ismar_precommit_observer() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (TG_OP='INSERT' AND NEW.time_taken IS NOT NULL) OR
    (TG_OP='UPDATE' AND OLD.time_taken IS NULL AND NEW.time_taken IS NOT NULL) THEN
  PERFORM pg_notify('n8_ismar_measurement',json_build_object(
   'quiz',NEW.tk_quiz,'attempt',NEW.id_attempt,
   'precommit_epoch_ms',extract(epoch FROM clock_timestamp())*1000)::text);
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER n8_ismar_precommit_observer AFTER INSERT OR UPDATE ON quizio."Attempt"
 FOR EACH ROW EXECUTE FUNCTION quizio.n8_ismar_precommit_observer();
