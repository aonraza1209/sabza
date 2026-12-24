import { useState } from 'react';
import type { z } from 'zod';
import { authMessage, type AuthFailure } from './messages';
import { fieldErrors } from './validation';

/** Checks the fields, runs `send` once at a time, and keeps what to show. */
export function useForm<S extends z.ZodType<object>>(
  schema: S,
  start: z.input<S>,
  send: (values: z.output<S>) => Promise<AuthFailure | null>,
) {
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const checked = schema.safeParse(values);
    setErrors(checked.success ? {} : fieldErrors(checked.error));
    setFailure(null);
    if (!checked.success) return;
    setBusy(true);
    try {
      setFailure(await send(checked.data));
    } catch {
      setFailure({ status: 500 });
    } finally {
      setBusy(false);
    }
  };
  return {
    busy,
    failure,
    message: failure && authMessage(failure),
    submit,
    /** Shows a problem with something other than submitting. */
    fail: setFailure,
    /** Props for the Field with this name. */
    field: (name: keyof z.input<S> & string) => ({
      value: (values as Record<string, string>)[name],
      onChangeText: (text: string) => setValues((v) => ({ ...(v as object), [name]: text }) as z.input<S>), // prettier-ignore
      onSubmitEditing: () => void submit(),
      error: errors[name],
      editable: !busy,
    }),
  };
}
