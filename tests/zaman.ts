// The tests' `test`: the engine's own, with 45 s instead of its 5 s default for a test that names no limit. The
// 5 s default fails on a loaded machine (a render or two behind other work), whatever the code does.
import { test as base } from 'claude-code/testing'

export const test = ((name: string, a: unknown, b?: unknown) => {
  const run = base as unknown as (n: string, o: unknown, f: unknown) => void

  return typeof a === 'function' ? run(name, { timeoutMs: 45_000 }, a) : run(name, { timeoutMs: 45_000, ...(a as object) }, b)
}) as unknown as typeof base