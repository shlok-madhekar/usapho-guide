// Minimal stand-ins for next/server so the app's route handlers run unchanged
// inside the Cloudflare Worker. Only what src/app/api and src/app/discord use.
export class NextRequest extends Request {
  readonly nextUrl: URL;
  constructor(input: Request) {
    super(input);
    this.nextUrl = new URL(input.url);
  }
}

export class NextResponse extends Response {
  static json(body: unknown, init?: ResponseInit): Response {
    return Response.json(body, init);
  }
  static redirect(url: string | URL, status = 307): Response {
    return Response.redirect(String(url), status);
  }
}
