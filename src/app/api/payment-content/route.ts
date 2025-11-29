import { NextRequest, NextResponse } from "next/server";

const PAYMENT_SERVER_URL =
  process.env.PAYMENT_SERVER_URL || "http://localhost:3001";

function selectRandomContent(): string {
  const rand = Math.random();
  if (rand < 0.5) return "claw3";
  if (rand < 0.8) return "claw2";
  return "claw1";
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const txHash = searchParams.get("txHash");

    // Determine content ID
    let contentId: string;
    let shouldSetCookie = false;

    if (!txHash) {
      // Payment Info Request: Select new random content
      contentId = selectRandomContent();
      shouldSetCookie = true;
    } else {
      // Content Request: Retrieve from cookie or default to "claw"
      const cookieContentId = request.cookies.get("selected_content_id")?.value;
      contentId = cookieContentId || "claw";
    }

    // Prepare headers for the payment server request
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    // If txHash is provided, add it to the X-PAYMENT header
    if (txHash) {
      headers["X-PAYMENT"] = txHash;
    }

    // Proxy the request to the payment server with dynamic content ID
    const response = await fetch(
      `${PAYMENT_SERVER_URL}/api/content/${contentId}`,
      {
        method: "GET",
        headers,
      }
    );

    const contentType = response.headers.get("content-type");

    let finalResponse: NextResponse;

    // If the response is JSON (payment info or error), parse and return it
    if (contentType?.includes("application/json")) {
      const data = await response.json();
      finalResponse = NextResponse.json(data, { status: response.status });
    } else {
      // If the response is content (image, PDF, etc.), stream it back
      const blob = await response.blob();
      finalResponse = new NextResponse(blob, {
        status: response.status,
        headers: {
          "Content-Type": contentType || "application/octet-stream",
          "Cache-Control": "no-store",
        },
      });
    }

    if (shouldSetCookie) {
      // Set cookie to remember the selection for the subsequent payment verification
      finalResponse.cookies.set("selected_content_id", contentId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 3600, // 1 hour
      });
    }

    return finalResponse;
  } catch (error) {
    console.error("Payment content API error:", error);
    return NextResponse.json(
      {
        error: "Server Error",
        message:
          "Failed to communicate with payment server. Please try again later.",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
