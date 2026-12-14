import { requestToken, type AuthRequest } from "@clientdb/server";

// Test-only session lookup for the Next and Node routes in the disposable app.
export async function getSession(request: Request | AuthRequest) {
  switch (requestToken(request)) {
    case "fixture-a": return { userId: "maya", admin: false };
    case "fixture-b": return { userId: "sam", admin: true };
    default: return null;
  }
}
