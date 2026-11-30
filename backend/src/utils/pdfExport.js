import PDFDocument from 'pdfkit';
import path from 'path';
import { fileURLToPath } from 'url';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_REGULAR = path.join(MODULE_DIR, '..', 'assets', 'fonts', 'DejaVuSans.ttf');
const FONT_BOLD = path.join(MODULE_DIR, '..', 'assets', 'fonts', 'DejaVuSans-Bold.ttf');

const TYPE_LABELS = {
  basic: 'Базовая',
  dhcp: 'DHCP-сервер',
  dhcp_range: 'DHCP-диапазон',
  ap: 'Точка доступа',
  switch: 'Коммутатор',
  sip: 'SIP-телефон',
  crossbox: 'Кросс-бокс',
};

const COLUMNS = [
  { key: 'id', label: 'ID', width: 0.05 },
  { key: 'type', label: 'Тип', width: 0.10 },
  { key: 'dnsName', label: 'Имя устройства', width: 0.17 },
  { key: 'ip', label: 'IP-адрес', width: 0.11 },
  { key: 'mac', label: 'MAC-адрес', width: 0.12 },
  { key: 'department', label: 'Отдел', width: 0.11 },
  { key: 'location', label: 'Местоположение', width: 0.12 },
  { key: 'tags', label: 'Теги', width: 0.12 },
  { key: 'comment', label: 'Комментарий', width: 0.10 },
];

function cellValue(card, key) {
  if (key === 'type') return TYPE_LABELS[card.type] || card.type || '';
  if (key === 'tags') return (card.tags || []).map((tag) => tag.name).join(', ');
  return card[key] === null || card[key] === undefined ? '' : String(card[key]);
}

function truncate(value, maxLength) {
  const str = String(value ?? '');
  return str.length > maxLength ? `${str.slice(0, maxLength - 1)}…` : str;
}

/**
 * Формирует PDF-таблицу карточек.
 * @param {Array<object>} cards
 * @returns {Promise<Buffer>}
 */
export function buildCardsPdf(cards) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margins: { top: 30, bottom: 30, left: 30, right: 30 },
        bufferPages: true,
        info: { Title: 'IPcards — карточки оборудования', Author: 'IPcards' },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.registerFont('Regular', FONT_REGULAR);
      doc.registerFont('Bold', FONT_BOLD);

      const marginLeft = doc.page.margins.left;
      const marginRight = doc.page.margins.right;
      const tableWidth = doc.page.width - marginLeft - marginRight;
      const bottomLimit = doc.page.height - doc.page.margins.bottom - 24;
      const headerHeight = 22;
      const fontSize = 7.5;
      const padding = 4;

      const columns = COLUMNS.map((column) => ({
        ...column,
        pxWidth: Math.floor(tableWidth * column.width),
      }));

      const drawPageHeader = () => {
        doc.font('Bold').fontSize(16).fillColor('#111111')
          .text('IPcards — карточки оборудования', marginLeft, doc.page.margins.top);
        doc.font('Regular').fontSize(9).fillColor('#666666')
          .text(
            `Выгружено: ${new Date().toLocaleString('ru-RU')}   ·   Всего карточек: ${cards.length}`,
            marginLeft,
            doc.page.margins.top + 22
          );
        return doc.page.margins.top + 44;
      };

      const drawTableHeader = (y) => {
        let x = marginLeft;
        doc.rect(marginLeft, y, tableWidth, headerHeight).fill('#1677ff');
        doc.font('Bold').fontSize(fontSize).fillColor('#ffffff');
        for (const column of columns) {
          doc.text(column.label, x + padding, y + 7, {
            width: column.pxWidth - padding * 2,
            height: headerHeight - 8,
            ellipsis: true,
          });
          x += column.pxWidth;
        }
        return y + headerHeight;
      };

      let y = drawPageHeader();
      y = drawTableHeader(y);

      doc.font('Regular').fontSize(fontSize);

      cards.forEach((card, index) => {
        const values = columns.map((column) => truncate(cellValue(card, column.key), 300));
        const heights = values.map((value, i) => {
          return doc.heightOfString(value || '—', {
            width: columns[i].pxWidth - padding * 2,
            align: 'left',
          }) + padding * 2;
        });
        const rowHeight = Math.min(Math.max(16, ...heights), 44);

        if (y + rowHeight > bottomLimit) {
          doc.addPage();
          y = drawTableHeader(doc.page.margins.top);
          doc.font('Regular').fontSize(fontSize);
        }

        if (index % 2 === 0) {
          doc.rect(marginLeft, y, tableWidth, rowHeight).fill('#f5f7fa');
        }

        let x = marginLeft;
        values.forEach((value, i) => {
          doc.fillColor('#111111').text(value || '—', x + padding, y + padding, {
            width: columns[i].pxWidth - padding * 2,
            height: rowHeight - padding * 2,
            ellipsis: true,
            lineGap: 0,
          });
          doc.moveTo(x, y).lineTo(x, y + rowHeight).strokeColor('#e3e6eb').lineWidth(0.5).stroke();
          x += columns[i].pxWidth;
        });

        doc.moveTo(marginLeft, y + rowHeight).lineTo(marginLeft + tableWidth, y + rowHeight)
          .strokeColor('#e3e6eb').lineWidth(0.5).stroke();

        y += rowHeight;
      });

      if (cards.length === 0) {
        doc.fillColor('#666666').text('Карточки не найдены', marginLeft, y + 10);
      }

      // Номера страниц
      const range = doc.bufferedPageRange();
      for (let pageIndex = range.start; pageIndex < range.start + range.count; pageIndex++) {
        doc.switchToPage(pageIndex);
        doc.font('Regular').fontSize(8).fillColor('#888888').text(
          `Страница ${pageIndex - range.start + 1} из ${range.count}`,
          marginLeft,
          doc.page.height - doc.page.margins.bottom + 5,
          { width: tableWidth, align: 'right' }
        );
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
