/* rende.finanças - cofre local da chave Gemini (por aparelho) e leitura de PDF/imagem.
   A chave fica cifrada com AES-GCM; a chave de cifragem vem de um PIN local (PBKDF2). */
(() => {
  const LS = 'rende.gemini.v1';
  const MODEL = 'gemini-2.5-flash';
  let memKey = null;

  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const mask = k => '•••• ' + k.slice(-4);
  const stored = () => JSON.parse(localStorage.getItem(LS) || 'null');
  const $gk = id => document.getElementById(id);

  async function deriveKey(pin, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function saveKey(apiKey, pin) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const k = await deriveKey(pin, salt);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(apiKey));
    localStorage.setItem(LS, JSON.stringify({ s: b64(salt), i: b64(iv), c: b64(ct), m: mask(apiKey) }));
    memKey = apiKey;
  }
  async function unlock(pin) {
    const d = stored(); if (!d) return false;
    try {
      const k = await deriveKey(pin, unb64(d.s));
      memKey = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(d.i) }, k, unb64(d.c)));
      return true;
    } catch (e) { return false; }
  }

  /* ---------- diálogo de configuração ---------- */
  const style = document.createElement('style');
  style.textContent = `
    #gk-btn{position:fixed;left:12px;bottom:12px;z-index:25;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid #465942;background:#FAF7F2;color:#465942;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
    #gk{border:1px solid #DDD5C6;border-radius:16px;padding:18px;max-width:420px;width:calc(100% - 32px);background:#FAF7F2;color:#2B2A26;font:15px Inter,system-ui,sans-serif}
    #gk::backdrop{background:rgba(43,42,38,.35)}
    #gk h2{font-size:18px;margin:0 0 6px;color:#465942}
    #gk p{margin:0 0 10px;color:#6B665C;font-size:14px}
    #gk input{width:100%;min-height:44px;padding:0 10px;border:1px solid #DDD5C6;border-radius:10px;font-size:16px;margin:4px 0 10px;background:#fff}
    #gk .row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
    #gk button{min-height:44px;padding:0 16px;border-radius:10px;border:1px solid #465942;background:#465942;color:#FAF7F2;font:600 14px Inter,system-ui,sans-serif;cursor:pointer}
    #gk button.ghost{background:transparent;color:#465942}
    #gk .err{color:#A64B2A;font-size:13px;min-height:18px}
    #gk-btn:focus-visible,#gk button:focus-visible,#gk input:focus-visible{outline:3px solid #A64B2A;outline-offset:2px}`;
  document.head.appendChild(style);

  const btn = document.createElement('button');
  btn.id = 'gk-btn'; btn.type = 'button'; btn.textContent = 'Chave Gemini';
  document.body.appendChild(btn);

  const dlg = document.createElement('dialog');
  dlg.id = 'gk'; dlg.setAttribute('aria-labelledby', 'gk-t');
  dlg.innerHTML = `<h2 id="gk-t">Chave Gemini deste aparelho</h2>
    <p id="gk-info"></p>
    <form id="gk-f" method="dialog" autocomplete="off">
      <div id="gk-key"></div>
      <label style="font-size:13px;color:#6B665C">PIN deste aparelho (mín. 6 dígitos)</label>
      <input id="gk-pin" type="password" inputmode="numeric" minlength="6" autocomplete="new-password">
      <div class="err" id="gk-err" role="alert"></div>
      <div class="row" id="gk-act"></div>
    </form>`;
  document.body.appendChild(dlg);

  function render() {
    const d = stored();
    $gk('gk-err').textContent = '';
    $gk('gk-pin').value = '';
    if (!d) {
      $gk('gk-info').textContent = 'Cole sua chave do Google AI Studio. Ela fica só neste aparelho, cifrada com o PIN que você escolher.';
      $gk('gk-key').innerHTML = '<label style="font-size:13px;color:#6B665C">Chave da API</label><input id="gk-k" type="password" autocomplete="off" spellcheck="false">';
      $gk('gk-act').innerHTML = '<button type="button" class="ghost" data-close>Cancelar</button><button type="button" id="gk-save">Salvar neste aparelho</button>';
    } else if (!memKey) {
      $gk('gk-info').textContent = `Chave salva: ${d.m}. Digite o PIN para usar neste aparelho.`;
      $gk('gk-key').innerHTML = '';
      $gk('gk-act').innerHTML = '<button type="button" class="ghost" id="gk-forget">Esquecer chave</button><button type="button" id="gk-unlock">Desbloquear</button>';
    } else {
      $gk('gk-info').textContent = `Chave ativa neste aparelho: ${d.m}.`;
      $gk('gk-key').innerHTML = '';
      $gk('gk-act').innerHTML = '<button type="button" class="ghost" id="gk-forget">Esquecer chave</button><button type="button" data-close>Fechar</button>';
    }
  }

  btn.addEventListener('click', () => { render(); dlg.showModal(); });
  dlg.addEventListener('click', async e => {
    if (e.target.hasAttribute('data-close')) { dlg.close(); return; }
    if (e.target.id === 'gk-forget') { localStorage.removeItem(LS); memKey = null; render(); return; }
    const pin = $gk('gk-pin').value;
    if (e.target.id === 'gk-save') {
      const k = ($gk('gk-k').value || '').trim();
      if (k.length < 20) { $gk('gk-err').textContent = 'A chave parece incompleta.'; return; }
      if (pin.length < 6) { $gk('gk-err').textContent = 'Use um PIN de pelo menos 6 dígitos.'; return; }
      await saveKey(k, pin); render(); dlg.close(); toast('Chave salva neste aparelho'); return;
    }
    if (e.target.id === 'gk-unlock') {
      if (await unlock(pin)) { render(); dlg.close(); toast('Chave desbloqueada'); }
      else $gk('gk-err').textContent = 'PIN incorreto.';
    }
  });

  /* ---------- leitura de PDF e imagem com Gemini 2.5 Flash ---------- */
  const PROMPT = `Você lê extratos e rascunhos financeiros em português do Brasil.
Extraia cada movimentação e responda SOMENTE com um array JSON. Cada item:
{"kind":"D" para saída ou "R" para entrada, "data":"AAAA-MM-DD" ou "" se ilegível,
 "valor": número positivo ou 0 se ilegível, "descricao": texto curto, "conta": cartão ou banco ou "",
 "tipo": "Fixa" (parcela ou valor que não muda), "Prevista" (conta variável como luz, água ou mercado), "Avulsa" (gasto esporádico) ou "" se não der para saber}.
Não invente valores nem datas. Se algo não estiver legível, deixe vazio.`;

  function fileB64(f) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(',')[1]);
      r.onerror = rej; r.readAsDataURL(f);
    });
  }
  async function geminiRead(parts) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': memKey },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } })
    });
    if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? 'chave inválida ou sem permissão' : 'erro ' + r.status);
    const j = await r.json();
    return JSON.parse(j.candidates[0].content.parts[0].text);
  }
  async function readFile(f) {
    const data = await fileB64(f);
    const mime = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : 'image/jpeg');
    const out = await geminiRead([{ text: PROMPT }, { inline_data: { mime_type: mime, data } }]);
    const list = Array.isArray(out) ? out : (out.lancamentos || []);
    let n = 0;
    list.forEach(x => {
      const p = newPending({
        src: f.name,
        kind: x.kind === 'R' ? 'R' : x.kind === 'D' ? 'D' : '',
        data: /^\d{4}-\d{2}-\d{2}$/.test(x.data || '') ? x.data : '',
        valor: Math.abs(Number(x.valor) || 0),
        item: x.descricao || '',
        recurso: x.conta || '',
        tipo: ['Fixa', 'Prevista', 'Avulsa'].includes(x.tipo) ? x.tipo : '',
        user: inferUser((x.descricao || '') + ' ' + (x.conta || ''))
      });
      S.pending.push(p); tryComplete(p); n++;
    });
    rebuildRange(); drawAll();
    toast(`${n} lançamento(s) lido(s) de ${f.name}. Confira em Pendentes.`);
  }

  // Substitui o recebimento de arquivos: PDF e imagem vão para o Gemini; CSV segue local.
  const baseAdd = addPendingFiles;
  addPendingFiles = async function (files) {
    const rest = [];
    for (const f of files) {
      if (/\.(pdf|png|jpe?g|webp)$/i.test(f.name)) {
        if (!memKey) {
          toast('Desbloqueie sua chave Gemini em "Chave Gemini" para ler este arquivo.');
          render(); dlg.showModal(); continue;
        }
        try { await readFile(f); }
        catch (e) { toast(`Não li ${f.name}: ${e.message}`); }
      } else rest.push(f);
    }
    if (rest.length) return baseAdd(rest);
    rebuildRange(); drawAll();
  };

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
