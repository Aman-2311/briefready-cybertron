// A superseded request owns neither the response nor the loading indicator.
export async function latestRequest<T>(
  generation: { current: number },
  load: () => Promise<T>,
  apply: (value: T) => void,
  failed: () => void,
  finished: () => void,
) {
  const token = ++generation.current;
  try {
    const value = await load();
    if (token === generation.current) apply(value);
  } catch {
    if (token === generation.current) failed();
  } finally {
    if (token === generation.current) finished();
  }
}
