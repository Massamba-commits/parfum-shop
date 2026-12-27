import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home    from './pages/Home'
import Navbar  from './composants/Navbar'
import Shop    from './pages/Shop'
import ProduitDetail from './pages/ProduitDetail'
import Panier  from './pages/panier'
import Contact from './pages/Contact'
import Login   from './pages/login'
import ResetPassword from './pages/ResetPassword'
import Admin   from './pages/Admin'
import PaymentResult from './pages/PaymentResult'
import SuiviCommandes from './pages/SuiviCommandes'
import Informations from './pages/Informations'
import ModeAccessoires from './pages/ModeAccessoires'
import { PanierProvider } from './context/PanierContext'
import { AuthProvider }   from './context/AuthContext'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PanierProvider>
          <div className="min-h-screen seneora-app-shell">
            <Routes>
              {/* Pages avec Navbar */}
              <Route path="/" element={<><Navbar /><Home /></>} />
              <Route path="/products" element={<><Navbar /><Shop /></>} />
              <Route path="/mode" element={<><Navbar /><ModeAccessoires /></>} />
              <Route path="/products/:id" element={<><Navbar /><ProduitDetail /></>} />
              <Route path="/panier"   element={<><Navbar /><Panier /></>} />
              <Route path="/contact"  element={<><Navbar /><Contact /></>} />
              <Route path="/mes-commandes" element={<><Navbar /><SuiviCommandes /></>} />
              <Route path="/informations/:section" element={<><Navbar /><Informations /></>} />

              {/* Pages sans Navbar */}
              <Route path="/login"  element={<Login />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/paiement/retour" element={<PaymentResult />} />
              <Route path="/admin"  element={<Admin />} />
            </Routes>
          </div>
        </PanierProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
