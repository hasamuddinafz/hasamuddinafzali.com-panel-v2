import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";
import { Dialog } from "./dialog";

export type ConfirmOptions = {
  title: string;
  /** Name the item, so the person knows what will happen to what. */
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
};

type Ask = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const answer = useRef<(value: boolean) => void>(undefined);

  const ask = useCallback<Ask>(
    (next) =>
      new Promise((resolve) => {
        answer.current?.(false);
        answer.current = resolve;
        setOptions(next);
      }),
    [],
  );

  const finish = (value: boolean) => {
    answer.current?.(value);
    answer.current = undefined;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      <Dialog
        open={options !== null}
        onOpenChange={(open) => !open && finish(false)}
        title={options?.title ?? ""}
        description={options?.message}
        footer={
          <>
            <Button onClick={() => finish(false)}>{options?.cancelLabel ?? "Cancel"}</Button>
            <Button variant={options?.danger ? "danger" : "primary"} onClick={() => finish(true)}>
              {options?.confirmLabel}
            </Button>
          </>
        }
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): Ask {
  const ask = useContext(ConfirmContext);

  if (!ask) throw new Error("ConfirmProvider is missing.");

  return ask;
}
