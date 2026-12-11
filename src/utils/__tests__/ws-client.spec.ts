import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { classifyWsMessage, isWsBroadcast } from '../ws-client'

describe('classifyWsMessage', () => {
    it('recognises an API response by its pending request, under any prefix', () => {
        expect(classifyWsMessage('api/user/me', true)).toBe('api')
        expect(classifyWsMessage('v1/user/me', true)).toBe('api')
        expect(classifyWsMessage('api/user/me', false)).toBe('unknown')
    })

    it('keeps service and broadcast events apart from API responses', () => {
        expect(classifyWsMessage('service:error', true)).toBe('service-error')
        expect(classifyWsMessage('service:error', false)).toBe('service-error')
        expect(classifyWsMessage('service:pong', false)).toBe('service')
        expect(classifyWsMessage('service:pong', true)).toBe('service')
        expect(classifyWsMessage('broadcast:admin_user_online_remove', false)).toBe('broadcast')
        expect(classifyWsMessage('broadcast:x', true)).toBe('broadcast')
    })
})

describe('isWsBroadcast', () => {
    it('tells a broadcast from a reply envelope', () => {
        expect(isWsBroadcast({ event: 'broadcast:chat_message', status: 200, payload: {} })).toBe(
            true,
        )
        const reply = { event: 'api/support/support_chat', id: 'r1', status: '200', timestamp: 1 }
        expect(isWsBroadcast({ ...reply, data: {}, error: null } as never)).toBe(false)
        expect(
            isWsBroadcast({
                event: 'service:connection_established',
                status: '200',
                timestamp: 1,
                data: null,
                error: null,
            } as never),
        ).toBe(false)
    })
})

describe('the ws-client module', () => {
    it.each(['index.ts', 'envelope.ts'])('%s imports nothing but its sibling', (file) => {
        const source = readFileSync(new URL(`../ws-client/${file}`, import.meta.url), 'utf8')
        const imports = [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1])
        expect(imports.every((name) => name === './envelope.js')).toBe(true)
    })
})
