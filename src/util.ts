export function debounce(cb: (...args: any[]) => void, wait: number): () => void {
  let timeout: number | undefined;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      cb(...args);
    }, wait);
  };
}
