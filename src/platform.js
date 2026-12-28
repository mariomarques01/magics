// Diferenças entre navegador, Android, iPhone e Steam. O resto do jogo não sabe onde está rodando.
import { SITE } from './config.js';

const C = globalThis.window?.Capacitor, desk = globalThis.window?.magicsDesktop ?? null;
export const kind = C?.isNativePlatform?.() ? C.getPlatform() : desk ? 'steam' : 'web'; // 'android' | 'ios' | 'steam' | 'web'
export const mobile = kind === 'android' || kind === 'ios';
const KEY = 'magics.v1';
let H = null, P = null, ready = false; // ready: só grava a cópia depois de ler a que existia

// back: botão voltar do Android; restore: recebe a cópia do progresso guardada fora do navegador interno
export async function begin({ back, restore }) {
  try {
    if (mobile) {
      const [{ App }, { Preferences }, { SplashScreen }, haptics] = await Promise.all([import('@capacitor/app'), import('@capacitor/preferences'), import('@capacitor/splash-screen'), import('@capacitor/haptics')]);
      H = haptics; P = Preferences; App.addListener('backButton', () => { if (!back()) App.minimizeApp(); });
      const { value } = await P.get({ key: KEY }); if (value) restore(JSON.parse(value)); SplashScreen.hide();
    } else if (desk) { const s = await desk.load(); if (s) restore(JSON.parse(s)); }
  } catch (e) { console.warn('plataforma:', e?.message); }
  ready = true;
}
// O sistema pode limpar o armazenamento da página; esta cópia não some (e o Steam Cloud a sincroniza).
let timer; export function backup(save) {
  if (!ready || (!P && !desk)) return; clearTimeout(timer);
  timer = setTimeout(() => { const t = JSON.stringify(save); if (P) P.set({ key: KEY, value: t }); else desk.save(t); }, 400);
}
export function buzz(strong) { if (H) H.Haptics.impact({ style: strong ? H.ImpactStyle.Heavy : H.ImpactStyle.Light }).catch(() => {}); }
export const achieve = (ids) => { if (desk && ids.length) desk.achieve(ids); };
export const siteUrl = () => (kind === 'web' ? location.origin + location.pathname : SITE);
export async function share(text) { // true se o sistema cuidou do compartilhamento
  try {
    if (mobile) { const { Share } = await import('@capacitor/share'); await Share.share({ text, url: siteUrl() }); return true; }
    if (kind === 'web' && navigator.share) { await navigator.share({ text, url: siteUrl() }); return true; }
  } catch { return true; /* cancelado */ }
  return false;
}
export const quit = () => desk?.quit();
export const fullscreen = () => (desk ? desk.fullscreen() : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
