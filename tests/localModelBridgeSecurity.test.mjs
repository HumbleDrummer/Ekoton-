import assert from 'node:assert/strict';
import { LocalModelBridge } from '../src/ai/localModelBridge.js';

const bridge = new LocalModelBridge();

assert.equal(bridge.setEndpoint('ollama', 'http://localhost:11434'), true);
assert.equal(bridge.ollamaEndpoint, 'http://localhost:11434');

for (const endpoint of [
  'https://attacker.example',
  'http://localhost:11435',
  'http://localhost:11434/api/chat',
  'http://user@localhost:11434',
  'http://127.0.0.1:1234'
]) {
  assert.equal(bridge.setEndpoint('ollama', endpoint), false, `${endpoint} must be rejected`);
}

assert.equal(bridge.ollamaEndpoint, 'http://localhost:11434');
assert.equal(bridge.setEndpoint('lmstudio', 'http://[::1]:1234'), true);
assert.equal(bridge.lmstudioEndpoint, 'http://[::1]:1234');
assert.equal(bridge.setEndpoint('unknown', 'http://localhost:1234'), false);

console.log('Local model endpoint security tests passed.');
