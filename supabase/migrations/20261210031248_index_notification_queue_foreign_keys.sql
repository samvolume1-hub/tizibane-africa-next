-- Cover foreign-key lookups and cascades for growing notification queues.
CREATE INDEX IF NOT EXISTS platform_announcement_broadcasts_sent_by_idx
  ON private.platform_announcement_broadcasts (sent_by);

CREATE INDEX IF NOT EXISTS web_push_queue_recipient_id_idx
  ON private.web_push_queue (recipient_id);

CREATE INDEX IF NOT EXISTS web_push_queue_actor_id_idx
  ON private.web_push_queue (actor_id);
