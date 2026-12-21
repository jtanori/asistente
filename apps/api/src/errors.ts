export class NotFoundError extends Error {
  constructor(message = "not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

/** Staff tried to reply more than 24h after the customer's last message. */
export class OutsideServiceWindowError extends Error {
  readonly lastInboundAt: Date;

  constructor(lastInboundAt: Date) {
    super("outside_service_window");
    this.name = "OutsideServiceWindowError";
    this.lastInboundAt = lastInboundAt;
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export class ValidationError extends Error {
  readonly issues: Array<{ path: string; message: string }>;

  constructor(issues: Array<{ path: string; message: string }>) {
    super(issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
    this.name = "ValidationError";
    this.issues = issues;
  }
}
