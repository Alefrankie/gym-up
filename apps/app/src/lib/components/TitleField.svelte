<script lang="ts">
  /** The editable title of a program or a day. A textarea only so a long name wraps; it holds one line of text. */
  let { value = $bindable(), label, placeholder, onedit }: { value: string; label: string; placeholder?: string; onedit?: () => void } = $props();

  function edit() {
    if (value.includes('\n')) value = value.replace(/\s*\n\s*/g, ' ');
    onedit?.();
  }

  /** Enter closes the keyboard, as it does in a one-line field. */
  function onkeydown(e: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    e.currentTarget.blur();
  }
</script>

<textarea class="title-input" rows="1" maxlength="60" aria-label={label} {placeholder} bind:value oninput={edit} {onkeydown}></textarea>
