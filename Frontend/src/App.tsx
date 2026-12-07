import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from './theme/ThemeContext.tsx'
import { DogodkiProvider } from './context/DogodkiContext.tsx'
import { AppLayout } from './components/AppLayout.tsx'
import { DashboardPage } from './pages/DashboardPage.tsx'
import { ZalogaPage } from './pages/ZalogaPage.tsx'
import { PrehranaPage } from './pages/PrehranaPage.tsx'
import { ReceptiPage } from './pages/ReceptiPage.tsx'
import { OdprtiPodatkiPage } from './pages/OdprtiPodatkiPage.tsx'
import { AiAsistentPage } from './pages/AiAsistentPage.tsx'
import { GrpcPage } from './pages/GrpcPage.tsx'
import { PipePage } from './pages/PipePage.tsx'
import { ObvestilaPage } from './pages/ObvestilaPage.tsx'

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <DogodkiProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/zaloga" element={<ZalogaPage />} />
              <Route path="/prehrana" element={<PrehranaPage />} />
              <Route path="/recepti" element={<ReceptiPage />} />
              <Route path="/odprti-podatki" element={<OdprtiPodatkiPage />} />
              <Route path="/ai-asistent" element={<AiAsistentPage />} />
              <Route path="/grpc" element={<GrpcPage />} />
              <Route path="/cevi" element={<PipePage />} />
              <Route path="/obvestila" element={<ObvestilaPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </DogodkiProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
