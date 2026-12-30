// Funções de servidor. Exigem o plano Blaze; maxInstances é o freio contra uso (e gasto) fora do normal.
import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { check, nameOf } from './regras.js';

initializeApp(); const db = getFirestore();
const LIMITS = { region: 'southamerica-east1', maxInstances: 3, memory: '256MiB', timeoutSeconds: 30 };
const who = (req) => { if (!req.auth) throw new HttpsError('unauthenticated', 'entre primeiro'); return req.auth.uid; };
const tag = (uid) => createHash('sha256').update('placar:' + uid).digest('hex').slice(0, 24); // o ranking público não mostra o uid
const scoreOf = (day, uid) => db.doc(`days/${day}/scores/${tag(uid)}`);

// Recebe { day, moves }, refaz a partida e grava a pontuação que ELA deu (nunca a que o jogo afirma).
export const placar = onCall(LIMITS, async (req) => {
  const uid = who(req), { day, moves: text } = req.data ?? {}; let moves;
  if (typeof text !== 'string' || text.length > 4000) throw new HttpsError('invalid-argument', 'formato inválido');
  try { moves = JSON.parse(text); } catch { throw new HttpsError('invalid-argument', 'formato inválido'); }
  const r = check({ day, moves }); if (r.error) throw new HttpsError('invalid-argument', r.error);
  const name = nameOf(uid), play = db.doc(`plays/${uid}_${day}`);
  await db.runTransaction(async (t) => { // só grava se for recorde
    const old = await t.get(play); if (old.exists && old.data().score >= r.score) return;
    t.set(play, { uid, day, score: r.score, moves: text, at: FieldValue.serverTimestamp() }); t.set(scoreOf(day, uid), { name, score: r.score });
  });
  return { name, score: r.score };
});

// Apaga o próprio jogador: progresso, pontuações, compras e, por último, a conta (se algo falhar antes, dá para repetir).
export const apagarConta = onCall(LIMITS, async (req) => {
  const uid = who(req), w = db.bulkWriter(), [plays, buys] = await Promise.all(['plays', 'purchases'].map((c) => db.collection(c).where('uid', '==', uid).get()));
  const gone = [w.delete(db.doc(`progress/${uid}`)), ...plays.docs.flatMap((d) => [w.delete(scoreOf(d.data().day, uid)), w.delete(d.ref)]), ...buys.docs.map((d) => w.delete(d.ref))];
  await Promise.all([w.close(), ...gone]); await getAuth().deleteUser(uid);
  return { ok: true };
});
