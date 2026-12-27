import { setTimeout as delay } from "node:timers/promises";
import { S3Client } from "@aws-sdk/client-s3";
import { Pool } from "pg";

import { cleanBatch, scanOrphans } from "./attachment-cleanup.js";

const args = process.argv.slice(2);
const scan = args[0] === "--orphans";
if (args.length && (!scan || args.length > 2 || (args.length === 2 && args[1] !== "--enqueue"))) {
  throw new Error("Usage: worker [--orphans [--enqueue]]");
}

const connectionString = process.env.DATABASE_URL?.trim();
const endpoint = process.env.S3_ENDPOINT?.trim();
const bucket = process.env.S3_BUCKET?.trim();
const accessKeyId = process.env.S3_ACCESS_KEY?.trim();
const secretAccessKey = process.env.S3_SECRET_KEY?.trim();
if (!connectionString || !endpoint || !bucket || !accessKeyId || !secretAccessKey) {
  console.error("Attachment cleanup requires DATABASE_URL, S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY and S3_SECRET_KEY");
  process.exit(scan ? 1 : 0);
}

const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 30_000 });
pool.on("error", (error) => console.error("PostgreSQL connection error", error.message));
const s3 = new S3Client({
  endpoint,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: { accessKeyId, secretAccessKey },
});
const storage = { pool, s3, bucket };

try {
  if (scan) {
    await scanOrphans(storage, args[1] === "--enqueue");
  } else {
    console.log("Attachment cleanup worker started");
    for (;;) {
      try {
        const deleted = await cleanBatch(storage);
        if (deleted) {
          console.log("Deleted attachments:", deleted);
          continue;
        }
      } catch (error) {
        console.error("Attachment cleanup failed", error instanceof Error ? error.message : error);
      }
      await delay(5000);
    }
  }
} finally {
  s3.destroy();
  await pool.end();
}
