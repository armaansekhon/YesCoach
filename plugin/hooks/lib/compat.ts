// A call an older Claude Code lacks throws a TypeError where it is made, before
// any `.catch`. attempt() runs it and answers undefined for that, or any failure.
export async function attempt<T>(call: () => Promise<T>): Promise<T | undefined> {
  try {
    return await call()
  } catch {
    return undefined
  }
}
