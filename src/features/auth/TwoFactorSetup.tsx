import { useMutation } from "@tanstack/react-query";
import { Copy, Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { errorMessage } from "@/api/errors";
import { refreshSession } from "@/api/session";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { downloadText } from "@/lib/download";

/** The steps to turn on two step sign in: scan, confirm, save the recovery codes. */
export function TwoFactorSetup({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [saved, setSaved] = useState(false);

  const start = useMutation({ mutationFn: () => unwrap(api.POST("/api/v1/auth/2fa/setup")) });
  const enable = useMutation({
    mutationFn: () => unwrap(api.POST("/api/v1/auth/2fa/enable", { body: { code } })),
    meta: { quiet: true },
  });
  const finish = useMutation({
    mutationFn: () => refreshSession(),
    onSuccess: onDone,
  });

  if (enable.data) {
    const codes = enable.data.recoveryCodes.join("\n");

    return (
      <div className="flex flex-col gap-4">
        <h2 className="font-semibold">Save your recovery codes</h2>
        <p className="text-muted text-sm">
          Each code works once, if you lose your phone. They are shown only now. Keep them in a safe place.
        </p>
        <ul
          aria-label="Recovery codes"
          className="border-line bg-bg grid grid-cols-1 gap-1 rounded-md border p-3 font-mono text-sm sm:grid-cols-2"
        >
          {enable.data.recoveryCodes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            onClick={() =>
              navigator.clipboard.writeText(codes).then(
                () => toast.success("Codes copied."),
                () => toast.error("Copying is not allowed here. Download the codes."),
              )
            }
          >
            <Copy aria-hidden className="size-4" />
            Copy
          </Button>
          <Button size="sm" onClick={() => downloadText("admin-recovery-codes.txt", codes)}>
            <Download aria-hidden className="size-4" />
            Download
          </Button>
        </div>
        <Checkbox
          label="I saved my recovery codes"
          checked={saved}
          onChange={(event) => setSaved(event.target.checked)}
        />
        <Button variant="primary" disabled={!saved} busy={finish.isPending} onClick={() => finish.mutate()}>
          Continue
        </Button>
      </div>
    );
  }

  if (!start.data) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm">
          You need an authenticator app on your phone, such as Google Authenticator, 1Password or Aegis.
        </p>
        <Button variant="primary" busy={start.isPending} onClick={() => start.mutate()}>
          Start setup
        </Button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        enable.mutate();
      }}
    >
      <p className="text-sm">1. Scan this picture with your authenticator app.</p>
      <img
        className="mx-auto size-48 rounded-md bg-white p-1"
        alt="QR code for your authenticator app"
        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(start.data.qrSvg)}`}
      />
      <p className="text-muted text-xs">
        Cannot scan it? Type this key into the app:{" "}
        <code data-testid="totp-secret" className="text-ink font-mono break-all">
          {start.data.secret}
        </code>
      </p>
      <Field
        label="2. Enter the six digit code"
        error={enable.error ? errorMessage(enable.error) : undefined}
      >
        {(props) => (
          <Input
            {...props}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        )}
      </Field>
      <Button type="submit" variant="primary" busy={enable.isPending}>
        Turn on two step sign in
      </Button>
    </form>
  );
}
