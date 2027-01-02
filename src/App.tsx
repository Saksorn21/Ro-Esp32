import { LiveApp } from './LiveApp'
import { AppLayout } from './components/AppLayout'
import { Login } from './components/Login'
import { useRoSystem } from './hooks/useRoSystem'
import { OverviewPage } from './pages/OverviewPage'
import { PricesPage } from './pages/PricesPage'
import { LightingPage } from './pages/LightingPage'
import { HistoryPage } from './pages/HistoryPage'
import { SimulatorPage } from './pages/SimulatorPage'
import './App.css'

function DemoApp() {
  const system = useRoSystem()
  if (!system.authenticated) return <Login password={system.settings.password} onLogin={system.login}/>
  return <AppLayout system={system}>
    {system.page === 'overview' && <OverviewPage system={system}/>}
    {system.page === 'prices' && <PricesPage system={system}/>}
    {system.page === 'lighting' && <LightingPage system={system}/>}
    {system.page === 'history' && <HistoryPage system={system}/>}
    {system.page === 'simulator' && <SimulatorPage system={system}/>}
  </AppLayout>
}
 
export default function App() {
  return import.meta.env.VITE_RO_MODE === 'api' ? <LiveApp/> : <DemoApp/>
}
