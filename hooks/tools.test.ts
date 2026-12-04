import { expect, test } from 'claude-code/testing'

const text = (r: unknown) => String((r as { result?: unknown; deny?: unknown }).result ?? (r as { deny?: unknown }).deny)

test('an agent lists the board, ticks an item off and brings it back', async ($, on) => {
  // the test host has no clock, files or session: answer them from memory
  const files = new Map<string, string>([['/home/.claude/sessions/s1.json', JSON.stringify({ sessionId: 's1' })]])
  const store = new Map<string, unknown>()
  let now = 1000
  const any = on as unknown as (event: string, hook: ($: unknown, e: any) => unknown) => void
  any('clock.now', () => ({ value: now++ }))
  any('env.get', () => ({ value: '/home' }))
  any('session.id', () => ({ value: 's1' }))
  any('session.root', () => ({ value: '/p' }))
  any('fs.read', (_, e) => { if (!files.has(e.path)) throw new Error('ENOENT'); return { value: files.get(e.path) } })
  any('fs.write', (_, e) => { files.set(e.path, e.text); return { value: undefined } })
  any('fs.list', (_, e) => ({ value: [...files.keys()].filter(k => k.startsWith(`${e.path}/`)).map(k => ({ name: k.slice(e.path.length + 1) })) }))
  any('store.get', (_, e) => ({ value: store.get(e.key) }))
  any('store.set', (_, e) => { store.set(e.key, e.value); return { value: undefined } })
  any('ui.status', () => ({ value: undefined }))
  any('ui.toast', () => ({ value: undefined }))
  const added = text(await $.tool.call({ tool: 'mcp__agent-todos__human_todo', title: 'Grant Screen Recording', priority: 1 }))
  const id = added.match(/\((human:\d+)\)/)?.[1] ?? ''
  expect(id).not.toBe('')
  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_list' }))).toContain('Grant Screen Recording')

  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_update', id, priority: 0, title: 'Grant both permissions' }))).toContain('P0')
  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_list' }))).toContain('P0 | pending | Grant both permissions')

  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_update', id, status: 'done' }))).toContain('ticked off')
  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_list' }))).toBe('The board has no open items.')
  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_update', id, status: 'done' }))).toContain('No open item')

  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_update', id, status: 'open' }))).toContain('Back on the board')
  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_update', id, status: 'removed' }))).toContain('removed')
  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_list' }))).toBe('The board has no open items.')
  expect(text(await $.tool.call({ tool: 'mcp__agent-todos__todo_update', id: 'nope', status: 'done' }))).toContain('No open item')
})
