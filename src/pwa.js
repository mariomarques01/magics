// Jogo instalável pelo navegador: convite de instalação, uso sem internet e atualização.
import { kind } from './platform.js';

const web = kind === 'web' && !!globalThis.window;
export const installed = web && (navigator.standalone === true || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches);
// o iPhone não oferece convite: o jogador instala pelo menu Compartilhar
const ios = web && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
let invite = null, waiting = null;

export const canInstall = () => !installed && (!!invite || ios);
export async function install(guide) { // guide: mostra o passo a passo do iPhone
  if (!invite) { if (ios) guide(); return; }
  const i = invite; invite = null; await i.prompt(); // cada convite só vale uma vez
}
// Troca de versão: recarrega a página, então só deve ser chamada fora de uma partida.
export function update() {
  if (!waiting) return; const w = waiting; waiting = null;
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('atualizar');
}
// changed: o convite apareceu ou sumiu; ready: há versão nova esperando; back: botão voltar do Android (true se foi usado)
export function begin({ changed, ready, back }) {
  if (!web) return;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; changed(); });
  addEventListener('appinstalled', () => { invite = null; changed(); });
  if (installed) {
    navigator.storage?.persist?.().catch(() => {}); // pede ao sistema para não apagar o progresso
    // no aplicativo, voltar fecha a janela ou a pausa em vez de sair no meio da partida
    const arm = () => { if (history.state !== 'magics') history.pushState('magics', ''); };
    addEventListener('pointerdown', arm); addEventListener('popstate', () => { if (back()) arm(); });
  }
  if (!import.meta.env.PROD || !navigator.serviceWorker) return;
  const start = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      const found = () => { if (reg.waiting && navigator.serviceWorker.controller) { waiting = reg.waiting; ready(); } };
      found(); reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') found(); }); });
      // o aplicativo pode ficar dias aberto em segundo plano
      let last = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 36e5) { last = Date.now(); reg.update().catch(() => {}); } });
    } catch (e) { console.warn('sem modo offline:', e?.message); }
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
}
