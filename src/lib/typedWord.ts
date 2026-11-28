/**
 * Watches single key presses for a word typed in a row, like "pip".
 * Returns a feed function: give it each `KeyboardEvent.key` and it answers
 * true on the key that finishes the word. Any other key starts over.
 */
export function watchForWord(word: string) {
  const target = word.toLowerCase();
  let typed = '';
  return (key: string): boolean => {
    if (key.length !== 1) {
      // Shift and friends do not break the word; arrows, Enter and so on do.
      if (key !== 'Shift' && key !== 'CapsLock') typed = '';
      return false;
    }
    typed = (typed + key.toLowerCase()).slice(-target.length);
    if (typed !== target) return false;
    typed = '';
    return true;
  };
}
