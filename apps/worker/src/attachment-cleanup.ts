import { DeleteObjectsCommand, paginateListObjectsV2, type S3Client } from "@aws-sdk/client-s3";
import type { Pool } from "pg";

type Storage = { pool: Pool; s3: S3Client; bucket: string };
type Job = { object_key: string };

// Only Qamelot attachment keys, including legacy uploads named after the file.
const attachmentKey = /^projects\/[1-9]\d*\/runs\/\d{1,16}\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/[1-9]\d*\/.+$/;

export async function cleanBatch({ pool, s3, bucket }: Storage): Promise<number> {
  // Lease in one statement. Never hold a PostgreSQL connection while waiting for S3.
  const { rows } = await pool.query<Job>(
    `WITH ready AS (
       SELECT q.object_key FROM attachment_cleanup q
       WHERE q.available_at <= now()
         AND NOT EXISTS (SELECT 1 FROM test_result_attachments a WHERE a.object_key = q.object_key)
       ORDER BY q.available_at LIMIT 250 FOR UPDATE OF q SKIP LOCKED
     )
     UPDATE attachment_cleanup q
     SET attempts = attempts + 1,
         available_at = now() + interval '1 minute' * (1 << least(attempts, 6))
     FROM ready WHERE q.object_key = ready.object_key
     RETURNING q.object_key`,
  );
  if (!rows.length) return 0;
  const keys = rows.map((row) => row.object_key).filter((key) => attachmentKey.test(key));
  if (keys.length !== rows.length) console.error("Ignoring unexpected object keys in attachment_cleanup");
  if (!keys.length) return 0;

  const response = await s3.send(new DeleteObjectsCommand({
    Bucket: bucket,
    Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: false },
  }), { abortSignal: AbortSignal.timeout(30_000) });

  // MinIO can report individual errors even on HTTP 200. Unconfirmed keys stay queued.
  const removed = new Set(response.Deleted?.map((item) => item.Key));
  const done = keys.filter((key) => removed.has(key));
  if (done.length) {
    await pool.query("DELETE FROM attachment_cleanup WHERE object_key = ANY($1::text[])", [done]);
  }
  if (done.length !== keys.length) {
    console.error("Attachment cleanup incomplete", keys.length - done.length, response.Errors?.[0]?.Code);
  }
  return done.length;
}

export async function scanOrphans({ pool, s3, bucket }: Storage, enqueue: boolean): Promise<void> {
  const cutoff = Date.now() - 60 * 60 * 1000;
  let count = 0;
  for await (const page of paginateListObjectsV2({ client: s3 }, { Bucket: bucket, Prefix: "projects/" })) {
    const keys = (page.Contents ?? []).flatMap(({ Key, LastModified }) =>
      Key && attachmentKey.test(Key) && LastModified && LastModified.getTime() < cutoff ? [Key] : [],
    );
    if (!keys.length) continue;

    // Restrict legacy cleanup to runs that no longer exist, even if a live run
    // temporarily has no metadata for an upload.
    const { rows } = await pool.query<Job>(
      `SELECT object_key FROM unnest($1::text[]) AS files(object_key)
       WHERE NOT EXISTS (SELECT 1 FROM test_result_attachments a WHERE a.object_key = files.object_key)
         AND NOT EXISTS (
           SELECT 1 FROM testruns t WHERE t.id = split_part(files.object_key, '/', 4)
             AND t.project_id::text = split_part(files.object_key, '/', 2)
         )`,
      [keys],
    );
    if (!rows.length) continue;
    for (const row of rows) console.log(row.object_key);
    if (enqueue) {
      await pool.query(
        "INSERT INTO attachment_cleanup (object_key) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING",
        [rows.map((row) => row.object_key)],
      );
    }
    count += rows.length;
  }
  console.log(enqueue ? "Orphaned files queued:" : "Orphaned files found (dry run):", count);
}
