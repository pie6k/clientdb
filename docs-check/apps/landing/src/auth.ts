import { requestToken, type AuthRequest } from "@clientdb/server";

// Test-only session lookup for the Next and Node routes in the disposable app.
export async function getSession(request: Request | AuthRequest) {
  return requestToken(request) === "fixture" ? { userId: "maya" } : null;
}
