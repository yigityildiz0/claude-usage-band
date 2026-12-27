// Compaction: the Compact button, and every compaction heard.
//
// The band never starts one by itself: Claude compacts a conversation at its own threshold (chosen in the Claude app's
// context panel), and the band says where that is (ciz/tuval.ts). A compaction is shown while it runs and noted with
// what it came to; nothing of it is changed.
//
// A subagent's context is its own: Claude compacts it at the same window, and a mod can hear that (`session.compact`
// with an `agentId`). The band counts those and leaves them alone.
import type { EngineInterface, SessionCompactInput, SessionCompactResult } from 'claude-code'

import type { CompactedBy } from '../types'
import { debug, isReplying, messageOf, proc, readCompacting, touch, updateCompacting, updateCompactions } from './durum'
import { stringsOf } from './dil'
import { forgetBreakdown, refresh } from './okuma'

let isCompactingLocal = false

async function setCompacting($: EngineInterface, value: boolean): Promise<void> {
  isCompactingLocal = value
  try {
    if ((await readCompacting($)) !== value) await updateCompacting($, () => value)
  } catch {
    // state update failure never leaks the lock
  }
}

type Heard = Pick<SessionCompactInput, 'trigger' | 'agentId'>
/** What was seen as one began: whether it was already shown as running (the button's). */
export type Began = { wasRunning: boolean }

// `precompute` installs nothing: its summary is only kept for the next one
const isHeard = (e: Heard): boolean => proc.isOwner && e.trigger !== 'precompute'

export async function compactionBegins($: EngineInterface, e: Heard): Promise<Began> {
  const began = { wasRunning: isCompactingLocal }
  if (isHeard(e) && e.agentId === undefined && !began.wasRunning) await setCompacting($, true)
  return began
}

/** `result`: none when it failed. */
export async function compactionEnds($: EngineInterface, e: Heard, began: Began, result: SessionCompactResult | undefined): Promise<void> {
  if (!isHeard(e)) return
  const done = result && result.skip === undefined ? result : undefined
  if (e.agentId !== undefined) {
    if (done) await updateCompactions($, was => ({ ...was, agents: was.agents + 1 }))
    return
  }
  if (done) {
    const by: CompactedBy = e.trigger === 'auto' ? 'claude' : e.trigger === 'manual' ? 'elle' : 'mod'
    await noteCompacted($, by, done.tokensBefore, done.tokensAfter)
  }
  // the next tick reads the context afresh, however long the chat was idle
  forgetBreakdown()
  touch(await $.clock.now())
  if (!began.wasRunning) await setCompacting($, false)
}

async function noteCompacted($: EngineInterface, by: CompactedBy, before?: number, after?: number): Promise<void> {
  try {
    const at = await $.clock.now()
    const size = (n: number | undefined) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined)
    await updateCompactions($, was => ({ ...was, last: { at, by, ...(size(before) ? { before: size(before)! } : {}), ...(size(after) ? { after: size(after)! } : {}) } }))
  } catch (error) {
    // the compaction stands whatever the note of it comes to
    debug($, `sıkıştırma kaydı: ${messageOf(error)}`)
  }
}

/** The Compact button: the person's own press. */
export function compactNow($: EngineInterface): void {
  if (isCompactingLocal) return
  isCompactingLocal = true
  // compacting takes longer than a press or a hook may run, so a timer starts it
  $.clock.after(0, async () => {
    await setCompacting($, true)
    try {
      await $.command.run({ command: 'compact' })
      await refresh($)
    } catch (error) {
      const t = stringsOf(proc.lang)
      // said in the band's words; the engine's own goes to the debug log
      $.ui.toast(isReplying() ? t.compactBusyToast : t.compactFailedToast)
      debug($, `sıkıştırma başlatılamadı: ${messageOf(error)}`)
    } finally {
      await setCompacting($, false)
    }
  })
}

/** A fresh start of the mod in this chat: nothing runs, whatever the last draw said. */
export async function resetCompacting($: EngineInterface): Promise<void> {
  await setCompacting($, false)
}
