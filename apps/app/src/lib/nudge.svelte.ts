type NudgeKind = 'coach' | 'confirmation' | 'error';

/** A short, friendly pop-up line at the top of the screen (one at a time, gone in a few seconds). */
class Nudge {
  text = $state<string | null>(null);
  kind = $state<NudgeKind>('coach');
  ms = $state(2800);
  #timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string, ms = 2800, kind: NudgeKind = 'coach') {
    clearTimeout(this.#timer);
    this.kind = kind;
    this.text = text;
    this.ms = ms;
    navigator.vibrate?.([8, 40, 8]);
    this.#timer = setTimeout(() => (this.text = null), ms);
  }

  hide() {
    clearTimeout(this.#timer);
    this.text = null;
  }
}

export const nudge = new Nudge();
