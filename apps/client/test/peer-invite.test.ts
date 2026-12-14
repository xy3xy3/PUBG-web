import assert from 'node:assert/strict'
import test from 'node:test'
import {inviteCode,peerInviteCode} from '../src/roomInvite.js'

test('hosted invites are case-sensitive and do not go to the dedicated server route',()=>{
  const secret='AbCd_12-xyYz0123'
  assert.equal(peerInviteCode(secret),secret)
  assert.equal(peerInviteCode('https://example.test/rift#peer='+secret),secret)
  assert.equal(peerInviteCode('#peer='+secret+'&extra=ignored'),secret)
  assert.equal(inviteCode(secret),'')
  assert.equal(inviteCode('#peer='+secret),'')
  assert.equal(peerInviteCode('#join=abc123'),'')
  assert.equal(inviteCode('https://example.test/rift#join=abc123'),'ABC123')
})

test('hosted codes do not contain path, markup, URL or script characters',()=>{
  for(const s of ['x','<img src=x onerror=1>','javascript:foo','#peer=javascript%3Aalert(0)','https://bad.example/#peer=../../other','#peer=AbCd%201234567890'])assert.equal(peerInviteCode(s),'')
})
