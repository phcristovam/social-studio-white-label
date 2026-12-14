/* Gera um .zip simples (sem compressão) no navegador, para baixar todos os slides de uma vez. */
(function (root) {
  const tabela = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = tabela[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /** arquivos: [{ nome, dados: Uint8Array }] */
  function zip(arquivos) {
    const enc = new TextEncoder();
    const partes = [];
    const central = [];
    let offset = 0;
    const u16 = (v) => new Uint8Array([v & 255, (v >> 8) & 255]);
    const u32 = (v) => new Uint8Array([v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]);
    for (const a of arquivos) {
      const nome = enc.encode(a.nome);
      const crc = crc32(a.dados);
      const cab = [u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(a.dados.length), u32(a.dados.length), u16(nome.length), u16(0), nome];
      cab.forEach((p) => partes.push(p));
      partes.push(a.dados);
      const cen = [u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(a.dados.length), u32(a.dados.length), u16(nome.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), nome];
      central.push(...cen);
      offset += cab.reduce((s, p) => s + p.length, 0) + a.dados.length;
    }
    const tamCentral = central.reduce((s, p) => s + p.length, 0);
    const fim = [u32(0x06054b50), u16(0), u16(0), u16(arquivos.length), u16(arquivos.length), u32(tamCentral), u32(offset), u16(0)];
    return new Blob([...partes, ...central, ...fim], { type: 'application/zip' });
  }

  root.Zip = { zip };
})(window);
