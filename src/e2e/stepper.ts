/** Step-machine shared by the internal and external E2E runners. */

export interface AutoStep {
  name: string;
  status: "pending" | "running" | "passed" | "failed";
  detail?: string;
}

export function makeStepper(
  names: readonly string[],
  onUpdate: (steps: AutoStep[]) => void
) {
  const steps: AutoStep[] = names.map((name) => ({ name, status: "pending" }));
  const emit = () => onUpdate(steps.map((s) => ({ ...s })));
  emit();
  let i = 0;
  const step = async (fn: () => Promise<string | void>): Promise<boolean> => {
    const s = steps[i++];
    s.status = "running";
    emit();
    try {
      const detail = await fn();
      s.status = "passed";
      if (detail) s.detail = detail;
      emit();
      return true;
    } catch (e) {
      s.status = "failed";
      s.detail = e instanceof Error ? e.message : String(e);
      emit();
      return false;
    }
  };
  return { steps, step };
}
