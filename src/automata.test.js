import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NFA, DFA, charNFA, concatNFA, unionNFA, starNFA, plusNFA, optionalNFA, compileRegex } from './automata.js';

describe('Thompson Construction', () => {
  it('single char', () => { const nfa = charNFA('a'); assert.ok(nfa.test('a')); assert.ok(!nfa.test('b')); assert.ok(!nfa.test('')); });
  it('concat', () => { const nfa = concatNFA(charNFA('a'), charNFA('b')); assert.ok(nfa.test('ab')); assert.ok(!nfa.test('a')); assert.ok(!nfa.test('ba')); });
  it('union', () => { const nfa = unionNFA(charNFA('a'), charNFA('b')); assert.ok(nfa.test('a')); assert.ok(nfa.test('b')); assert.ok(!nfa.test('c')); });
  it('star', () => { const nfa = starNFA(charNFA('a')); assert.ok(nfa.test('')); assert.ok(nfa.test('a')); assert.ok(nfa.test('aaa')); assert.ok(!nfa.test('b')); });
  it('plus', () => { const nfa = plusNFA(charNFA('a')); assert.ok(!nfa.test('')); assert.ok(nfa.test('a')); assert.ok(nfa.test('aaa')); });
  it('optional', () => { const nfa = optionalNFA(charNFA('a')); assert.ok(nfa.test('')); assert.ok(nfa.test('a')); assert.ok(!nfa.test('aa')); });
});

describe('NFA to DFA', () => {
  it('converts and matches', () => {
    const nfa = concatNFA(charNFA('a'), starNFA(charNFA('b')));
    const dfa = nfa.toDFA();
    assert.ok(dfa.test('a'));
    assert.ok(dfa.test('ab'));
    assert.ok(dfa.test('abbb'));
    assert.ok(!dfa.test(''));
    assert.ok(!dfa.test('b'));
  });
  it('union DFA', () => {
    const nfa = unionNFA(charNFA('a'), charNFA('b'));
    const dfa = nfa.toDFA();
    assert.ok(dfa.test('a'));
    assert.ok(dfa.test('b'));
    assert.ok(!dfa.test('c'));
  });
});

describe('compileRegex', () => {
  it('literal', () => { const r = compileRegex('abc'); assert.ok(r.test('abc')); assert.ok(!r.test('ab')); });
  it('star', () => { const r = compileRegex('a*'); assert.ok(r.test('')); assert.ok(r.test('aaa')); });
  it('plus', () => { const r = compileRegex('a+'); assert.ok(!r.test('')); assert.ok(r.test('a')); });
  it('optional', () => { const r = compileRegex('ab?c'); assert.ok(r.test('ac')); assert.ok(r.test('abc')); });
  it('union', () => { const r = compileRegex('a|b'); assert.ok(r.test('a')); assert.ok(r.test('b')); });
  it('groups', () => { const r = compileRegex('(ab)+'); assert.ok(r.test('ab')); assert.ok(r.test('abab')); assert.ok(!r.test('a')); });
  it('complex: (a|b)*c', () => { const r = compileRegex('(a|b)*c'); assert.ok(r.test('c')); assert.ok(r.test('ac')); assert.ok(r.test('abc')); assert.ok(r.test('ababc')); assert.ok(!r.test('ab')); });
  it('dot', () => { const r = compileRegex('a.c'); assert.ok(r.test('abc')); assert.ok(r.test('axc')); assert.ok(!r.test('ac')); });
});

describe('Complex patterns', () => {
  it('email-like: .+@.+', () => {
    const r = compileRegex('.+@.+');
    assert.ok(r.test('a@b'));
    assert.ok(r.test('user@host'));
    assert.ok(!r.test('@'));
    assert.ok(!r.test('noat'));
  });
  it('(0|1)* binary strings', () => {
    const r = compileRegex('(0|1)*');
    assert.ok(r.test(''));
    assert.ok(r.test('0'));
    assert.ok(r.test('10110'));
    assert.ok(!r.test('2'));
  });
});
