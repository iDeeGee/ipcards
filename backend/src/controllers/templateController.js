// GET /api/templates/csv
export async function getCsvTemplate(request, reply) {
  const csv = 'Тип,IP,Маска,MAC,DNS Имя,Отдел,Местоположение,Комментарий,Цвет,Избранное\r\nbasic,192.168.1.10,255.255.255.0,00:1A:2B:3C:4D:5E,server-01,IT,Серверная,Основной сервер,#FF6B6B,Нет';
  
  reply.header('Content-Type', 'text/csv; charset=utf-8');
  reply.header('Content-Disposition', 'attachment; filename="ipcards_template.csv"');  
  return '\uFEFF' + csv;
}

// GET /api/templates/json - Шаблон JSON
export async function getJsonTemplate(request, reply) {
  const json = JSON.stringify([
    {
      "type": "basic",
      "ip": "192.168.1.10",
      "mask": "255.255.255.0",
      "mac": "00:1A:2B:3C:4D:5E",
      "dnsName": "server-01",
      "department": "IT",
      "location": "Серверная",
      "comment": "Основной сервер",
      "color": "#FF6B6B",
      "isFavorite": false
    }
  ], null, 2);
  
  reply.header('Content-Type', 'application/json');
  reply.header('Content-Disposition', 'attachment; filename="ipcards_template.json"');
  return json;
}