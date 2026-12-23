import assert from "node:assert/strict";
import test from "node:test";

import { objectStoreFromEnv } from "./s3.js";

test("object store stays off when S3 settings are empty", () => {
  assert.equal(objectStoreFromEnv({}).enabled(), false);
});

test("object store turns on when endpoint, keys and bucket are set", () => {
  assert.equal(
    objectStoreFromEnv({
      S3_ENDPOINT: "http://localhost:9000",
      S3_ACCESS_KEY: "minio",
      S3_SECRET_KEY: "secret",
      S3_BUCKET: "qamelot",
    }).enabled(),
    true,
  );
});
