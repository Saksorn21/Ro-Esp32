import { AppLayout } from './components/AppLayout'
import { Login } from './components/Login'
import { useRoSystem } from './hooks/useRoSystem'
import { OverviewPage } from './pages/OverviewPage'
import { PricesPage } from './pages/PricesPage'
import { LightingPage } from './pages/LightingPage'
import { HistoryPage } from './pages/HistoryPage'
import { SimulatorPage } from './pages/SimulatorPage'
import './App.css'

function App() {
  const system = useRoSystem()
  if (!system.authenticated) return <Login mode={system.mode} onMode={system.setMode} onLogin={system.login}/>
  return <AppLayout system={system}>
    {system.page === 'overview' && <OverviewPage system={system}/>}
    {system.page === 'prices' && <PricesPage system={system}/>}
    {system.page === 'lighting' && <LightingPage system={system}/>}
    {system.page === 'history' && <HistoryPage system={system}/>}
    {system.page === 'simulator' && <SimulatorPage system={system}/>}
  </AppLayout>
}
 
export default App
