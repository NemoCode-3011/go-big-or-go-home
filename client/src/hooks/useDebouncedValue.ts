import { useEffect, useState } from 'react';

// Gives back the value only once it has stopped changing for `ms` milliseconds.
// While someone types "rtx 5070", this waits for a pause instead of searching
// "r", "rt", "rtx", "rtx ", … one request per keystroke.
export function useDebouncedValue<T>(value: T, ms = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(id); // a new keystroke cancels the pending update
  }, [value, ms]);
  return settled;
}