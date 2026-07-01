import './globals.css';

export const metadata = {
  title: 'Aqua OS — калькулятор рыбоводства в УЗВ',
  description: 'Интерактивная финмодель товарного рыбоводства в УЗВ / проточных системах (РФ 2025)',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
