ALTER TABLE "links" DROP CONSTRAINT "chk_links_exactly_one_owner";--> statement-breakpoint
ALTER TABLE "links" ADD CONSTRAINT "chk_links_exactly_one_owner" CHECK ((
        (user_id IS NOT NULL AND anonymous_identity_id IS NULL)
        OR
        (user_id IS NULL AND anonymous_identity_id IS NOT NULL)
      ));