import { statusDotColor, statusLabel } from "@/lib/format";

export default function Status({ status }: { status: string }) {
  return (
    <span className="status">
      <span className="dot" style={{ background: statusDotColor(status) }} aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}
