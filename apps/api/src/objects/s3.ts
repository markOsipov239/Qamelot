import { createHash, createHmac } from "node:crypto";

export type ObjectStoreConfig = {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
};

export type StoredObject = {
  body: Buffer;
  contentType: string;
};

export class ObjectStore {
  constructor(private readonly config: ObjectStoreConfig | null) {}

  enabled(): boolean {
    return this.config != null;
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    const config = this.requireConfig();
    const response = await signedFetch(config, "PUT", key, body, contentType);
    if (!response.ok) {
      throw new Error(`Could not store the object (${response.status})`);
    }
  }

  async get(key: string): Promise<StoredObject | null> {
    const config = this.requireConfig();
    const response = await signedFetch(config, "GET", key);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Could not read the object (${response.status})`);
    }
    return {
      body: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get("content-type") || "application/octet-stream",
    };
  }

  private requireConfig(): ObjectStoreConfig {
    if (!this.config) {
      throw new Error("Object storage is not configured");
    }
    return this.config;
  }
}

export function objectStoreFromEnv(env: NodeJS.ProcessEnv): ObjectStore {
  const endpoint = env.S3_ENDPOINT?.trim() ?? "";
  const accessKey = env.S3_ACCESS_KEY?.trim() ?? "";
  const secretKey = env.S3_SECRET_KEY?.trim() ?? "";
  const bucket = env.S3_BUCKET?.trim() ?? "";
  if (!endpoint || !accessKey || !secretKey || !bucket) {
    return new ObjectStore(null);
  }
  return new ObjectStore({ endpoint: endpoint.replace(/\/+$/, ""), accessKey, secretKey, bucket });
}

async function signedFetch(
  config: ObjectStoreConfig,
  method: "GET" | "PUT",
  key: string,
  body?: Buffer,
  contentType?: string,
): Promise<Response> {
  const url = new URL(`${config.endpoint}/${config.bucket}/${encodeKey(key)}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body ?? Buffer.alloc(0));
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) {
    headers["content-type"] = contentType;
  }
  const signedHeaders = Object.keys(headers).sort().join(";");
  const canonicalHeaders = Object.keys(headers)
    .sort()
    .map((name) => `${name}:${headers[name]}\n`)
    .join("");
  const canonicalRequest = [method, url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${dateStamp}/us-east-1/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, sha256Hex(canonicalRequest)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${config.secretKey}`, dateStamp), "us-east-1"), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return fetch(url, {
    method,
    headers,
    body: body ? new Uint8Array(body) : undefined,
    signal: method === "PUT" ? AbortSignal.timeout(30_000) : undefined,
  });
}

function encodeKey(key: string): string {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function sha256Hex(value: Buffer | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac("sha256", key).update(value).digest();
}
