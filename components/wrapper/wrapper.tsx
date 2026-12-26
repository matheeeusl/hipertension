"use client"

import { Provider } from 'react-redux';
import { store } from '../../store';
import { LocaleProvider } from '@/contexts/LocaleContext';
import { TemperatureUnitProvider } from '@/contexts/TemperatureUnitContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from 'next-themes';

export default function Wrapper({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // globals.css sets color-scheme, because this would set "light" without "only".
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem enableColorScheme={false}>
      <LocaleProvider>
        <TemperatureUnitProvider>
          <AuthProvider>
            <Provider store={store}>
              {children}
            </Provider>
          </AuthProvider>
        </TemperatureUnitProvider>
      </LocaleProvider>
    </ThemeProvider>
  )
}
