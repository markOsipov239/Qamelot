export function isDatabaseUnavailable(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  if ("cause" in error && error.cause && error.cause !== error) {
    if (isDatabaseUnavailable(error.cause)) {
      return true;
    }
  }
  const code = "code" in error ? String(error.code) : "";
  const message = error instanceof Error ? error.message : "";
  return (
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "ETIMEDOUT" ||
    code === "ECONNRESET" ||
    code === "57P01" ||
    code === "57P02" ||
    code === "57P03" ||
    message.includes("ECONNREFUSED") ||
    message.includes("EAI_AGAIN") ||
    message.includes("getaddrinfo") ||
    message.includes("Connection terminated") ||
    message.includes("terminating connection") ||
    message.includes("timeout expired") ||
    message.includes("Query read timeout") ||
    message.includes("connection timeout")
  );
}
