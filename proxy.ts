import { clerkMiddleware } from "@clerk/nextjs/server"

/**
 * The largest request body any route takes. Bodies are buffered in memory
 * before a route handler sees them, so the size is settled here, from the
 * declared length, before any of it is read. The largest bodies are a saved
 * script and Clerk's webhooks, both well under this.
 */
const BODY_LIMIT = 1024 * 1024

export default clerkMiddleware(async (_auth, request) => {
  // A body with no declared length could be any size.
  if (request.headers.has("transfer-encoding")) {
    return new Response("Length required.", { status: 411 })
  }

  const length = Number(request.headers.get("content-length") ?? 0)
  if (!(length <= BODY_LIMIT)) {
    return new Response("Request body too large.", { status: 413 })
  }
})

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
