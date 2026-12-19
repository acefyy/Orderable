CREATE INDEX "messages_processing_status_idx" ON "messages" USING btree ("user_id", "processing_status", "timestamp");
