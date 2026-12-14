import { useState } from 'react';
import { useToast } from '../toast.tsx';

/** Run an API action with a busy flag; failures become a red toast. */
export const useAction = () => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, done?: string): Promise<boolean> => {
    setBusy(true);
    try {
      await action();
      if (done) toast(done);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'bad');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
};
