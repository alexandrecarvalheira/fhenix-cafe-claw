import { NextRequest, NextResponse } from "next/server";

const PAYMENT_SERVER_URL =
  process.env.PAYMENT_SERVER_URL || "http://localhost:3001";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const txHash = searchParams.get("txHash");
    const contentId = searchParams.get("contentId") || "402c"; // Default to 402c

    // Prepare headers for the payment server request
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    // If txHash is provided, add it to the X-PAYMENT header
    if (txHash) {
      headers["X-PAYMENT"] = txHash;
    }

    // Proxy the request to the payment server with dynamic content ID
    const response = await fetch(`${PAYMENT_SERVER_URL}/api/content/${contentId}`, {
      method: "GET",
      headers,
    });

    const contentType = response.headers.get("content-type");

    // If the response is JSON (payment info or error), parse and return it
    if (contentType?.includes("application/json")) {
      const data = await response.json();
      return NextResponse.json(data, { status: response.status });
    }

    // If the response is content (image, PDF, etc.), stream it back
    const blob = await response.blob();
    return new NextResponse(blob, {
      status: response.status,
      headers: {
        "Content-Type": contentType || "application/octet-stream",
        "Cache-Control": "no-store",
      },
    });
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
