import test from 'node:test';
import assert from 'node:assert/strict';
import { extractInteractionText, redactPersonalData } from './GeminiIA.js';

test('redacts email addresses and phone numbers before AI prompts', () => {
  const result = redactPersonalData('Contact alice@example.com ou au +33 6 12 34 56 78.');
  assert.equal(result.includes('alice@example.com'), false);
  assert.equal(result.includes('+33 6 12 34 56 78'), false);
  assert.match(result, /\[EMAIL MASQUÉ\]/);
  assert.match(result, /\[TÉLÉPHONE MASQUÉ\]/);
});

test('leaves ordinary ticket text intact', () => {
  assert.equal(redactPersonalData('Le logiciel affiche une erreur au démarrage.'), 'Le logiciel affiche une erreur au démarrage.');
});

test('reads text from completed Interactions API model output steps', () => {
  const result = extractInteractionText({
    status: 'completed',
    steps: [
      { type: 'tool_call', content: [{ type: 'text', text: 'ignore' }] },
      { type: 'model_output', content: [{ type: 'text', text: 'Bonjour' }, { type: 'text', text: ' !' }] }
    ]
  });
  assert.equal(result, 'Bonjour !');
});

test('reports failed or empty Interactions API responses', () => {
  assert.throws(
    () => extractInteractionText({ status: 'failed', errors: [{ message: 'Modèle indisponible' }] }),
    /Modèle indisponible/
  );
  assert.throws(() => extractInteractionText({ status: 'completed', steps: [] }), /réponse vide/);
});
