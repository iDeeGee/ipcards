import SwitchFields from './SwitchFields';

// У кросс-бокса те же порты, что и у коммутатора.
// Сетевые поля (IP/маска/MAC) для этого типа отключены в BasicFields.
export default function CrossboxFields() {
  return <SwitchFields title="🔗 Порты кросс-бокса" />;
}
