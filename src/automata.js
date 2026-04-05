// automata.js — Finite Automata

const EPSILON = null;
let stateId = 0;

// ===== NFA State =====
class NFAState {
  constructor() { this.id = stateId++; this.transitions = new Map(); this.isAccept = false; }
  addTransition(symbol, state) {
    if (!this.transitions.has(symbol)) this.transitions.set(symbol, new Set());
    this.transitions.get(symbol).add(state);
  }
}

// ===== NFA =====
export class NFA {
  constructor(start, accept) { this.start = start; this.accept = accept; this.accept.isAccept = true; }

  // Simulate NFA: returns true if string is accepted
  test(input) {
    let current = this._epsilonClosure(new Set([this.start]));
    for (const ch of input) {
      const next = new Set();
      for (const state of current) {
        const targets = state.transitions.get(ch);
        if (targets) for (const t of targets) next.add(t);
      }
      current = this._epsilonClosure(next);
    }
    for (const state of current) if (state.isAccept) return true;
    return false;
  }

  _epsilonClosure(states) {
    const closure = new Set(states);
    const stack = [...states];
    while (stack.length) {
      const state = stack.pop();
      const epsilonTargets = state.transitions.get(EPSILON);
      if (epsilonTargets) {
        for (const t of epsilonTargets) {
          if (!closure.has(t)) { closure.add(t); stack.push(t); }
        }
      }
    }
    return closure;
  }

  // Convert to DFA
  toDFA() {
    const startClosure = this._epsilonClosure(new Set([this.start]));
    const alphabet = this._getAlphabet();
    
    const stateMap = new Map(); // key: sorted ids string -> DFAState
    const queue = [startClosure];
    const key = (s) => [...s].map(x => x.id).sort().join(',');
    
    const dfaStates = new Map();
    const dfaStart = key(startClosure);
    dfaStates.set(dfaStart, { transitions: {}, isAccept: [...startClosure].some(s => s.isAccept) });
    
    while (queue.length) {
      const current = queue.shift();
      const currentKey = key(current);
      
      for (const sym of alphabet) {
        const next = new Set();
        for (const state of current) {
          const targets = state.transitions.get(sym);
          if (targets) for (const t of targets) next.add(t);
        }
        const nextClosure = this._epsilonClosure(next);
        if (nextClosure.size === 0) continue;
        
        const nextKey = key(nextClosure);
        dfaStates.get(currentKey).transitions[sym] = nextKey;
        
        if (!dfaStates.has(nextKey)) {
          dfaStates.set(nextKey, { transitions: {}, isAccept: [...nextClosure].some(s => s.isAccept) });
          queue.push(nextClosure);
        }
      }
    }
    
    return new DFA(dfaStart, dfaStates);
  }

  _getAlphabet() {
    const alphabet = new Set();
    const visited = new Set();
    const stack = [this.start];
    while (stack.length) {
      const state = stack.pop();
      if (visited.has(state)) continue;
      visited.add(state);
      for (const [sym, targets] of state.transitions) {
        if (sym !== EPSILON) alphabet.add(sym);
        for (const t of targets) stack.push(t);
      }
    }
    return alphabet;
  }
}

// ===== DFA =====
export class DFA {
  constructor(start, states) { this.start = start; this.states = states; }

  test(input) {
    let current = this.start;
    for (const ch of input) {
      const state = this.states.get(current);
      if (!state || !state.transitions[ch]) return false;
      current = state.transitions[ch];
    }
    return this.states.get(current)?.isAccept ?? false;
  }
}

// ===== Thompson's Construction =====
export function charNFA(c) {
  const s = new NFAState(), e = new NFAState();
  s.addTransition(c, e);
  return new NFA(s, e);
}

export function concatNFA(a, b) {
  a.accept.isAccept = false;
  a.accept.addTransition(EPSILON, b.start);
  return new NFA(a.start, b.accept);
}

export function unionNFA(a, b) {
  const s = new NFAState(), e = new NFAState();
  s.addTransition(EPSILON, a.start);
  s.addTransition(EPSILON, b.start);
  a.accept.isAccept = false;
  a.accept.addTransition(EPSILON, e);
  b.accept.isAccept = false;
  b.accept.addTransition(EPSILON, e);
  return new NFA(s, e);
}

export function starNFA(a) {
  const s = new NFAState(), e = new NFAState();
  s.addTransition(EPSILON, a.start);
  s.addTransition(EPSILON, e);
  a.accept.isAccept = false;
  a.accept.addTransition(EPSILON, a.start);
  a.accept.addTransition(EPSILON, e);
  return new NFA(s, e);
}

export function plusNFA(a) {
  const s = new NFAState(), e = new NFAState();
  s.addTransition(EPSILON, a.start);
  a.accept.isAccept = false;
  a.accept.addTransition(EPSILON, a.start);
  a.accept.addTransition(EPSILON, e);
  return new NFA(s, e);
}

export function optionalNFA(a) {
  const s = new NFAState(), e = new NFAState();
  s.addTransition(EPSILON, a.start);
  s.addTransition(EPSILON, e);
  a.accept.isAccept = false;
  a.accept.addTransition(EPSILON, e);
  return new NFA(s, e);
}

// ===== Simple Regex Compiler =====
// Supports: literal chars, |, *, +, ?, concatenation, ()
export function compileRegex(pattern) {
  let pos = 0;
  
  function parseExpr() {
    let left = parseTerm();
    while (pos < pattern.length && pattern[pos] === '|') {
      pos++; // skip |
      left = unionNFA(left, parseTerm());
    }
    return left;
  }
  
  function parseTerm() {
    let result = null;
    while (pos < pattern.length && pattern[pos] !== ')' && pattern[pos] !== '|') {
      let atom = parseAtom();
      // Quantifiers
      if (pos < pattern.length && pattern[pos] === '*') { atom = starNFA(atom); pos++; }
      else if (pos < pattern.length && pattern[pos] === '+') { atom = plusNFA(atom); pos++; }
      else if (pos < pattern.length && pattern[pos] === '?') { atom = optionalNFA(atom); pos++; }
      
      result = result ? concatNFA(result, atom) : atom;
    }
    if (!result) { const s = new NFAState(), e = new NFAState(); s.addTransition(EPSILON, e); return new NFA(s, e); }
    return result;
  }
  
  function parseAtom() {
    if (pattern[pos] === '(') {
      pos++; // skip (
      const expr = parseExpr();
      pos++; // skip )
      return expr;
    }
    if (pattern[pos] === '.') { pos++; return dotNFA(); }
    return charNFA(pattern[pos++]);
  }
  
  return parseExpr();
}

function dotNFA() {
  // Match any single character — we approximate with common chars
  const s = new NFAState(), e = new NFAState();
  for (let i = 32; i <= 126; i++) s.addTransition(String.fromCharCode(i), e);
  return new NFA(s, e);
}
