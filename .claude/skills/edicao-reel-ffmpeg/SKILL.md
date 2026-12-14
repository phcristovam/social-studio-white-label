---
name: edicao-reel-ffmpeg
description: Use para produzir o reel gravado do roteiro: probe, enquadramento 9:16, cor, áudio, legendas com a marca, cortes de pausa e verificação final com ffmpeg.
category: Vídeo
---

# Edição de reel com ffmpeg

Adaptada de `ffmpeg-video-editing` e `editar-ads-simples`, com a paleta de {{marcaCurta}}. No Windows, o ffmpeg nativo exige caminhos `C:/Users/...` (não `/c/Users/...`).

## Ordem que funciona
1. **Probe:** `ffprobe -v error -show_streams entrada.mov` (resolução, fps, rotação, `color_transfer`). Celular costuma gravar 4K HDR (HLG): precisa tonemap.
2. **Olhe quadros** extraídos em vários momentos: cenário, luz, onde está o rosto, o começo real da fala.
3. **Meça o áudio** (`loudnorm=print_format=summary`). Alvo final: -14 LUFS, pico até -1 dBTP.
4. **Corte decidido:** tire bastidor e erro; avise {{oResp}} do corte.
5. **Valide cada etapa num trecho curto** antes do render completo.
6. **Renderize em partes e junte com concat demuxer**, depois cheque: `ffmpeg -v error -i final.mp4 -f null -` (zero erros).

## Receitas validadas
- **HDR para SDR:** `zscale=t=linear:npl=250,tonemap=mobius,zscale=t=bt709:m=bt709:p=bt709:r=tv,format=yuv420p,eq=contrast=1.06:saturation=1.05:gamma=1.02`
- **Horizontal para 9:16 (corte central):** `crop=ih*9/16:ih,scale=1080:1920`
- **Câmera frontal sai espelhada:** acrescente `hflip` se aparecer letreiro ou logo ao fundo.
- **Áudio limpo:** `highpass=f=85,lowpass=f=7500,afftdn=nf=-25,loudnorm=I=-14:TP=-1.5`
- **Legendas:** transcrever com o filtro `whisper` do ffmpeg 9 em um trecho curto (a deriva de tempo estraga arquivos longos), corrigir à mão e queimar com `subtitles=legenda.ass:fontsdir=assets`.
- **Cortar respiros:** remova só o MEIO de cada pausa, mantendo uns 0,12 s de cada lado, senão o áudio fica robótico.

## Legenda com a marca (ASS, 1080x1920)
Fonte Archivo (copie `web/assets/fonts` para uma pasta `assets` e converta para `.ttf` ou `.otf` se o libass não ler woff2). Cores em BGR:
- Texto Prata Lunar `#D8D5DE`: `&H00DED5D8`
- Destaque Âmbar `#FFB21E`: `&H001EB2FF`
- Contorno Preto Veludo `#18151D`: `&H001D1518`
Linhas de 2 a 4 palavras, fade de 140 ms, palavra-chave em âmbar, margem inferior alta (fora dos 35% de baixo).

## Enquadramento
Rosto no terço superior, sem teto vazio e sem cortar a cabeça. Sempre confirme por quadro, nunca por suposição. O texto da tela vai fora dos 14% de cima e dos 35% de baixo.

## Fechamento
Último segundo e meio com logo (monograma) e "link na bio", sem ler URL. Silêncio de pelo menos 1 s entre a última fala e o botão.

## Armadilhas
- `zoompan` em imagem parada: use `-framerate` com `-t` e `d=1`, ou a conta de quadros explode.
- Não use o filtro `concat` com segmento de imagem parada: corrompe o H.264. Renderize cada parte e junte com o demuxer.
- Rótulo reutilizado duas vezes num filtro (`[voz]` repetido) é rejeitado: use `asplit`.
- Antes de queimar nomes próprios, confirme a grafia com {{oResp}}.
- Se aceitar música, só instrumental leve e baixa, abaixo da voz (`sidechaincompress`).
