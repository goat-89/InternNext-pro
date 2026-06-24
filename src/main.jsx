import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'

import App from './App'
import { AuthProvider } from './context/AuthContext'
import { AppProvider } from './context/AppContext'
import { AuthProvider } from './context/AuthContext';
import { PlatformSettingsProvider } from './context/PlatformSettingsContext';
import { MaintenanceGate } from './components/MaintenanceGate';

import './index.css'

ReactDOM.createRoot(
document.getElementById('root')
).render(
<React.StrictMode>
<BrowserRouter>
<AuthProvider>
<PlatformSettingsProvider>
<MaintenanceGate>
<App />
</MaintenanceGate>

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
        }}
      />
    </PlatformSettingsProvider>
  </AuthProvider>
</BrowserRouter>

</React.StrictMode>
);