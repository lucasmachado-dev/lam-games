/* Dados ao Mar — arquivos de partida .lam
   Formato (binário):
     "LAM1"  4 bytes   identificação do formato
     flags   1 byte    bit 0 = conteúdo compactado (gzip)
     sal     16 bytes  aleatório, usado para derivar a chave
     iv      12 bytes  aleatório, usado pela cifra
     dados   resto     JSON da partida, compactado e cifrado com AES-GCM 256
   A chave é derivada (PBKDF2-SHA256) de um segredo do jogo + o sal. O AES-GCM também autentica:
   qualquer byte alterado no arquivo faz a leitura falhar. Como o segredo está no próprio jogo,
   isso impede ler e editar o arquivo à mão, mas não é proteção contra quem estudar o código. */
const ARQ = (() => {
  const MAGICO = [0x4c, 0x41, 0x4d, 0x31]; // "LAM1"
  const SEGREDO = 'dados-ao-mar::lam::v1::7f3c9a2e-ilha-da-caveira';
  const ITERACOES = 120000;
  const JOGO = 'dados-ao-mar';
  const te = new TextEncoder(), td = new TextDecoder();

  const disponivel = () => !!(window.crypto && crypto.subtle);
  async function chave(sal) {
    const base = await crypto.subtle.importKey('raw', te.encode(SEGREDO), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: ITERACOES, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function transformar(bytes, tipo, modo) {
    const s = new Blob([bytes]).stream().pipeThrough(modo === 'c' ? new CompressionStream(tipo) : new DecompressionStream(tipo));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  const comprime = typeof CompressionStream !== 'undefined';

  /* partida -> Blob .lam */
  async function criar(dados) {
    if (!disponivel()) throw new Error('Este navegador não permite criptografia aqui (abra o jogo por http://localhost ou https).');
    const pacote = { jogo: JOGO, versao: 1, criadoEm: new Date().toISOString(), dados };
    let bytes = te.encode(JSON.stringify(pacote));
    if (comprime) bytes = await transformar(bytes, 'gzip', 'c');
    const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chave(sal), bytes));
    const out = new Uint8Array(4 + 1 + 16 + 12 + cifrado.length);
    out.set(MAGICO, 0); out[4] = comprime ? 1 : 0; out.set(sal, 5); out.set(iv, 21); out.set(cifrado, 33);
    return new Blob([out], { type: 'application/octet-stream' });
  }

  /* ArrayBuffer do arquivo -> pacote { jogo, versao, criadoEm, dados } */
  async function ler(buffer) {
    if (!disponivel()) throw new Error('Este navegador não permite criptografia aqui (abra o jogo por http://localhost ou https).');
    const b = new Uint8Array(buffer);
    if (b.length < 34 || MAGICO.some((v, i) => b[i] !== v)) throw new Error('Este arquivo não é uma partida .lam do Dados ao Mar.');
    const flags = b[4], sal = b.slice(5, 21), iv = b.slice(21, 33), cifrado = b.slice(33);
    let bytes;
    try { bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await chave(sal), cifrado)); }
    catch (e) { throw new Error('Arquivo corrompido ou alterado: não foi possível abrir a partida.'); }
    if (flags & 1) {
      if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não consegue descompactar o arquivo.');
      bytes = await transformar(bytes, 'gzip', 'd');
    }
    let pacote;
    try { pacote = JSON.parse(td.decode(bytes)); } catch (e) { throw new Error('O conteúdo do arquivo está danificado.'); }
    if (!pacote || pacote.jogo !== JOGO || !pacote.dados || !pacote.dados.hero) throw new Error('O arquivo não contém uma partida válida do Dados ao Mar.');
    return pacote;
  }

  function baixar(blob, nome) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return { criar, ler, baixar, disponivel };
})();
