const PDFDocument = require('@foliojs-fork/pdfkit');
const fontFiles = require('pdfmake/build/vfs_fonts');
const { createRequire } = require('node:module');

const fonts = {
  normal: Buffer.from(fontFiles['Roboto-Regular.ttf'], 'base64'),
  bold: Buffer.from(fontFiles['Roboto-Medium.ttf'], 'base64'),
  emoji: require.resolve('@fontsource/noto-emoji/files/noto-emoji-emoji-400-normal.woff')
};
// Usa o mesmo leitor de fontes do PDFKit para identificar glifos ausentes antes da renderização.
const fontkit = createRequire(require.resolve('@foliojs-fork/pdfkit'))('@foliojs-fork/fontkit');
const fontCoverage = {
  normal: new Set(fontkit.create(fonts.normal).characterSet),
  bold: new Set(fontkit.create(fonts.bold).characterSet),
  emoji: new Set(fontkit.openSync(fonts.emoji).characterSet)
};

const color = {
  ink: '#20344B', muted: '#5A718A', navy: '#1A334F', white: '#FFFFFF',
  privateLeft: '#EAF0F6', privateRight: '#DCECFB', leftBorder: '#D0DDE9', rightBorder: '#A8CCE9',
  deleted: '#A43A48', deletedBackground: '#FFF1F2', deletedBorder: '#E7B8BF', divider: '#B6C8D8'
};
const MARGIN = 38;
const GAP = 9;
const PAD = 11;
const BODY_SIZE = 10.5;
const LINE_HEIGHT = 14;
const emojiPattern = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3\ufe0f]/u;
const segmenter = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });

function addRun(runs, text, font) {
  if (!text) return;
  const last = runs.at(-1);
  if (last?.font === font) last.text += text;
  else runs.push({ text, font });
}

function toPdfText(value) {
  return String(value ?? '')
    .replace(/\r\n?|\u0085|\u2028|\u2029/g, '\n')
    .replace(/\t/g, '    ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, char => `[U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}]`);
}

function textRuns(value, font = 'normal') {
  const text = toPdfText(value);
  const supportedBy = (source, selectedFont) => {
    for (const char of source) {
      if (!fontCoverage[selectedFont].has(char.codePointAt(0))) return false;
    }
    return true;
  };
  if (!emojiPattern.test(text) && supportedBy(text, font)) return [{ text, font }];
  const runs = [];
  for (const { segment } of segmenter.segment(text)) {
    const preferredFont = emojiPattern.test(segment) ? 'emoji' : font;
    if (supportedBy(segment, preferredFont)) {
      addRun(runs, segment, preferredFont);
    } else if (supportedBy(segment, font)) {
      addRun(runs, segment, font);
    } else if (supportedBy(segment, 'emoji')) {
      addRun(runs, segment, 'emoji');
    } else {
      // Mantém uma representação verificável de grafemas que as fontes incorporadas não têm.
      const unicode = Array.from(segment, char => `[U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`).join('');
      addRun(runs, unicode, font);
    }
  }
  return runs;
}

function measure(doc, runs, size) {
  return runs.reduce((width, run) => width + doc.font(run.font).fontSize(size).widthOfString(run.text), 0);
}

// Quebra as linhas antes de desenhar os balões, inclusive palavras extensas e parágrafos.
function wrapText(doc, value, width, size, font = 'normal') {
  const lines = [];
  let current = [];
  let lineWidth = 0;
  const finishLine = () => {
    lines.push(current);
    current = [];
    lineWidth = 0;
  };
  const append = (runs, runWidth) => {
    for (const run of runs) addRun(current, run.text, run.font);
    lineWidth += runWidth;
  };
  const text = toPdfText(value);
  for (const token of text.match(/\n|[^\S\n]+|[^\s]+/gu) || []) {
    if (token === '\n') {
      finishLine();
      continue;
    }
    const runs = textRuns(token, font);
    const tokenWidth = measure(doc, runs, size);
    if (tokenWidth > width) {
      for (const { segment } of segmenter.segment(token)) {
        const graphemeRuns = textRuns(segment, font);
        const graphemeWidth = measure(doc, graphemeRuns, size);
        if (lineWidth + graphemeWidth > width && current.length) finishLine();
        if (graphemeWidth <= width) {
          append(graphemeRuns, graphemeWidth);
        } else {
          // Uma notação Unicode de vários componentes pode ser mais larga que a coluna.
          for (const run of graphemeRuns) {
            for (const char of run.text) {
              const charRun = [{ text: char, font: run.font }];
              const charWidth = measure(doc, charRun, size);
              if (lineWidth + charWidth > width && current.length) finishLine();
              append(charRun, charWidth);
            }
          }
        }
      }
    } else {
      if (lineWidth + tokenWidth > width && current.length) finishLine();
      append(runs, tokenWidth);
    }
  }
  finishLine();
  return lines;
}

function drawText(doc, runs, x, y, size, fill = color.ink) {
  for (const run of runs) {
    doc.font(run.font).fontSize(size).fillColor(fill);
    const width = doc.widthOfString(run.text);
    doc.text(run.text, x, y, { lineBreak: false });
    x += width;
  }
}

function dateLabel(value) {
  return value ? value.split('-').reverse().join('/') : '';
}

function createConversationPdf({ titulo, tipo, firstUserId, escopo, filters, search, rows, timeZone, exportedAt }) {
  const doc = new PDFDocument({
    size: 'A4', margin: 0, autoFirstPage: false,
    info: { Title: `Chat Interno - ${toPdfText(titulo).replace(/\n/g, ' ')}`, Author: 'Chat Interno', Subject: 'Exportação de conversa' }
  });
  Object.entries(fonts).forEach(([name, source]) => doc.registerFont(name, source));

  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      const dayFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' });
      const clockFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
      const numberFormatter = new Intl.NumberFormat('pt-BR');
      const count = `${numberFormatter.format(rows.length)} ${rows.length === 1 ? 'mensagem' : 'mensagens'}`;
      const scope = escopo === 'historico' ? 'Histórico completo' : 'Resultados da busca';
      let pageNumber = 0;
      let y = 0;
      let activeDay = '';
      let pageWidth;
      let bottom;
      let freshMessageY;
      let completeTitleInBody = false;

      function startPage() {
        doc.addPage();
        pageNumber += 1;
        pageWidth = doc.page.width - MARGIN * 2;
        bottom = doc.page.height - 52;
        const heading = `${tipo === 'grupo' ? 'Grupo' : 'Conversa privada'}  |  ${count}  |  ${scope}`;
        const headline = wrapText(doc, titulo, pageWidth - 28, 15, 'bold');
        completeTitleInBody = headline.length > 2;
        const visibleTitle = completeTitleInBody ? [textRuns('Conversa exportada', 'bold')] : headline;
        const headerHeight = 50 + visibleTitle.length * 17;
        doc.roundedRect(MARGIN, 25, pageWidth, headerHeight, 10).fill(color.navy);
        drawText(doc, textRuns('CHAT INTERNO  /  EXPORTAÇÃO DE CONVERSA', 'bold'), MARGIN + 14, 36, 8, '#C3DDF4');
        visibleTitle.forEach((line, i) => drawText(doc, line, MARGIN + 14, 50 + i * 17, 15, color.white));
        drawText(doc, textRuns(heading), MARGIN + 14, 55 + visibleTitle.length * 17, 9, '#D8EAF9');
        const footerY = doc.page.height - 38;
        doc.moveTo(MARGIN, footerY).lineTo(MARGIN + pageWidth, footerY).lineWidth(0.5).stroke(color.divider);
        drawText(doc, textRuns('Horário de Brasília'), MARGIN, footerY + 8, 8, color.muted);
        const pageLabel = textRuns(`Página ${pageNumber}`);
        drawText(doc, pageLabel, MARGIN + pageWidth - measure(doc, pageLabel, 8), footerY + 8, 8, color.muted);
        y = 25 + headerHeight + 15;
        freshMessageY = y + 22;
        activeDay = '';
      }

      function showDay(day) {
        if (activeDay === day) return;
        if (y + 70 > bottom) startPage();
        const text = textRuns(day, 'bold');
        const width = measure(doc, text, 9);
        const center = MARGIN + pageWidth / 2;
        doc.moveTo(MARGIN, y + 7).lineTo(center - width / 2 - 15, y + 7).lineWidth(0.7).stroke(color.divider);
        doc.moveTo(center + width / 2 + 15, y + 7).lineTo(MARGIN + pageWidth, y + 7).stroke(color.divider);
        drawText(doc, text, center - width / 2, y, 9, color.muted);
        y += 22;
        activeDay = day;
      }

      function showIntroduction() {
        const metadata = [ `Exportado em ${exportedAt} (horário de Brasília)` ];
        if (completeTitleInBody) metadata.unshift(`Conversa: ${titulo}`);
        if (filters.inicio || filters.fim) metadata.push(`Período: ${dateLabel(filters.inicio) || 'sem data inicial'} a ${dateLabel(filters.fim) || 'sem data final'}`);
        if (search) metadata.push(`Texto pesquisado: ${search}`);
        metadata.push('Os anexos são identificados pelo nome do arquivo.');
        for (const text of metadata) {
          for (const line of wrapText(doc, text, pageWidth, 9)) {
            if (y + 13 > bottom) startPage();
            drawText(doc, line, MARGIN, y, 9, color.muted);
            y += 13;
          }
        }
        y += 8;
      }

      function showMessage(row) {
        const date = new Date(row.criadoEm);
        const valid = Boolean(row.criadoEm) && Number.isFinite(date.getTime());
        const day = valid ? dayFormatter.format(date) : 'Data desconhecida';
        const hour = valid ? clockFormatter.format(date) : 'Horário desconhecido';
        const right = tipo === 'privado' && Number(row.usuarioId) === Number(firstUserId);
        const blocks = [];
        if (row.apagada) blocks.push({ text: 'Mensagem apagada', font: 'bold', fill: color.deleted, size: 9 });
        if (row.conteudo !== '') blocks.push({ text: row.conteudo, font: 'normal', fill: color.ink, size: BODY_SIZE });
        if (row.arquivo) blocks.push({ text: `Anexo: ${row.arquivo}${row.arquivoExpiradoEm ? ` (expirado em ${row.arquivoExpiradoEm})` : ''}`, font: 'normal', fill: color.ink, size: BODY_SIZE });
        if (row.apagadaEm) blocks.push({ text: `Apagada em ${row.apagadaEm}${row.apagadaPor ? ` por ${row.apagadaPor}` : ''}`, font: 'normal', fill: color.deleted, size: 9 });
        if (!blocks.length) blocks.push({ text: '', font: 'normal', fill: color.ink, size: BODY_SIZE });

        // Balões pequenos acompanham o comprimento real. Mensagens maiores quebram no mesmo limite visual.
        const authorRuns = textRuns(row.autor, 'bold');
        const timeRuns = textRuns(hour);
        const timeWidth = measure(doc, timeRuns, 8);
        const nameWidth = measure(doc, authorRuns, 9.5);
        const maximum = pageWidth * (tipo === 'grupo' ? 0.84 : 0.74);
        let widest = nameWidth + timeWidth + 18;
        for (const block of blocks) {
          if (widest >= maximum) break;
          for (const line of toPdfText(block.text).split('\n')) {
            widest = Math.max(widest, measure(doc, textRuns(line, block.font), block.size));
            if (widest >= maximum) break;
          }
        }
        const width = Math.min(maximum, Math.max(162, widest + PAD * 2));
        const inner = width - PAD * 2;
        const left = right ? MARGIN + pageWidth - width : MARGIN;
        const fill = row.apagada ? color.deletedBackground : right ? color.privateRight : color.privateLeft;
        const border = row.apagada ? color.deletedBorder : right ? color.rightBorder : color.leftBorder;
        const nameLimit = inner - timeWidth - 10;
        const fullName = wrapText(doc, row.autor, nameLimit, 9.5, 'bold');
        const abbreviatedName = fullName.length > 3;
        if (abbreviatedName) blocks.unshift({ text: `Autor: ${row.autor}`, font: 'normal', fill: color.ink, size: BODY_SIZE });
        const contentLines = blocks.flatMap(block => wrapText(doc, block.text, inner, block.size, block.font).map(runs => ({ runs, size: block.size, fill: block.fill })));
        let drawn = 0;

        while (drawn < contentLines.length) {
          showDay(day);
          const name = abbreviatedName ? 'Autor da mensagem' : row.autor;
          const nameLines = drawn ? wrapText(doc, `${name} (continuação)`, nameLimit, 9.5, 'bold') : abbreviatedName ? wrapText(doc, name, nameLimit, 9.5, 'bold') : fullName;
          const headingHeight = nameLines.length * 12 + 5;
          const overhead = PAD * 2 + headingHeight;
          const remaining = contentLines.length - drawn;
          const capacity = Math.floor((bottom - y - overhead) / LINE_HEIGHT);

          // Evita dividir balões que cabem em uma página inteira; textos maiores são continuados.
          const pageCapacity = Math.floor((bottom - freshMessageY - overhead) / LINE_HEIGHT);
          if (pageCapacity < 1) throw new Error('Área disponível insuficiente para a mensagem no PDF.');
          if (capacity < 1 || (drawn === 0 && remaining > capacity && remaining <= pageCapacity)) {
            startPage();
            showDay(day);
            continue;
          }
          const part = Math.min(remaining, capacity);
          const height = overhead + part * LINE_HEIGHT;
          doc.roundedRect(left, y, width, height, 9).lineWidth(0.7).fillAndStroke(fill, border);
          nameLines.forEach((line, index) => drawText(doc, line, left + PAD, y + PAD + index * 12, 9.5, color.navy));
          drawText(doc, timeRuns, left + width - PAD - timeWidth, y + PAD + 1, 8, color.muted);
          for (let i = 0; i < part; i++) {
            const line = contentLines[drawn + i];
            drawText(doc, line.runs, left + PAD, y + PAD + headingHeight + i * LINE_HEIGHT, line.size, line.fill);
          }
          drawn += part;
          y += height + GAP;
          if (drawn < contentLines.length) startPage();
        }
      }

      startPage();
      showIntroduction();
      if (!rows.length) drawText(doc, textRuns('Nenhuma mensagem encontrada para a seleção.'), MARGIN, y, 11, color.muted);
      for (const row of rows) showMessage(row);
      doc.end();
    } catch (error) {
      doc.destroy();
      reject(error);
    }
  });
}

module.exports = { createConversationPdf };
