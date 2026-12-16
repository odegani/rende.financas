# rende.finanças · Feijão com arroz

Aplicativo de organização financeira do casal, feito como PWA (instala no celular) e empacotado como APK para Android.

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | Interface (cabeçalho, anexos, pendências e Sankey) |
| `app.js` | Cofre local da chave Gemini (por aparelho) e leitura de PDF e imagem com `gemini-2.5-flash` |
| `manifest.webmanifest` | Nome, ícones e cores do app instalado |
| `sw.js` | Service worker: funciona offline para o app; chamadas de API nunca são cacheadas |
| `icons/` | Ícones 192 e 512 px |
| `.well-known/assetlinks.json` | Vincula o site ao APK (remove a barra de endereço no Android) |

## 1. Subir no GitHub

Use um repositório **privado**.

```bash
cd rende-financas
git init
git add .
git commit -m "rende.finanças: versão inicial"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/rende-financas.git
git push -u origin main
```

O `.gitignore` já bloqueia chaves, keystores e planilhas. Confira antes do primeiro push que nenhum CSV ou PDF real entrou na pasta.

## 2. Publicar no Cloudflare Pages (gratuito)

1. Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Selecione o repositório.
3. Build command: deixe vazio. Build output directory: `/`.
4. Ao final você terá uma URL `https://rende-financas.pages.dev` (ou similar). Essa é a URL do app.

Cada `git push` na `main` publica uma nova versão automaticamente.

## 3. Testar como PWA

No celular, abra a URL no Chrome (Android) ou no Safari (iPhone):
- Android: menu ⋮ → **Instalar app**.
- iPhone: compartilhar → **Adicionar à Tela de Início**.

## 4. Gerar o APK (Android)

### Opção A: PWABuilder (sem instalar nada)
1. Acesse https://www.pwabuilder.com e cole a URL do app.
2. Clique em **Package for stores** → **Android** → **Generate**.
3. Package ID: `app.rende.financas`.
4. Baixe o `.zip`. Dentro dele estão o APK assinado e o `assetlinks.json` com o SHA-256 correto.
5. Copie o valor de `sha256_cert_fingerprints` para `.well-known/assetlinks.json`, substituindo `SUBSTITUIR_PELO_SHA256_DO_KEYSTORE`, e faça um novo `git push`.

### Opção B: Bubblewrap (linha de comando, controle total)
Requer Node.js 18 ou superior, Java 17 e o Android SDK (o próprio Bubblewrap oferece a instalação, se faltar). Instale o CLI `@bubblewrap/cli` pelo npm, conforme a documentação oficial do Bubblewrap.

```bash
mkdir apk && cd apk
bubblewrap init --manifest=https://rende-financas.pages.dev/manifest.webmanifest
# package id: app.rende.financas
bubblewrap build
bubblewrap fingerprint   # mostra o SHA-256 para o assetlinks.json
```

A primeira execução cria o keystore `android.keystore`. **Guarde esse arquivo e a senha em local seguro (gerenciador de senhas e backup). Sem ele, não é possível atualizar o app no futuro.** Ele nunca deve ir para o GitHub.

## 5. Instalar o APK no celular

1. Envie o `app-release-signed.apk` ao celular (cabo, Drive ou e-mail).
2. Em Configurações → Segurança, permita instalar de **fonte desconhecida** para o app usado para abrir o arquivo.
3. Toque no APK e instale.

Quando o app mudar só na web, não é preciso gerar outro APK: ele carrega a versão mais nova do Cloudflare Pages. Um novo APK só é necessário se mudarem o nome, os ícones ou o pacote.

## 6. Chave Gemini em cada aparelho

1. Abra o app → botão **Chave Gemini** (canto inferior esquerdo).
2. Cole a chave do Google AI Studio e defina um PIN de 6 dígitos.
3. A chave é cifrada com AES-GCM usando o PIN. Ela não sai do aparelho e não aparece no GitHub.

Para proteger a chave no Google Cloud Console: restrinja a chave à **Generative Language API** e defina um limite de gasto com alerta.

## Limitações conhecidas
- Dados ainda não são sincronizados entre aparelhos. Essa etapa (login e tempo real) usará Cloudflare Workers e D1 e será feita na próxima rodada.
- Os lançamentos lidos pelo Gemini ficam em memória até a gravação na planilha.
- Esta pasta foi gerada sem build de Android. O APK precisa ser gerado pelas instruções acima.
